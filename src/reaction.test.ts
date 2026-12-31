import { beforeEach, describe, expect, it, vi } from "vitest"
import { Object3D } from "three"
import { Grid } from "./grid"
import { concentrationRoll, Piece, PieceConfig } from "./piece"
import { Character, createCharacter } from "./character"
import { basicAttack, critRoll, hybridAttack, physicalAttack } from "./action"
import { Game } from "./game"
import type { SaveData } from "./save"
import { applyBonds, bondBonus, bondKey, BondType, bondTypeBetween, rivalBonus, rollBondType } from "./bond"
import { reactionEvent, reactionRoll } from "./reaction"
import { hasTrait, traitRows } from "./trait"

vi.mock("./gltf", () => ({ levels: { keys: () => [], getLevel: () => ({}) } }))

const { applyLessons, teachableTraits, toggleDeed } = await import("./deed")
const { applyMentoring } = await import("./rewards")

let banners: string[] = []

function hero(changes: Partial<Character> = {}) {
    const character = createCharacter("test", "common", "farmer")
    character.nation = undefined
    character.stats = { strength: 4, resistance: 0, constitution: 7, willpower: 4, knowledge: 4, intelligence: 1, dexterity: 4, perception: 0 }
    return Object.assign(character, changes)
}

function piece(player: boolean, character: Character = hero()) {
    const config: PieceConfig = { obj: new Object3D(), name: "test", offset: 0, rarity: "common", actions: [] }
    const created = new Piece(config, character, player)
    created.actions = [basicAttack]
    return created
}

