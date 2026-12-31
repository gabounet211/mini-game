import { beforeEach, describe, expect, it, vi } from "vitest"
import { Object3D } from "three"
import { Grid } from "./grid"
import { Piece, PieceConfig } from "./piece"
import { Character, createCharacter } from "./character"
import { basicAttack, critRoll, damageBonus, healing, spendAction } from "./action"
import { Game } from "./game"
import type { SaveData } from "./save"
import { emptyResources } from "./base"
import { equippedStats } from "./items"
import { fullName } from "./heroName"
import { hasTrait, maxPassiveDamage, traitRows } from "./trait"

vi.mock("./gltf", () => ({ levels: { keys: () => [], getLevel: () => ({}) } }))

const { activeDeeds, applyDeeds, levelNumber, toggleDeed, traitSlots } = await import("./deed")

function hero(...keys: string[]) {
    const character = createCharacter("test", "common", "farmer")
    character.name = "Renzo"
    character.nation = undefined
    character.stats = { strength: 4, resistance: 0, constitution: 7, willpower: 4, knowledge: 4, intelligence: 1, dexterity: 4, perception: 0 }
    character.traits = keys.map(key => ({ key, origin: "deed", discovered: true, level: "1-8" }))
    return character
}

function piece(player: boolean, character: Character = hero(), config: Partial<PieceConfig> = {}) {
    return new Piece({ obj: new Object3D(), name: "test", offset: 0, rarity: "common", actions: [], ...config }, character, player)
}

function setup(pieces: [x: number, y: number, piece: Piece][], fallen: Piece[] = []) {
    const grid = Object.create(Grid.prototype) as Grid
    const cells: Record<string, true | Piece> = {}
    for (let x = 0; x < 8; x++)
        for (let y = 0; y < 8; y++)
            cells[x + ',' + y] = true
    for (const [x, y, piece] of pieces) {
        cells[x + ',' + y] = piece
        piece.grid = grid
    }
    Object.assign(grid, { cells, gridsize: 8, fallen, dying: [] })
    return { gameLogic: { grid } } as unknown as Game
}

function hit(user: Piece, target: Piece, game: Game) {
    const before = target.healt
    basicAttack.action(game, target, user)
    return before - target.healt
}

function saveWith(...roster: Character[]) {
    return { roster, resources: emptyResources(), bonds: {} } as unknown as SaveData
}

const battle = { level: "Chapter 1 - 8: Camp Outskirts", won: true, protects: false }
const play = (save: SaveData, heroes: Piece[], changes = {}) => applyDeeds(save, heroes, { ...battle, ...changes }, character => character.name!)
const keys = (character: Character) => character.traits!.map(trait => trait.key)

beforeEach(() => {
    critRoll.next = () => 0.99
})

describe("earning traits by deeds", () => {
    it("writes the level and a nickname", () => {
        const character = hero(), user = piece(true, character)
        user.raceKills.goblin = 14
        play(saveWith(character), [user])
        expect(keys(character)).toEqual([])
        user.raceKills.goblin = 1
        const lines = play(saveWith(character), [user])
        expect(character.traits).toEqual([{ key: "goblinBane", origin: "deed", discovered: true, level: "1-8" }])
        expect(fullName(character)).toBe("Renzo the Goblin Hunter")
        expect(lines[0]).toContain("earned Goblin Bane in 1-8")
        expect(traitRows(character)[0][1]).toContain("earned in 1-8")
        expect(play(saveWith(character), [user])).toEqual([])
        expect(levelNumber("Chapter 3 - 10: Elwen's Phylactery (Champion)")).toBe("3-10")
    })

    it("counts kills by race when a dead enemy leaves the grid", () => {
        const user = piece(true), goblin = piece(false, hero(), { race: "goblin" })
        const game = setup([[0, 0, user], [1, 0, goblin]])
        goblin.die = () => new Promise(() => {})
        goblin.healt = 1
        hit(user, goblin, game)
        game.gameLogic.grid.removeDead()
        expect(user.raceKills).toEqual({ goblin: 1 })
    })

    it("turns Pain Tolerance into Battle-Hardened without taking a second slot", () => {
        const character = hero(), user = piece(true, character)
        user.healt = 9
        for (let combat = 0; combat < 3; combat++)
            play(saveWith(character), [user])
        expect(keys(character)).toEqual(["painTolerance"])
        user.healt = 2
        for (let combat = 0; combat < 3; combat++)
            play(saveWith(character), [user], { won: false })
        expect(keys(character)).toEqual(["battleHardened"])
        expect(fullName(character)).toBe("Renzo the Unbroken")
    })

    it("needs a victory for the last one standing and for protected villagers", () => {
        const character = hero(), other = hero()
        const user = piece(true, character), dead = piece(true, other)
        dead.healt = 0
        play(saveWith(character, other), [user, dead], { won: false, protects: true })
        play(saveWith(character), [user])
        expect(keys(character)).toEqual([])
        play(saveWith(character, other), [user, dead])
        expect(keys(character)).toEqual(["lastOneStanding"])
        const guardian = hero()
        for (let combat = 0; combat < 3; combat++)
            play(saveWith(guardian), [piece(true, guardian)], { protects: true })
        expect(keys(guardian)).toEqual(["shieldOfTheWeak"])
    })

    it("gives Survivor's Guilt only when a bonded hero is lost for good", () => {
        const character = hero(), friend = hero()
        const user = piece(true, character), dead = piece(true, friend)
        dead.healt = 0
        play(saveWith(character), [user, dead], { won: false })
        play(saveWith(character, friend), [user, dead], { won: false })
        expect(keys(character)).toEqual([])
        character.nation = friend.nation = "soh"
        play(saveWith(character), [user, dead], { won: false })
        expect(keys(character)).toEqual(["survivorsGuilt"])
        expect(equippedStats(character).willpower).toBe(3)
    })

    it("sets a trait aside when every slot is taken, and lets the player swap", () => {
        const character = hero("goblinBane"), user = piece(true, character)
        expect(traitSlots(character)).toBe(1)
        user.championKill = true
        play(saveWith(character), [user])
        expect(activeDeeds(character).map(trait => trait.key)).toEqual(["goblinBane"])
        expect(hasTrait(character, "chiefSlayer")).toBe(false)
        expect(toggleDeed(character, "chiefSlayer")).toBe(false)
        expect(toggleDeed(character, "goblinBane")).toBe(true)
        expect(toggleDeed(character, "chiefSlayer")).toBe(true)
        expect(hasTrait(character, "chiefSlayer")).toBe(true)
        character.characterClass = "soldier"
        expect(traitSlots(character)).toBe(2)
        character.characterClass = "berserker"
        expect(traitSlots(character)).toBe(3)
    })
})

