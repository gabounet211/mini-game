import { describe, expect, it } from "vitest"
import { Object3D } from "three"
import { Grid } from "./grid"
import { Piece, PieceConfig } from "./piece"
import { Character, createCharacter, createHero } from "./character"
import { Game } from "./game"
import { applyBonds, bondBonus, bondKey, bondLevel, bondLevelBetween, heroBonds, sameNation } from "./bond"
import { randomNation } from "./nation"
import { physicalAttack } from "./action"
import type { SaveData } from "./save"

function piece(player: boolean, id: string) {
    const config: PieceConfig = { obj: new Object3D(), name: "test", offset: 0, rarity: "common", actions: [] }
    const character = createCharacter("test", "common")
    character.id = id
    character.nation = undefined
    character.stats = { strength: 4, resistance: 0, constitution: 10, willpower: 3, knowledge: 1, intelligence: 1, dexterity: 4, perception: 0 }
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

describe("hero bonds", () => {
    it("reaches level 1 after 5 combats together and level 2 after 15", () => {
        expect(bondLevel(4)).toBe(0)
        expect(bondLevel(5)).toBe(1)
        expect(bondLevel(15)).toBe(2)
        const [a, b, c] = ["a", "b", "c"].map(id => ({ id, nation: "soh" }) as Character)
        c.nation = "empire"
        expect(heroBonds({ [bondKey("a", "c")]: 2, [bondKey("b", "c")]: 20 }, a, [a, b, c])).toEqual({ b: 1 })
        expect(heroBonds({ [bondKey("a", "b")]: 15 }, a, [a, b, c])).toEqual({ b: 2 })
    })

    it("starts heroes of the same nation at bond level 1", () => {
        const knight = { id: "k", nation: "soh" } as Character, guard = { id: "g", nation: "soh" } as Character, brawler = { id: "b", nation: "empire" } as Character
        expect(sameNation(knight, guard)).toBe(true)
        expect(bondLevelBetween({}, knight, guard)).toBe(1)
        expect(bondLevelBetween({}, knight, brawler)).toBe(0)
        expect(bondLevelBetween({ [bondKey("k", "g")]: 15 }, knight, guard)).toBe(2)
        expect(sameNation({ id: "x" } as Character, { id: "y" } as Character)).toBe(false)
    })

    it("gives each hero a nation of its class, or one of the four main regions", () => {
        expect(randomNation("knight")).toBe("soh")
        expect(["soh", "alpheim", "empire", "goldenCounts"]).toContain(randomNation("farmer"))
        expect(createHero("hero").nation).toBeTruthy()
    })

    it("counts a combat for every pair of heroes still in the roster", () => {
        const a = piece(true, "a"), b = piece(true, "b"), fallen = piece(true, "fallen")
        const save = { roster: [a.character, b.character], bonds: { [bondKey("a", "b")]: 4 } } as unknown as SaveData
        const lines = applyBonds(save, [a, b, fallen], character => character.id, () => 0.99)
        expect(save.bonds).toEqual({ [bondKey("a", "b")]: 5 })
        expect(lines).toEqual(["a and b are now bonded (level 1): Friends · +1 damage side by side"])
    })

    it("gives +1 damage per bond level next to the bonded ally, diagonals included, without stacking", () => {
        const fighter = piece(true, "a"), friend = piece(true, "b"), other = piece(true, "c"), enemy = piece(false, "e")
        fighter.bonds = { b: 2, c: 1 }
        const game = setup([[2, 2, fighter], [3, 3, friend], [1, 2, other], [2, 3, enemy]])
        expect(bondBonus(game, fighter)).toBe(2)
        const before = enemy.healt
        physicalAttack("strike", 1, 1).action(game, enemy, fighter)
        expect(before - enemy.healt).toBe(3 + 2)
        expect(bondBonus(setup([[0, 0, fighter], [3, 3, friend]]), fighter)).toBe(0)
        expect(bondBonus(game, enemy)).toBe(0)
    })
})
