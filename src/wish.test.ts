import { describe, expect, it, vi } from "vitest"
import { Object3D } from "three"
import { Character, createCharacter, createHero } from "./character"
import { Piece } from "./piece"
import { basicAttack } from "./action"
import { Grid } from "./grid"
import { bondKey } from "./bond"
import { emptyResources } from "./base"
import type { SaveData } from "./save"
import { applyDoubt, witnessFall } from "./doubt"
import { hasTrait, rollTraits, traitResistance, traitRows, traits } from "./trait"
import { applyWishes, fulfillWish, rollWish, wishes, wishStatus } from "./wish"

vi.mock("./gltf", () => ({ levels: { keys: () => [], getLevel: () => ({}) } }))

const { activeDeeds, toggleDeed } = await import("./deed")
const { applyMastery } = await import("./rewards")

function hero(name: string, changes: Partial<Character> = {}) {
    const character = createCharacter("test", "common", "farmer")
    character.stats = { strength: 4, resistance: 0, constitution: 7, willpower: 4, knowledge: 4, intelligence: 1, dexterity: 4, perception: 0 }
    return Object.assign(character, { name, nation: undefined, traits: [] }, changes) as Character
}

function piece(character: Character, player = true, config = {}) {
    const created = new Piece({ obj: new Object3D(), name: "test", offset: 0, rarity: "common", actions: [], ...config }, character, player)
    created.actions = [basicAttack]
    return created
}

function place(pieces: [x: number, y: number, piece: Piece][]) {
    const grid = Object.create(Grid.prototype) as Grid
    const cells: Record<string, true | Piece> = {}
    for (const [x, y, piece] of pieces) {
        cells[x + ',' + y] = piece
        piece.grid = grid
    }
    Object.assign(grid, { cells, gridsize: 8, seeThrough: new Set() })
}

const save = (...roster: Character[]) => ({ roster, bonds: {}, bondTypes: {}, resources: emptyResources() }) as unknown as SaveData
const named = (character: Character) => character.name!
const gift = (key: string) => [{ key, origin: "wish" as const, discovered: true }]

function drawn(character: Character, data = save(character)) {
    const keys = new Set<string>()
    for (let roll = 0; roll < 1; roll += 0.02)
        keys.add(rollWish(character, data, () => roll).key)
    return keys
}

describe("rollWish", () => {
    it("gives every hero a wish and never a wish trait at birth", () => {
        expect(createHero("hero").wish).toBeTruthy()
        for (let i = 0; i < 200; i++)
            expect(rollTraits("rare").some(trait => traits[trait.key].wish)).toBe(false)
    })

    it("skips wishes already reached or impossible", () => {
        expect(drawn(hero("Ana")).size).toBe(Object.keys(wishes).length)
        expect(drawn(hero("Ana", { traits: [{ key: "loner", origin: "nature", discovered: false }] }))).not.toContain("companion")
        const veteran = hero("Ben", { finaleAttempts: ["chapter2"], classChanges: ["chapter1"] })
        veteran.skills[veteran.equippedSkills[0]].rank = 3
        const friend = hero("Cyr"), data = save(veteran, friend)
        data.bonds![bondKey(veteran.id, friend.id)] = 15
        expect([...drawn(veteran, data)].sort()).toEqual(["elwen", "everyoneHome", "spotlight", "unscathed"])
    })
})