describe("earned traits in combat", () => {
    it("Goblin Bane and Chief Slayer only count against their targets", () => {
        const user = piece(true, hero("goblinBane", "chiefSlayer"))
        const goblin = piece(false, hero(), { race: "goblin" }), bandit = piece(false, hero(), { race: "bandit" }), chief = piece(false, hero(), { race: "goblin", champion: true })
        const game = setup([[1, 1, user], [0, 1, goblin], [2, 1, bandit], [1, 0, chief]])
        expect(hit(user, goblin, game)).toBe(4)
        expect(hit(user, bandit, game)).toBe(3)
        expect(hit(user, chief, game)).toBe(5)
    })

    it("caps bonds and traits together at +3", () => {
        const user = piece(true, hero("goblinBane", "chiefSlayer", "survivorsGuilt")), ally = piece(true)
        const chief = piece(false, hero(), { race: "goblin", miniBoss: true })
        user.bonds = { [ally.character.id]: 2 }
        expect(damageBonus(setup([[1, 1, user], [0, 1, ally], [1, 0, chief]]), user, chief)).toBe(maxPassiveDamage)
    })

    it("Pain Tolerance softens burn and poison", () => {
        const user = piece(true, hero("painTolerance"))
        user.addEffect({ kind: "burn", amount: 0, turns: 2 }, true)
        user.addEffect({ kind: "poison", amount: 1, turns: 2 }, true)
        const before = user.healt
        user.startOwnTurn(0)
        expect(before - user.healt).toBe(1)
    })

    it("Battle-Hardened boosts the first attack of the turn below 5 HP", () => {
        const user = piece(true, hero("battleHardened")), enemy = piece(false)
        const game = setup([[0, 0, user], [1, 0, enemy]])
        user.healt = 4
        expect(hit(user, enemy, game)).toBe(4)
        spendAction(user, basicAttack)
        expect(hit(user, enemy, game)).toBe(3)
        user.endOwnTurn()
        expect(hit(user, enemy, game)).toBe(4)
    })

    it("Last One Standing gives 1 AP once every other hero has fallen", () => {
        const user = piece(true, hero("lastOneStanding")), ally = piece(true), villager = piece(true, hero(), { npc: true })
        setup([[0, 0, user], [1, 0, ally]])
        user.startOwnTurn(0)
        user.standAlone()
        expect(user.actionPoints).toBe(user.maxActionPoints)
        setup([[0, 0, user], [1, 0, villager]], [ally])
        user.startOwnTurn(0)
        user.standAlone()
        expect(user.actionPoints).toBe(user.maxActionPoints + 1)
        user.addEffect({ kind: "stun", amount: 0, turns: 1 }, true)
        user.startOwnTurn(0)
        user.standAlone()
        expect(user.actionPoints).toBe(0)
    })

    it("Shield of the Weak resists next to a villager or a wounded ally", () => {
        const user = piece(true, hero("shieldOfTheWeak")), ally = piece(true), villager = piece(true, hero(), { npc: true }), enemy = piece(false)
        const game = setup([[1, 1, user], [0, 1, ally], [1, 0, enemy]])
        expect(hit(enemy, user, game)).toBe(3)
        ally.healt = 3
        expect(hit(enemy, user, game)).toBe(2)
        expect(hit(enemy, user, setup([[1, 1, user], [2, 2, villager], [1, 0, enemy]]))).toBe(2)
    })

    it("Mender's heals shorten a harmful effect", () => {
        const user = piece(true, hero("mender")), ally = piece(true)
        ally.addEffect({ kind: "slow", amount: 1, turns: 2 }, true)
        healing("heal", 1, 1).action({} as Game, ally, user)
        expect(ally.effects[0].turns).toBe(1)
        healing("heal", 1, 1).action({} as Game, ally, user)
        expect(ally.effects).toEqual([])
    })
})
