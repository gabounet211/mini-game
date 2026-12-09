import { beforeEach, describe, expect, it } from "vitest"
import { Object3D } from "three"
import { Grid } from "./grid"
import { concentrationBreakEvent, concentrationRoll, Piece, PieceConfig } from "./piece"
import { Character, createCharacter } from "./character"
import { critRoll } from "./action"
import { Game } from "./game"
import { weaponAction } from "./skill"
import { recipes } from "./forge"
import { channelConcentration, items, lifeOnKillHeal, sunderResistance, venomMaxStacks } from "./items"

function hero(equipment: Character["equipment"] = {}) {
    const character = createCharacter("test", "common", "farmer")
    character.stats = { strength: 4, resistance: 1, constitution: 10, willpower: 4, knowledge: 1, intelligence: 1, dexterity: 4, perception: 1 }
    character.equipment = equipment
    return character
}

function piece(player: boolean, character = hero()) {
    const config: PieceConfig = { obj: new Object3D(), name: "test", offset: 0, rarity: "common", actions: [] }
    return new Piece(config, character, player)
}

function setup(pieces: [x: number, y: number, piece: Piece][]) {
    const grid = Object.create(Grid.prototype) as Grid
    const cells: Record<string, true | Piece> = {}
    for (let x = 0; x < 6; x++)
        for (let y = 0; y < 6; y++)
            cells[x + ',' + y] = true
    for (const [x, y, piece] of pieces)
        cells[x + ',' + y] = piece
    Object.assign(grid, { cells })
    return { gameLogic: { grid } } as unknown as Game
}

beforeEach(() => {
    critRoll.next = () => 0.99
    concentrationRoll.next = () => 1
    concentrationBreakEvent.notify = () => {}
})

describe("rare items with a power", () => {
    it("can be forged with rare materials", () => {
        for (const key of ["bloodboundRing", "thornedMail", "venomDagger", "guardbreaker", "channelingStaff"]) {
            expect(items[key].rare).toBe(true)
            expect(items[key].power).toBeTruthy()
            expect((recipes[key].mythril ?? 0) + (recipes[key].gabounathium ?? 0)).toBeGreaterThan(0)
        }
    })

    it("the ring heals the wearer when it defeats an enemy", () => {
        const wearer = piece(true, hero({ jewelry: "bloodboundRing" }))
        wearer.healt -= 5
        const before = wearer.healt
        wearer.onKill()
        expect(wearer.healt).toBe(before + lifeOnKillHeal)
    })

    it("the staff gives back concentration when the wearer defeats an enemy", () => {
        const wearer = piece(true, hero({ weapon: "channelingStaff" }))
        wearer.concentration = 0
        wearer.onKill()
        expect(wearer.concentration).toBe(Math.min(wearer.maxConcentration, channelConcentration))
    })

    it("the armor sends back part of the damage of an enemy hit", () => {
        const wearer = piece(true, hero({ armor: "thornedMail" })), enemy = piece(false)
        const before = enemy.healt
        wearer.takeDamage(4, "magic", enemy)
        expect(enemy.healt).toBe(before - 1)
        const again = enemy.healt
        wearer.takeDamage(4, "magic", enemy, false)
        expect(enemy.healt).toBe(again)
    })

    it("the dagger adds a stack of poison with each weapon attack", () => {
        const character = hero({ weapon: "venomDagger" })
        const user = piece(true, character), enemy = piece(false)
        const game = setup([[0, 0, user], [1, 0, enemy]])
        const attack = weaponAction(character)!
        for (let count = 0; count < venomMaxStacks + 2; count++)
            attack.action(game, enemy, user)
        expect(enemy.effectAmount("poison")).toBe(venomMaxStacks)
        const before = enemy.healt
        enemy.startOwnTurn(0)
        expect(before - enemy.healt).toBe(venomMaxStacks)
    })

    it("another poison keeps the dagger stacks and the longer duration", () => {
        const character = hero({ weapon: "venomDagger" })
        const user = piece(true, character), enemy = piece(false)
        const game = setup([[0, 0, user], [1, 0, enemy]])
        const attack = weaponAction(character)!
        attack.action(game, enemy, user)
        attack.action(game, enemy, user)
        attack.action(game, enemy, user)
        enemy.addEffect({ kind: "poison", amount: 0, turns: 4 }, true)
        const poison = enemy.effects.find(effect => effect.kind === "poison")!
        expect(poison.amount).toBe(3)
        expect(poison.turns).toBe(4)
    })

    it("the sword lowers the resistance of the target with each weapon attack", () => {
        const character = hero({ weapon: "guardbreaker" })
        const user = piece(true, character), enemy = piece(false)
        const game = setup([[0, 0, user], [1, 0, enemy]])
        const attack = weaponAction(character)!
        attack.action(game, enemy, user)
        expect(enemy.effectAmount("resistanceDown")).toBe(sunderResistance)
        attack.action(game, enemy, user)
        expect(enemy.effectAmount("resistanceDown")).toBe(sunderResistance * 2)
    })
})
