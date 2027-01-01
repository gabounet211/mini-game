import { beforeEach, describe, expect, it, vi } from "vitest"
import { Object3D, Vector2 } from "three"
import { Grid } from "./grid"
import { Piece, PieceConfig } from "./piece"
import { Character, createCharacter } from "./character"
import { areaAction, basicAttack, critRoll } from "./action"
import { Game } from "./game"
import type { SaveData } from "./save"
import type { Personality } from "./bark"
import { applyDoubt, maxDoubt, resolveChance, resolveRoll, testDoubt } from "./doubt"

vi.mock("./gltf", () => ({ levels: { keys: () => [], getLevel: () => ({}) } }))

const { companionCell, fleeCell, playShakenTurn } = await import("./shaken")
const { awakeningTriggers, transferExperience } = await import("./rewards")

function hero(changes: Partial<Character> = {}) {
    const character = createCharacter("test", "common", "farmer")
    character.nation = undefined
    character.stats = { strength: 4, resistance: 0, constitution: 7, willpower: 4, knowledge: 4, intelligence: 1, dexterity: 4, perception: 0 }
    return Object.assign(character, changes)
}

function piece(player: boolean, character: Character = hero(), config: Partial<PieceConfig> = {}) {
    const created = new Piece({ obj: new Object3D(), name: "test", offset: 0, rarity: "common", actions: [basicAttack], ...config }, character, player)
    created.actions = [basicAttack]
    created.wait = () => Promise.resolve()
    created.die = () => new Promise(() => {})
    return created
}

function setup(pieces: [x: number, y: number, piece: Piece][]) {
    const grid = Object.create(Grid.prototype) as Grid
    const cells: Record<string, true | Piece> = {}
    for (let x = 0; x < 9; x++)
        for (let y = 0; y < 9; y++)
            cells[x + ',' + y] = true
    for (const [x, y, piece] of pieces) {
        cells[x + ',' + y] = piece
        piece.grid = grid
    }
    Object.assign(grid, { cells, gridsize: 9, fallen: [], dying: [], seeThrough: new Set() })
    return { settleLastGestures: () => Promise.resolve(), gameLogic: { grid } } as unknown as Game
}

const at = (game: Game, piece: Piece) => game.gameLogic.grid.getPosition(piece)!
const shaken = (personality: Personality) => {
    const created = piece(true, hero({ personality, doubt: maxDoubt }))
    created.shaken = true
    return created
}

beforeEach(() => {
    critRoll.next = () => 0.99
    resolveRoll.next = () => 0.99
})

describe("doubt in combat", () => {
    it("rises when an ally falls, more for a bonded hero or a coward, not for a villager", () => {
        const fallen = piece(true), other = piece(true), friend = piece(true), enemy = piece(false)
        const coward = piece(true, hero({ traits: [{ key: "coward", origin: "nature", discovered: false }] }))
        friend.bonds = { [fallen.character.id]: 1 }
        const villager = piece(true, hero(), { npc: true })
        const game = setup([[0, 0, fallen], [1, 0, other], [2, 0, friend], [3, 0, coward], [4, 0, villager], [5, 5, enemy]])
        villager.healt = 0
        game.gameLogic.grid.removeDead()
        expect(other.doubt).toBe(0)
        fallen.healt = 0
        game.gameLogic.grid.removeDead()
        expect([other, friend, coward, enemy].map(piece => piece.doubt)).toEqual([2, 4, 3, 0])
        expect([...coward.revealedTraits]).toEqual(["coward"])
    })

    it("tests willpower once per combat at 10", () => {
        const calm = piece(true, hero({ doubt: 9 })), full = piece(true, hero({ doubt: 10 }))
        expect(testDoubt(calm)).toBeUndefined()
        expect(testDoubt(full)).toBe("shaken")
        expect(testDoubt(full)).toBeUndefined()
        full.endOwnTurn()
        expect(full.shaken).toBe(false)
        expect(resolveChance(4)).toBeCloseTo(0.3)
        expect(resolveChance(40)).toBe(0.75)
    })

    it("Resolve gives back HP and the turn, clears harm and may awaken a skill", () => {
        resolveRoll.next = () => 0
        const user = piece(true, hero({ doubt: 10 }))
        user.healt = 3
        user.addEffect({ kind: "stun", amount: 0, turns: 2 }, true)
        user.startOwnTurn(0)
        expect(testDoubt(user)).toBe("resolve")
        expect(user).toMatchObject({ healt: 13, doubt: 0, effects: [], movePoints: user.moveRange, actionPoints: user.maxActionPoints })
        expect(awakeningTriggers(user)).toContain("found new resolve")
    })
})