describe("applyWishes", () => {
    it("counts combats in a row without a fall", () => {
        const a = hero("Ana", { wish: { key: "everyoneHome", progress: 3 } }), b = hero("Ben")
        const data = save(a, b), heroes = [piece(a), piece(b)]
        heroes[1].healt = 0
        applyWishes(data, heroes, true, undefined, named)
        expect(wishStatus(a)).toBe("0 / 5")
        heroes[1].healt = 5
        for (let i = 0; i < 4; i++)
            expect(applyWishes(data, heroes, false, undefined, named)).toEqual([])
        expect(applyWishes(data, heroes, true, undefined, named)[0]).toContain("gained Keeper's Vow")
        expect(wishStatus(a)).toBe("fulfilled")
        expect(traitRows(a)[0][1]).toContain("a wish fulfilled")
        expect(applyWishes(data, heroes, true, undefined, named)).toEqual([])
        expect([activeDeeds(a).length, toggleDeed(a, "keepersVow")]).toEqual([0, false])
    })

    it("needs an unhurt victory for Untouched", () => {
        const a = hero("Ana", { wish: { key: "unscathed", progress: 0 } }), fighter = piece(a)
        applyWishes(save(a), [fighter], false, undefined, named)
        fighter.takeDamage(1, "pure")
        fighter.heal(5)
        applyWishes(save(a), [fighter], true, undefined, named)
        expect(a.wish!.done).toBeFalsy()
        applyWishes(save(a), [piece(a)], true, undefined, named)
        applyWishes(save(a), [piece(a)], true, undefined, named)
        expect([wishStatus(a), hasTrait(a, "untouched")]).toEqual(["2 / 3", false])
        applyWishes(save(a), [piece(a)], true, undefined, named)
        expect(hasTrait(a, "untouched")).toBe(true)
    })

    it("replaces a wish lost with the only attempt at a champion", () => {
        const a = hero("Ana", { wish: { key: "marco", progress: 0 }, finaleAttempts: ["chapter2"] })
        expect(applyWishes(save(a), [piece(a)], false, undefined, named, () => 0)[0]).toContain("lets go of a wish")
        expect(a.wish!.key).toBe("elwen")
        a.finaleAttempts.push("chapter3")
        a.championsDefeated.push("chapter3")
        expect(applyWishes(save(a), [piece(a)], true, undefined, named)[0]).toContain("Quiet Heart")
    })

    it("fulfills a class change outside combat", () => {
        const a = hero("Ana", { wish: { key: "newLife", progress: 0 } }), before = piece(a).maxHealt
        expect(fulfillWish(save(a), a, named)).toEqual([])
        a.classChanges.push("chapter1")
        expect(fulfillWish(save(a), a, named)).toHaveLength(1)
        expect(piece(a).maxHealt).toBe(before + 2)
    })
})

describe("wish traits", () => {
    it("Settled Score gives 1 AP on the first turn against a champion", () => {
        const user = piece(hero("Ana", { traits: gift("settledScore") })), base = user.actionPoints
        place([[1, 1, user], [5, 5, piece(hero("x"), false)]])
        user.openBattle()
        expect(user.actionPoints).toBe(base)
        place([[1, 1, user], [5, 5, piece(hero("x"), false, { champion: true })]])
        user.openBattle()
        expect(user.actionPoints).toBe(base + 1)
        user.endOwnTurn()
        user.startOwnTurn(0)
        expect(user.actionPoints).toBe(base)
    })

    it("Keeper's Vow protects neighbours, Untouched protects until hurt", () => {
        const keeper = piece(hero("Ana", { traits: gift("keepersVow") })), near = piece(hero("Ben")), clean = piece(hero("Cyr", { traits: gift("untouched") }))
        place([[1, 1, keeper], [2, 2, near], [6, 6, clean]])
        expect([keeper, near, clean].map(traitResistance)).toEqual([0, 3, 3])
        clean.takeDamage(1, "pure")
        expect(traitResistance(clean)).toBe(0)
    })

    it("Quiet Heart and Center Stage ease doubt, Master's Hand adds mastery", () => {
        const quiet = piece(hero("Ana", { traits: gift("quietHeart") }))
        witnessFall(piece(hero("x")), [quiet])
        expect(quiet.doubt).toBe(1)
        const star = hero("Ben", { doubt: 5, traits: gift("centerStage") }), other = hero("Cyr", { doubt: 5 }), fighters = [piece(star), piece(other)]
        applyDoubt(save(star, other), fighters, true, undefined, named)
        expect([star.doubt, other.doubt]).toEqual([3, 3])
        const teacher = hero("Dan", { traits: gift("mastersHand") }), skill = teacher.equippedSkills[0], fighter = piece(teacher)
        fighter.skillUses = { [skill]: 2 }
        applyMastery(save(teacher), [fighter])
        expect(teacher.skills[skill].mastery).toBe(3)
    })
})
