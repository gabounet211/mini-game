import { beforeEach, describe, expect, it } from "vitest"
import { Object3D, Vector2 } from "three"
import { Grid } from "./grid"
import { concentrationRoll, Piece, PieceConfig } from "./piece"
import { Character, createCharacter } from "./character"
import { basicAttack, critRoll, healing, spendAction } from "./action"
import { Game } from "./game"
import { deriveAttributes, Rarity } from "./stats"
import { emptyResources } from "./base"
import type { SaveData } from "./save"
import { bondBonus } from "./bond"
import { applyTraits, combatsToDiscover, knownCritChance, oppositeTraits, rollCritical, rollTraits, traitAttributes, traitEvent, traitRows, traits } from "./trait"

let banners: string[] = []

function hero(...keys: string[]) {
    const character = createCharacter("test", "common", "farmer")
    character.stats = { strength: 4, resistance: 0, constitution: 10, willpower: 4, knowledge: 4, intelligence: 1, dexterity: 4, perception: 0 }
    character.traits = keys.map(key => ({ key, origin: "nature", discovered: false }))
    return character
}

function piece(player: boolean, character: Character = hero()) {
    const config: PieceConfig = { obj: new Object3D(), name: "test", offset: 0, rarity: "common", actions: [] }
    return new Piece(config, character, player)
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
    Object.assign(grid, { cells, gridsize: 8 })
    return { gameLogic: { grid } } as unknown as Game
}

function hit(user: Piece, target: Piece, game: Game) {
    const before = target.healt
    basicAttack.action(game, target, user)
    return before - target.healt
}

beforeEach(() => {
    banners = []
    critRoll.next = () => 0.99
    concentrationRoll.next = () => 1
    traitEvent.notify = (_piece, key) => void banners.push(key)
})

describe("rolling traits", () => {
    it("gives 1 trait to a common hero and 1 or 2 above, never opposites or two flaws", () => {
        for (const rarity of ["common", "uncommon", "rare", "legendary"] as Rarity[]) {
            const counts = new Set<number>()
            for (let i = 0; i < 500; i++) {
                const keys = rollTraits(rarity).map(trait => trait.key)
                counts.add(keys.length)
                expect(new Set(keys).size).toBe(keys.length)
                expect(keys.filter(key => traits[key].flaw).length).toBeLessThanOrEqual(1)
                expect(oppositeTraits.some(pair => pair.every(key => keys.includes(key)))).toBe(false)
            }
            expect([...counts].sort()).toEqual(rarity === "common" ? [1] : [1, 2])
        }
    })

    it("gives a pure flaw to about 1 hero in 4", () => {
        const flawed = Array.from({ length: 4000 }, () => rollTraits("rare")).filter(rolled => rolled.some(trait => traits[trait.key].flaw)).length
        expect(flawed / 4000).toBeGreaterThan(0.2)
        expect(flawed / 4000).toBeLessThan(0.3)
    })
})

