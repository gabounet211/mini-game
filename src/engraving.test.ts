import { beforeEach, describe, expect, it, vi } from "vitest"
import { Object3D } from "three"
import { Grid } from "./grid"
import { Piece } from "./piece"
import { Character, createCharacter } from "./character"
import { basicAttack, critRoll, damageBonus } from "./action"
import { Game } from "./game"
import type { SaveData } from "./save"
import { witnessFall } from "./doubt"
import { applyFragments, engrave, engravingEvent, foundFragments } from "./engraving"
import { reactionRoll } from "./reaction"

vi.mock("./gltf", () => ({ levels: { keys: () => [], getLevel: () => ({}) } }))

let banners: string[] = []

function hero(changes: Partial<Character> = {}) {
    const character = createCharacter("test", "common", "farmer")
    character.nation = undefined
    character.stats = { strength: 4, resistance: 0, constitution: 7, willpower: 4, knowledge: 4, intelligence: 1, dexterity: 4, perception: 0 }
    return Object.assign(character, changes)
}

function piece(player: boolean, changes: Partial<Character> = {}) {
    const created = new Piece({ obj: new Object3D(), name: "test", offset: 0, rarity: "common", actions: [] }, hero(changes), player)
    created.actions = [basicAttack]
    return created
}

function setup(pieces: [x: number, y: number, piece: Piece][]) {
    const grid = Object.create(Grid.prototype) as Grid
    const cells: Record<string, true | Piece> = {}
    for (let x = 0; x < 8; x++)
        for (let y = 0; y < 8; y++)
            cells[x + ',' + y] = true
    for (const [x, y, piece] of pieces) {
        cells[x + ',' + y] = piece
        piece.grid = grid
    }
    Object.assign(grid, { cells, gridsize: 8, seeThrough: new Set() })
    return { gameLogic: { grid } } as unknown as Game
}

beforeEach(() => {
    banners = []
    critRoll.next = () => 0.99
    reactionRoll.next = () => 0
    engravingEvent.notify = text => void banners.push(text)
})

describe("fragments", () => {
    it("drops one fragment from a champion only", () => {
        const save = { roster: [] } as unknown as SaveData
        expect(applyFragments(save, { chapter: "chapter2" })).toEqual([])
        expect(applyFragments(save, { chapter: "chapter2", finale: true })[0]).toContain("Marco's Banner")
        applyFragments(save, { chapter: "chapter2", finale: true })
        expect(save.fragments).toEqual({ banner: 2 })
    })

    it("gives an old save one fragment per champion already beaten", () => {
        expect(foundFragments([], 10)).toEqual({})
        expect(foundFragments([], 21)).toEqual({ ember: 1, banner: 1 })
        expect(foundFragments([hero({ championsDefeated: ["chapter3"] })], 30)).toEqual({ ember: 1, banner: 1, shard: 1 })
    })

    it("engraves from level 12 and destroys the former fragment", () => {
        const character = hero({ level: 11 })
        const save = { roster: [character], fragments: { ember: 2, shard: 1 } } as unknown as SaveData
        expect(engrave(save, character, "ember")).toBe(false)
        character.level = 12
        expect(engrave(save, character, "banner")).toBe(false)
        expect(engrave(save, character, "ember")).toBe(true)
        expect(engrave(save, character, "ember")).toBe(false)
        expect(engrave(save, character, "shard")).toBe(true)
        expect(character.engraving).toBe("shard")
        expect(save.fragments).toEqual({ ember: 1, shard: 0 })
    })
})

describe("Ember of the Chief", () => {
    it("burns the target of the first hit of each turn", () => {
        const user = piece(true, { engraving: "ember" }), first = piece(false), second = piece(false)
        const game = setup([[1, 1, user], [1, 2, first], [2, 1, second]])
        basicAttack.action(game, first, user)
        basicAttack.action(game, second, user)
        expect([first.hasEffect("burn"), second.hasEffect("burn")]).toEqual([true, false])
        user.endOwnTurn()
        basicAttack.action(game, second, user)
        expect(second.hasEffect("burn")).toBe(true)
        const before = first.healt
        first.startOwnTurn(0)
        first.endOwnTurn()
        expect(first.healt).toBeLessThan(before)
        expect(first.hasEffect("burn")).toBe(false)
    })

    it("keeps a longer burn and burns its bearer more", () => {
        const user = piece(true, { engraving: "ember" }), target = piece(false), plain = piece(true)
        const game = setup([[1, 1, user], [1, 2, target]])
        target.addEffect({ kind: "burn", amount: 0, turns: 3 }, true)
        basicAttack.action(game, target, user)
        expect(target.effects.find(effect => effect.kind === "burn")!.turns).toBe(3)
        for (const burning of [user, plain]) {
            burning.addEffect({ kind: "burn", amount: 0, turns: 1 }, true)
            burning.startOwnTurn(0)
        }
        expect(plain.healt - user.healt).toBe(1)
    })
})

describe("Marco's Banner", () => {
    it("helps allies side by side, not its bearer, and weighs on doubt", () => {
        const bearer = piece(true, { engraving: "banner" }), near = piece(true), far = piece(true)
        const game = setup([[1, 1, bearer], [2, 2, near], [4, 4, far]])
        expect([near, far, bearer].map(user => damageBonus(game, user))).toEqual([1, 0, 0])
        witnessFall(piece(true), [bearer, near])
        expect([bearer.doubt, near.doubt]).toEqual([3, 2])
    })
})

describe("Shard of Elwen", () => {
    it("survives one deadly blow, then loses willpower for good", () => {
        const user = piece(true, { engraving: "shard" }), enemy = piece(false)
        setup([[1, 1, user], [1, 2, enemy]])
        user.takeDamage(99, "physical", enemy)
        expect([user.healt, user.stats.willpower]).toEqual([1, 1])
        expect(banners).toHaveLength(1)
        user.cureEffects()
        expect(user.stats.willpower).toBe(1)
        expect(user.character.stats.willpower).toBe(4)
        user.takeDamage(99, "physical", enemy)
        expect(user.healt).toBeLessThanOrEqual(0)
    })

    it("is kept when a friend takes the blow", () => {
        const user = piece(true, { engraving: "shard" }), friend = piece(true), enemy = piece(false)
        setup([[1, 1, user], [2, 1, friend], [1, 2, enemy]])
        user.bonds[friend.character.id] = 1
        user.healt = 2
        user.takeDamage(3, "physical", enemy)
        expect([user.healt, user.shardSpent, friend.reacted]).toEqual([2, false, true])
    })
})