describe("a shaken hero", () => {
    it("charges the enemy its personality picks, then calms down to 6", async () => {
        for (const [personality, expected] of [["fiery", 0], ["proud", 1], ["grim", 2]] as [Personality, number][]) {
            const user = shaken(personality)
            const near = piece(false), strong = piece(false, hero({ stats: { ...hero().stats, constitution: 9 } })), wounded = piece(false)
            wounded.healt = 15
            const game = setup([[4, 4, user], [4, 6, near], [1, 4, strong], [7, 4, wounded]])
            const before = [near, strong, wounded].map(enemy => enemy.healt)
            await playShakenTurn(user, game)
            const hurt = [near, strong, wounded].map((enemy, index) => enemy.healt < before[index])
            expect(hurt).toEqual([0, 1, 2].map(index => index === expected))
            expect(user).toMatchObject({ doubt: 6, actionPoints: 0, movePoints: 0 })
        }
    })

    it("flees, joins its companion or freezes", async () => {
        const wary = shaken("wary"), enemy = piece(false)
        const flight = setup([[4, 4, wary], [4, 5, enemy]])
        expect(fleeCell(wary, flight)!.y).toBeLessThan(4)
        await playShakenTurn(wary, flight)
        expect(Grid.manathanDistance(at(flight, wary), new Vector2(4, 5))).toBe(1 + wary.moveRange)
        expect(enemy.healt).toBe(enemy.maxHealt)
        const loyal = shaken("loyal"), near = piece(true), friend = piece(true)
        loyal.bonds = { [friend.character.id]: 1 }
        const reunion = setup([[4, 4, loyal], [4, 5, near], [8, 4, friend], [3, 4, piece(false)]])
        expect(companionCell(loyal, reunion)).toEqual(new Vector2(7, 4))
        const gentle = shaken("gentle")
        const still = setup([[4, 4, gentle], [4, 5, enemy]])
        await playShakenTurn(gentle, still)
        expect(at(still, gentle)).toEqual(new Vector2(4, 4))
        expect(enemy.healt).toBe(enemy.maxHealt)
    })

    it("is already calmer if its last blow ends the battle", async () => {
        const user = shaken("fiery"), enemy = piece(false)
        const game = setup([[4, 4, user], [4, 5, enemy]])
        const doubts: number[] = []
        user.wait = async () => void doubts.push(user.doubt)
        await playShakenTurn(user, game)
        expect(doubts.length).toBeGreaterThan(0)
        expect(new Set(doubts)).toEqual(new Set([6]))
    })

    it("never uses an attack that hits allies", async () => {
        const user = shaken("fiery"), ally = piece(true), enemy = piece(false)
        user.actions = [areaAction("shower", 1, 3, {}, { shape: { kind: "square", size: 2 }, damage: "physical", friendlyFire: true })]
        await playShakenTurn(user, setup([[4, 4, user], [4, 6, enemy], [5, 7, ally]]))
        expect(ally.healt).toBe(ally.maxHealt)
    })
})

describe("doubt between combats", () => {
    const save = (...roster: Character[]) => ({ roster, inventory: [], bonds: {} }) as unknown as SaveData

    it("follows the result, the MVP, the music, a close call and rest", () => {
        const [plain, best, close, resting] = [5, 5, 5, 5].map(doubt => hero({ doubt }))
        const heroes = [plain, best, close].map(character => piece(true, character))
        heroes[2].healt = 2
        applyDoubt(save(plain, best, close, resting), heroes, true, heroes[1], () => "Renzo")
        expect([plain, best, close, resting].map(character => character.doubt)).toEqual([4, 2, 5, 3])
        const bard = hero({ doubt: 5, characterClass: "bard" }), listener = hero({ doubt: 5 })
        applyDoubt(save(bard, listener), [piece(true, bard), piece(true, listener)], true, undefined, () => "Renzo")
        expect(listener.doubt).toBe(3)
        const beaten = hero({ doubt: 6 })
        const lines = applyDoubt(save(beaten), [piece(true, beaten)], false, undefined, () => "Renzo")
        expect(beaten.doubt).toBe(8)
        expect(lines[0]).toContain("Renzo is full of doubt (8 / 10)")
    })

    it("weighs on heroes bonded to a sacrificed one", () => {
        const from = hero({ nation: "soh" }), to = hero(), friend = hero({ nation: "soh" })
        transferExperience(save(from, to, friend), from, to)
        expect(friend.doubt).toBe(3)
        expect(to.doubt).toBeUndefined()
    })
})
