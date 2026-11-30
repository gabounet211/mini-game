import { describe, expect, it } from "vitest"
import { Group, Object3D, Vector2 } from "three"
import { Grid } from "./grid"
import { Piece, PieceConfig } from "./piece"
import { createCharacter } from "./character"
import { Game } from "./game"
import { drainWill, raiseDead, willDrain } from "./lich"

function setup(pieces: [x: number, y: number, piece: Piece][], fallen: Piece[] = []) {
    const grid = Object.create(Grid.prototype) as Grid
    const cells: Record<string, true | Piece> = {}
    for (let x = 0; x < 10; x++)
        for (let y = 0; y < 10; y++)
            cells[x + ',' + y] = true
    for (const [x, y, piece] of pieces)
        cells[x + ',' + y] = piece
    Object.assign(grid, { cells, fallen, gridsize: 10, scene: new Group() })
    return { gameLogic: { grid } } as unknown as Game
}

function piece(player: boolean, config: Partial<PieceConfig> = {}) {
    const character = createCharacter("test", "common")
    character.stats = { strength: 2, resistance: 1, constitution: 5, willpower: 3, knowledge: 1, intelligence: 1, dexterity: 4, perception: 1 }
    return new Piece({ obj: new Object3D(), name: "test", offset: 0, rarity: "common", actions: [], ...config }, character, player)
}

describe("Elwen", () => {
    it("cannot lose HP while invulnerable", () => {
        const elwen = piece(false, { invulnerable: true })
        const before = elwen.healt
        elwen.takeDamage(10, "physical", piece(true))
        expect(elwen.healt).toBe(before)
    })

    it("raises the last fallen undead at full HP on a free cell next to her", () => {
        const elwen = piece(false, { undead: true, lich: true })
        const zombie = piece(false, { name: "Zombie", undead: true })
        const skeleton = piece(false, { name: "Skeleton", undead: true })
        const hero = piece(true)
        skeleton.healt = 0
        const game = setup([[5, 5, elwen]], [zombie, skeleton, hero])
        const raised = raiseDead(elwen, game)
        expect(raised).toHaveLength(1)
        expect(raised[0].name).toBe("Skeleton")
        expect(raised[0].healt).toBe(raised[0].maxHealt)
        const pos = game.gameLogic.grid.getPosition(raised[0])!
        expect(Math.max(Math.abs(pos.x - 5), Math.abs(pos.y - 5))).toBe(1)
        expect(game.gameLogic.grid.fallen).toEqual([zombie, hero])
    })

    it("does not raise fallen heroes", () => {
        const elwen = piece(false, { undead: true, lich: true })
        const game = setup([[5, 5, elwen]], [piece(true)])
        expect(raiseDead(elwen, game)).toHaveLength(0)
    })

    it("lowers the willpower of heroes in the square of 2 cells around her", () => {
        const elwen = piece(false, { undead: true, lich: true })
        const near = piece(true)
        const corner = piece(true)
        const far = piece(true)
        const game = setup([[5, 5, elwen], [5, 6, near], [7, 7, corner], [5, 8, far]])
        drainWill(elwen, game)
        expect(near.effectAmount("willpowerDown")).toBe(willDrain)
        expect(corner.effectAmount("willpowerDown")).toBe(willDrain)
        expect(far.hasEffect("willpowerDown")).toBe(false)
        expect(game.gameLogic.grid.getPosition(near)).toEqual(new Vector2(5, 6))
    })
})
