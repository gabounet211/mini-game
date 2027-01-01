import { describe, expect, it, vi } from "vitest"
import { Object3D } from "three"
import { Grid } from "./grid"
import { Piece } from "./piece"
import { Character, createCharacter } from "./character"
import { basicAttack, moveAction } from "./action"
import { Game } from "./game"
import type { SaveData } from "./save"
import { applyScars, gestureTarget, makeLastGesture, pendingGestures } from "./lastGesture"
import { knownCritChance, rollTraits, traitResistance, traitRows, traits } from "./trait"

vi.mock("./gltf", () => ({ levels: { keys: () => [], getLevel: () => ({}) } }))

function hero(changes: Partial<Character> = {}) {
    const character = createCharacter("test", "common", "farmer")
    character.stats = { strength: 4, resistance: 0, constitution: 7, willpower: 4, knowledge: 4, intelligence: 1, dexterity: 4, perception: 0 }
    return Object.assign(character, { name: "Ana", nation: undefined, traits: [] }, changes) as Character
}

function piece(player: boolean, character = hero(), config = {}) {
    const created = new Piece({ obj: new Object3D(), name: player ? "hero" : "Goblin", offset: 0, rarity: "common", actions: [], ...config }, character, player)
    created.actions = [basicAttack]
    created.die = () => new Promise(() => {})
    return created
}

function foe(config = {}) {
    return piece(false, hero({ name: "Goblin" }), config)
}

function setup(pieces: [x: number, y: number, piece: Piece][], lastGestures = true) {
    const grid = Object.create(Grid.prototype) as Grid
    const cells: Record<string, true | Piece> = {}
    for (let x = 0; x < 8; x++)
        for (let y = 0; y < 8; y++)
            cells[x + ',' + y] = true
    for (const [x, y, piece] of pieces) {
        cells[x + ',' + y] = piece
        piece.grid = grid
    }
    Object.assign(grid, { cells, gridsize: 8, seeThrough: new Set(), fallen: [], dying: [], lastGestures })
    return grid
}

const scar = (key: string) => [{ key, origin: "scar" as const, discovered: true, level: "1-7" }]

describe("last gesture", () => {
    it("waits for the player instead of removing the hero, on a deadly level only", () => {
        const user = piece(true), enemy = foe(), grid = setup([[1, 1, user], [1, 2, enemy]])
        user.takeDamage(99, "physical", enemy)
        grid.removeDead()
        expect([pendingGestures(grid).length, grid.fallen.length]).toEqual([1, 0])
        const other = piece(true), safe = setup([[1, 1, other]], false)
        other.takeDamage(99, "physical", enemy)
        safe.removeDead()
        expect([pendingGestures(safe).length, safe.fallen.length]).toEqual([0, 1])
    })

    it("holds on once with a scar, then falls for good", () => {
        const user = piece(true), enemy = foe(), grid = setup([[1, 1, user], [1, 2, enemy]])
        user.addEffect({ kind: "poison", amount: 3, turns: 3 }, true)
        user.takeDamage(99, "physical", enemy)
        grid.removeDead()
        expect(makeLastGesture(user, "holdOn", () => 0)).toContain("Bad Knee")
        expect(user.lowestHealt).toBe(1)
        expect([user.healt, user.effects.length, pendingGestures(grid).length]).toEqual([1, 0, 0])
        const save = { roster: [hero({ id: user.character.id })] } as unknown as SaveData
        expect(applyScars(save, [user], "1-7", character => character.name!)[0]).toContain("keeps a scar: Bad Knee")
        expect(save.roster[0].lastGesture).toBe(true)
        expect(traitRows(save.roster[0])[0][1]).toContain("a scar from 1-7")
        user.takeDamage(99, "physical", enemy)
        grid.removeDead()
        expect(grid.fallen).toEqual([user])
        const veteran = piece(true, hero({ lastGesture: true })), next = setup([[1, 1, veteran]])
        veteran.takeDamage(99, "physical", enemy)
        next.removeDead()
        expect(next.fallen).toEqual([veteran])
    })

    it("takes the attacker along", () => {
        const user = piece(true), enemy = foe(), grid = setup([[1, 1, user], [1, 2, enemy]])
        user.takeDamage(99, "physical", enemy)
        grid.removeDead()
        expect(makeLastGesture(user, "takeAlong")).toContain("takes " + enemy.name + " along")
        grid.removeDead()
        expect(grid.fallen).toHaveLength(2)
        expect([user.tookAlong, enemy.banished, user.scar]).toEqual([enemy.name, true, undefined])
    })

    it("only wounds a champion, and needs an enemy to take", () => {
        const user = piece(true), chief = foe({ champion: true, maxHealt: 50 })
        setup([[1, 1, user], [1, 2, chief]])
        user.takeDamage(99, "physical", chief)
        makeLastGesture(user, "takeAlong")
        expect([chief.healt, user.tookAlong]).toEqual([50 - user.maxHealt, undefined])
        user.healt = 1
        user.wastedAway = false
        user.lastAttacker = chief
        user.addEffect({ kind: "poison", amount: 3, turns: 2 }, true)
        user.startOwnTurn(0)
        expect([user.healt <= 0, gestureTarget(user)]).toEqual([true, undefined])
        user.wastedAway = false
        const lich = foe({ invulnerable: true })
        setup([[1, 1, user], [1, 2, lich]])
        for (const attacker of [undefined, lich, piece(true)]) {
            user.lastAttacker = attacker
            expect(gestureTarget(user)).toBeUndefined()
        }
    })
})

describe("scars", () => {
    it("are never drawn at birth and change the hero", () => {
        for (let i = 0; i < 200; i++)
            expect(rollTraits("rare").some(trait => traits[trait.key].scar)).toBe(false)
        const plain = piece(true), knee = piece(true, hero({ traits: scar("badKnee") })), wound = piece(true, hero({ traits: scar("oldWound") }))
        expect([knee.moveRange - plain.moveRange, wound.maxHealt - plain.maxHealt]).toEqual([-1, -2])
        expect(traitResistance(wound)).toBe(0)
        wound.healt = 2
        expect(traitResistance(wound)).toBe(3)
        expect(piece(true, hero({ traits: scar("lostEye") })).stats.willpower).toBe(5)
        expect(knownCritChance(0.3, hero({ traits: scar("lostEye") }))).toBeCloseTo(0.2)
    })

    it("Bad Knee holds its ground against a push", () => {
        const push = moveAction("push", 1, 1, {}, { kind: "push", cells: 1 })
        const knee = piece(true, hero({ traits: scar("badKnee") })), plain = piece(true), enemy = foe()
        for (const [target, moved] of [[knee, false], [plain, true]] as const) {
            const grid = setup([[3, 3, target], [3, 2, enemy]])
            push.action({ gameLogic: { grid } } as unknown as Game, target, enemy)
            expect(grid.pieceAt(grid.getPosition(target)!) === target && grid.getPosition(target)!.y !== 3).toBe(moved)
        }
    })
})