function bond(first: Piece, second: Piece, type: BondType, level = 1) {
    for (const [a, b] of [[first, second], [second, first]]) {
        a.bonds[b.character.id] = level
        a.bondTypes[b.character.id] = type
    }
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

const save = (...roster: Character[]) => ({ roster, bonds: {}, bondTypes: {} }) as unknown as SaveData
const named = (character: Character) => character.name ?? "?"

beforeEach(() => {
    banners = []
    critRoll.next = () => 0.99
    concentrationRoll.next = () => 1
    reactionRoll.next = () => 0
    reactionEvent.notify = text => void banners.push(text)
})

describe("bond types", () => {
    it("turns opposite personalities into rivals and a level gap into a mentor", () => {
        const fiery = hero({ personality: "fiery" }), wary = hero({ personality: "wary" }), grim = hero({ personality: "grim", level: 4 })
        expect(rollBondType(fiery, wary, () => 0.5)).toBe("rival")
        expect(rollBondType(fiery, grim, () => 0.5)).toBe("mentor")
        expect(rollBondType(fiery, hero({ personality: "fiery" }), () => 0.5)).toBe("friend")
        expect(rollBondType(fiery, hero({ personality: "fiery" }), () => 0.1)).toBe("rival")
    })

    it("fixes the type at 5 combats together, once, also for an older bond", () => {
        const a = hero({ personality: "loyal" }), b = hero({ personality: "proud" })
        const data = save(a, b), key = bondKey(a.id, b.id)
        data.bonds![key] = 3
        data.bondTypes = undefined
        const heroes = [piece(true, a), piece(true, b)]
        expect(applyBonds(data, heroes, named, () => 0.5)).toEqual([])
        expect(bondTypeBetween(data.bondTypes, a, b)).toBe("friend")
        expect(applyBonds(data, heroes, named, () => 0.5)[0]).toContain("Rivals · +10% critical chance")
        applyBonds(data, heroes, named, () => 0.99)
        expect(data.bondTypes![key]).toBe("rival")
    })

    it("gives damage next to a friend and critical chance next to a rival", () => {
        const user = piece(true), friend = piece(true), rival = piece(true)
        bond(user, friend, "friend")
        bond(user, rival, "rival", 2)
        const game = setup([[1, 1, user], [0, 0, friend], [2, 2, rival]])
        expect(bondBonus(game, user)).toBe(1)
        expect(rivalBonus(user)).toBeCloseTo(0.2)
        user.character.traits = [{ key: "loner", origin: "nature", discovered: true }]
        expect(bondBonus(game, user)).toBe(0)
        expect(rivalBonus(user)).toBe(0)
    })

    it("lets the lower level learn mastery from its mentor", () => {
        const skills = () => ({ pitchforkStrike: { rank: 1, from: "farmer", mastery: 0 } })
        const mentor = hero({ level: 5, skills: skills(), name: "Osric" }), student = hero({ skills: skills(), name: "Maelle" })
        const data = save(mentor, student), key = bondKey(mentor.id, student.id)
        data.bonds![key] = 15
        data.bondTypes![key] = "mentor"
        const heroes = [piece(true, mentor), piece(true, student)]
        for (const hero of heroes)
            hero.skillUses = { pitchforkStrike: 1 }
        expect(applyMentoring(data, heroes)).toEqual(["Maelle learns from Osric: +2 mastery on each skill used"])
        expect(student.skills.pitchforkStrike.mastery).toBe(2)
        expect(mentor.skills.pitchforkStrike.mastery).toBe(0)
        student.level = 5
        expect(applyMentoring(data, heroes)).toEqual([])
    })
})

describe("reactions", () => {
    it("a friend takes a deadly blow once, and only if it survives", () => {
        const victim = piece(true), friend = piece(true), enemy = piece(false)
        bond(victim, friend, "friend")
        const game = setup([[1, 1, victim], [0, 1, friend], [2, 1, enemy]])
        victim.healt = 3
        friend.healt = 10
        basicAttack.action(game, victim, enemy)
        expect([victim.healt, friend.healt]).toEqual([3, 7])
        expect(banners).toHaveLength(1)
        basicAttack.action(game, victim, enemy)
        expect(victim.healt).toBe(0)
        const weak = piece(true), target = piece(true)
        bond(target, weak, "friend")
        const next = setup([[1, 1, target], [0, 1, weak], [2, 1, enemy]])
        target.healt = 3
        weak.healt = 3
        basicAttack.action(next, target, enemy)
        expect([target.healt, weak.healt]).toEqual([0, 3])
        target.healt = 3
        weak.healt = 4
        basicAttack.action(next, target, enemy)
        expect([target.healt, weak.healt]).toEqual([3, 1])
    })

    it("does nothing for a blow that does not kill, or a failed roll", () => {
        const victim = piece(true), friend = piece(true), enemy = piece(false)
        bond(victim, friend, "friend")
        const game = setup([[1, 1, victim], [0, 1, friend], [2, 1, enemy]])
        basicAttack.action(game, victim, enemy)
        expect(friend.healt).toBe(friend.maxHealt)
        victim.healt = 1
        reactionRoll.next = () => 0.25
        basicAttack.action(game, victim, enemy)
        expect(victim.healt).toBeLessThanOrEqual(0)
    })

    it("a rival strikes after a critical hit, if the target is in range", () => {
        const user = piece(true), rival = piece(true), enemy = piece(false)
        bond(user, rival, "rival")
        const rolls = [0, 0.99]
        critRoll.next = () => rolls.shift() ?? 0.99
        const game = setup([[1, 1, user], [2, 0, rival], [2, 1, enemy]])
        const before = enemy.healt
        basicAttack.action(game, enemy, user)
        expect(before - enemy.healt).toBe(6 + 3)
        expect(rival.reacted).toBe(true)
        const far = piece(true), archer = piece(true)
        archer.actions = [physicalAttack("shot", 1, 4)]
        bond(far, archer, "rival")
        critRoll.next = () => 0
        const distant = setup([[2, 2, far], [1, 1, archer], [3, 2, enemy]])
        const left = enemy.healt = enemy.maxHealt
        basicAttack.action(distant, enemy, far)
        expect(left - enemy.healt).toBe(12)
        expect(far.reacted).toBe(false)
    })
})

describe("a rival's kill during a hybrid attack", () => {
    it("stays with the rival", () => {
        const user = piece(true), rival = piece(true), enemy = piece(false)
        bond(user, rival, "rival")
        const rolls = [0]
        critRoll.next = () => rolls.shift() ?? 0.99
        const game = setup([[1, 1, user], [2, 0, rival], [2, 1, enemy]])
        const attack = hybridAttack("strike", 1, 1)
        enemy.healt = 8
        attack.action(game, enemy, user)
        expect(rival.reacted).toBe(true)
        expect(enemy.healt).toBeLessThanOrEqual(0)
        expect(enemy.lastAttacker).toBe(rival)
    })
})

describe("learning a trait from a companion", () => {
    it("teaches one discovered nature trait at bond level 2, never a flaw or an opposite", () => {
        const teacher = hero({ name: "Maelle", traits: [{ key: "quickFeet", origin: "nature", discovered: true }, { key: "grudge", origin: "nature", discovered: false }, { key: "dullEyes", origin: "nature", discovered: true }] })
        const student = hero({ name: "Renzo", traits: [] })
        expect(teachableTraits(teacher, student)).toEqual(["quickFeet"])
        expect(teachableTraits(teacher, hero({ traits: [{ key: "heavyFeet", origin: "nature", discovered: false }] }))).toEqual([])
        const data = save(teacher, student), heroes = [piece(true, teacher), piece(true, student)]
        data.bonds![bondKey(teacher.id, student.id)] = 14
        expect(applyLessons(data, heroes, named)).toEqual([])
        data.bonds![bondKey(teacher.id, student.id)] = 15
        expect(applyLessons(data, heroes, named)[0]).toContain("Renzo learned Quick Feet from Maelle")
        expect(traitRows(student)[0][1]).toContain("learned from Maelle")
        expect(piece(true, student).moveRange).toBe(6)
        expect(toggleDeed(student, "quickFeet")).toBe(true)
        expect(hasTrait(student, "quickFeet")).toBe(false)
        expect(piece(true, student).moveRange).toBe(5)
        teacher.traits![1].discovered = true
        expect(applyLessons(data, heroes, named)).toEqual([])
    })
})