describe("traits in combat", () => {
    it("Hot-Blooded and Blood-Shy change damage below half HP only", () => {
        for (const [key, change] of [["hotBlooded", 1], ["bloodShy", -1]] as [string, number][]) {
            const user = piece(true, hero(key)), enemy = piece(false)
            const game = setup([[0, 0, user], [1, 0, enemy]])
            expect(hit(user, enemy, game)).toBe(3)
            expect(banners).not.toContain(key)
            user.healt = user.maxHealt / 2 - 1
            expect(hit(user, enemy, game)).toBe(3 + change)
            expect(banners).toContain(key)
        }
    })

    it("Loner hits harder far from allies and never gets a bond bonus", () => {
        const user = piece(true, hero("loner")), ally = piece(true), enemy = piece(false)
        user.bonds = { [ally.character.id]: 2 }
        const close = setup([[0, 0, user], [1, 0, enemy], [0, 1, ally]])
        expect(bondBonus(close, user)).toBe(0)
        expect(banners).toEqual(["loner"])
        expect(hit(user, enemy, close)).toBe(3)
        expect(hit(user, enemy, setup([[0, 0, user], [1, 0, enemy], [0, 3, ally]]))).toBe(4)
    })

    it("Herd Heart is tougher next to an ally and weaker alone", () => {
        const user = piece(true, hero("herdHeart")), ally = piece(true), enemy = piece(false)
        const beside = setup([[0, 0, user], [1, 0, enemy], [1, 1, ally]])
        expect(hit(enemy, user, beside)).toBe(2)
        expect(hit(user, enemy, beside)).toBe(3)
        const alone = setup([[0, 0, user], [1, 0, enemy], [5, 5, ally]])
        expect(hit(enemy, user, alone)).toBe(3)
        expect(hit(user, enemy, alone)).toBe(2)
    })

    it("Grudge targets the last enemy who struck", () => {
        const user = piece(true, hero("grudge")), first = piece(false), second = piece(false)
        const game = setup([[1, 0, user], [0, 0, first], [2, 0, second]])
        expect(hit(user, first, game)).toBe(3)
        hit(first, user, game)
        expect(hit(user, first, game)).toBe(4)
        hit(second, user, game)
        expect(hit(user, first, game)).toBe(3)
        expect(hit(user, second, game)).toBe(4)
    })

    it("Cautious resists after a turn without attacking", () => {
        const user = piece(true, hero("cautious")), enemy = piece(false)
        const game = setup([[0, 0, user], [1, 0, enemy]])
        user.endOwnTurn()
        expect(hit(enemy, user, game)).toBe(2)
        user.startOwnTurn(0)
        hit(user, enemy, game)
        user.endOwnTurn()
        expect(hit(enemy, user, game)).toBe(3)
        user.startOwnTurn(0)
        expect(hit(enemy, user, game)).toBe(3)
    })

    it("Stubborn ignores enemy willpower loss and is healed 1 less", () => {
        const user = piece(true, hero("stubborn")), healer = piece(true)
        expect(user.addEffect({ kind: "willpowerDown", amount: 2, turns: 1 }, true)).toBe(false)
        expect(user.addEffect({ kind: "willpowerDown", amount: 2, turns: 1 }, false)).toBe(true)
        user.healt = 5
        healing("heal", 1, 1).action({} as Game, user, healer)
        expect(user.healt).toBe(5 + 4 - 1)
    })

    it("Steady Hands needs a turn without moving, Dull Eyes never crits", () => {
        critRoll.next = () => 0.05
        const steady = piece(true, hero("steadyHands")), enemy = piece(false)
        const game = setup([[0, 0, steady], [1, 0, enemy]])
        expect(hit(steady, enemy, game)).toBe(6)
        game.gameLogic.grid.move(new Vector2(0, 0), new Vector2(0, 1))
        expect(hit(steady, enemy, game)).toBe(3)
        const dull = piece(true, hero("dullEyes"))
        dull.stats.perception = 10
        expect(hit(dull, enemy, setup([[0, 0, dull], [1, 0, enemy]]))).toBe(3)
        expect(banners).toEqual(["steadyHands", "dullEyes"])
    })

    it("Cautious keeps guaranteed critical hits, and the skill page shows the known chance", () => {
        const cautious = hero("cautious"), dull = hero("dullEyes")
        expect(rollCritical(piece(true, cautious), 1.03, 0.985)).toBe(true)
        expect(rollCritical(piece(true, cautious), 0.09, 0.06)).toBe(false)
        expect(knownCritChance(0.15, dull)).toBe(0.15)
        dull.traits![0].discovered = cautious.traits![0].discovered = true
        expect(knownCritChance(0.15, dull)).toBe(0)
        expect(knownCritChance(0.15, cautious)).toBeCloseTo(0.1)
    })

    it("Cool Head keeps its concentration when a hit would break it", () => {
        concentrationRoll.next = () => 0
        const user = piece(true, hero("coolHead")), enemy = piece(false)
        user.usesConcentration = true
        const before = user.concentration
        hit(enemy, user, setup([[0, 0, user], [1, 0, enemy]]))
        expect(user.concentration).toBe(before)
        expect(banners).toEqual(["coolHead"])
    })

    it("Early Bird has 1 more AP on its first turn only, even as a reinforcement", () => {
        const user = piece(true, hero("earlyBird"))
        expect(user.actionPoints).toBe(user.maxActionPoints + 1)
        user.addEffect({ kind: "damageUp", amount: 1, turns: 1 }, false)
        user.startOwnTurn(0)
        expect(user.actionPoints).toBe(user.maxActionPoints + 1)
        spendAction(user, basicAttack)
        expect(banners).toEqual(["earlyBird"])
        user.endOwnTurn()
        user.startOwnTurn(0)
        expect(user.actionPoints).toBe(user.maxActionPoints)
    })

    it("announces a trait once, and never a known one", () => {
        const character = hero("hotBlooded")
        const user = piece(true, character), enemy = piece(false)
        const game = setup([[0, 0, user], [1, 0, enemy]])
        user.healt = 2
        hit(user, enemy, game)
        hit(user, enemy, game)
        expect(banners).toEqual(["hotBlooded"])
        character.traits![0].discovered = true
        const again = piece(true, character)
        again.healt = 2
        hit(again, enemy, setup([[0, 0, again], [1, 0, enemy]]))
        expect(banners).toHaveLength(1)
    })
})

