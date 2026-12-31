import { beforeEach, describe, expect, it } from "vitest"
import { Object3D } from "three"
import { Grid } from "./grid"
import { Piece, PieceConfig } from "./piece"
import { createCharacter, createHero } from "./character"
import { basicAttack, critRoll, healing } from "./action"
import { Game } from "./game"
import { bark, barkEvent, barks, personalityNames } from "./bark"

let said: string[] = []
let free = true

function piece(player: boolean, config: Partial<PieceConfig> = {}) {
    const character = createCharacter("test", "common", "farmer")
    character.stats = { strength: 4, resistance: 0, constitution: 7, willpower: 4, knowledge: 4, intelligence: 1, dexterity: 4, perception: 0 }
    character.personality = "grim"
    const created = new Piece({ obj: new Object3D(), name: "test", offset: 0, rarity: "common", actions: [], ...config }, character, player)
    created.die = () => new Promise(() => {})
    return created
}

function setup(pieces: [x: number, y: number, piece: Piece][]) {
    const grid = Object.create(Grid.prototype) as Grid
    const cells: Record<string, true | Piece> = {}
    for (let x = 0; x < 8; x++)
        for (let y = 0; y < 8; y++)
            cells[x + ',' + y] = true
    for (const [x, y, piece] of pieces)
        cells[x + ',' + y] = piece
    Object.assign(grid, { cells, gridsize: 8, fallen: [], dying: [] })
    return { gameLogic: { grid } } as unknown as Game
}

beforeEach(() => {
    said = []
    free = true
    critRoll.next = () => 0.99
    barkEvent.notify = (_piece, text) => {
        if (free)
            said.push(text)
        return free
    }
})

describe("barks", () => {
    it("has 48 different lines and gives each summoned hero a personality", () => {
        expect(new Set(Object.values(barks).flatMap(lines => Object.values(lines))).size).toBe(48)
        expect(Object.keys(personalityNames)).toContain(createHero("hero").personality)
        expect(createCharacter("goblin", "common").personality).toBeUndefined()
    })

    it("says a line once per combat, and keeps it when another bubble is showing", () => {
        const hero = piece(true)
        free = false
        expect(bark(hero, "critical")).toBe(false)
        free = true
        expect(bark(hero, "critical")).toBe(true)
        expect(bark(hero, "critical")).toBe(false)
        expect(bark(piece(false), "critical")).toBe(false)
    })

    it("reacts to the first blow, a critical hit and a kill", () => {
        const hero = piece(true), enemy = piece(false)
        const game = setup([[0, 0, hero], [1, 0, enemy]])
        basicAttack.action(game, enemy, hero)
        basicAttack.action(game, enemy, hero)
        expect(said).toEqual([barks.grim.firstBlow])
        critRoll.next = () => -1
        enemy.healt = 1
        basicAttack.action(game, enemy, hero)
        game.gameLogic.grid.removeDead()
        expect(said).toEqual([barks.grim.firstBlow, barks.grim.critical, barks.grim.kill])
    })

    it("stays silent on a critical hit against an ally", () => {
        critRoll.next = () => -1
        const hero = piece(true), ally = piece(true)
        basicAttack.action(setup([[0, 0, hero], [1, 0, ally]]), ally, hero)
        expect(said).toEqual([])
    })

    it("reacts at a quarter of its HP and to a heal from someone else", () => {
        const hero = piece(true), enemy = piece(false), healer = piece(true)
        const game = setup([[0, 0, hero], [1, 0, enemy], [0, 1, healer]])
        hero.healt = 9
        basicAttack.action(game, hero, enemy)
        expect(said).toEqual([])
        hero.healt = 8
        basicAttack.action(game, hero, enemy)
        expect(said).toEqual([barks.grim.nearDeath])
        healing("heal", 1, 1).action(game, hero, hero)
        expect(said).toHaveLength(1)
        healing("heal", 1, 1).action(game, hero, healer)
        expect(said[1]).toBe(barks.grim.healed)
    })

    it("lets the bonded hero speak first when an ally falls, otherwise the nearest", () => {
        const fallen = piece(true), near = piece(true), far = piece(true), villager = piece(true, { npc: true })
        villager.character.personality = undefined
        near.character.personality = "gentle"
        far.character.personality = "loyal"
        fallen.healt = 0
        setup([[0, 0, fallen], [0, 1, villager], [1, 1, near], [5, 5, far]]).gameLogic.grid.removeDead()
        expect(said).toEqual([barks.gentle.allyFalls])
        far.bonds = { [fallen.character.id]: 1 }
        setup([[0, 0, fallen], [1, 1, near], [5, 5, far]]).gameLogic.grid.removeDead()
        expect(said[1]).toBe(barks.loyal.allyFalls)
    })
})