describe("discovering traits", () => {
    function saveWith(character: Character) {
        return { roster: [character], resources: emptyResources() } as unknown as SaveData
    }

    it("hides the HP and Ms of a permanent trait until the end of the first combat", () => {
        const character = hero("quickFeet")
        const base = deriveAttributes(character.stats)
        expect(traitAttributes(base, character, true)).toEqual(base)
        expect(traitAttributes(base, character)).toMatchObject({ maxHealt: base.maxHealt - 2, moveRange: base.moveRange + 1 })
        expect(traitRows(character)[0][0]).toBe("Unknown trait")
        expect(applyTraits(saveWith(character), [piece(true, character)], false, () => "Renzo")[0]).toContain("Renzo has Quick Feet")
        expect(traitRows(character)[0][0]).toBe("Quick Feet")
        expect(traitAttributes(base, character, true).moveRange).toBe(base.moveRange + 1)
    })

    it("reveals a trait that never played after 5 combats", () => {
        const character = hero("coolHead")
        for (let combat = 1; combat <= combatsToDiscover; combat++) {
            expect(character.traits![0].discovered).toBe(false)
            applyTraits(saveWith(character), [piece(true, character)], true, () => "Renzo")
        }
        expect(character.traits![0].discovered).toBe(true)
    })

    it("Scavenger needs a victory, Glutton needs food", () => {
        const scavenger = hero("scavenger"), glutton = hero("glutton")
        const found = saveWith(scavenger)
        applyTraits(found, [piece(true, scavenger)], false, () => "Renzo")
        expect(found.resources).toEqual(emptyResources())
        applyTraits(found, [piece(true, scavenger)], true, () => "Renzo", () => 0)
        expect(found.resources.wood).toBe(1)
        const eaten = saveWith(glutton)
        applyTraits(eaten, [piece(true, glutton)], true, () => "Renzo")
        expect(eaten.resources.food).toBe(0)
        expect(glutton.doubt).toBe(1)
        eaten.resources.food = 2
        applyTraits(eaten, [piece(true, glutton)], false, () => "Renzo")
        expect(eaten.resources.food).toBe(1)
        expect(glutton.doubt).toBe(1)
        expect(glutton.traits![0].discovered).toBe(true)
    })
})
