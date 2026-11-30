import { describe, expect, it } from "vitest"
import { Object3D } from "three"
import { Piece, PieceConfig } from "./piece"
import { createCharacter } from "./character"
import { emptyResources } from "./base"
import { applyDrugUse, brewDrug, drugAmount, drugStock, takeDrug } from "./drug"
import { SaveData } from "./save"

function hero() {
    const config: PieceConfig = { obj: new Object3D(), name: "test", offset: 0, rarity: "common", actions: [] }
    const character = createCharacter("test", "common")
    character.stats = { strength: 4, resistance: 1, constitution: 10, willpower: 4, knowledge: 4, intelligence: 1, dexterity: 4, perception: 1 }
    return new Piece(config, character, true)
}

function save(): SaveData {
    return { roster: [], summons: 0, inventory: [], unlockedLevels: 1, lastTeam: [], memorial: [], resources: emptyResources(), harvest: {}, researchers: [], research: { progress: 0, done: [] } }
}

describe("drugs", () => {
    it("boosts willpower for 2 turns, then lowers it as much for 2 turns", () => {
        const user = hero()
        takeDrug(user, "volonthium")
        expect(user.stats.willpower).toBe(4 + drugAmount)
        user.endOwnTurn()
        user.endOwnTurn()
        expect(user.stats.willpower).toBe(4 + drugAmount)
        user.endOwnTurn()
        expect(user.stats.willpower).toBe(4 - drugAmount)
        user.endOwnTurn()
        expect(user.stats.willpower).toBe(4 - drugAmount)
        user.endOwnTurn()
        expect(user.stats.willpower).toBe(4)
    })

    it("keeps the crash when another willpower bonus replaces the drug", () => {
        const user = hero()
        takeDrug(user, "volonthium")
        user.addEffect({ kind: "willpowerUp", amount: 1, turns: 1 }, false)
        expect(user.stats.willpower).toBe(5)
        user.endOwnTurn()
        expect(user.stats.willpower).toBe(4 - drugAmount)
    })

    it("raises knowledge and concentration, then the crash lowers the maximum and the extra concentration is lost", () => {
        const user = hero()
        expect(user.concentration).toBe(7)
        takeDrug(user, "comprehiensium")
        expect(user.maxConcentration).toBe(10)
        expect(user.concentration).toBe(10)
        user.endOwnTurn()
        user.endOwnTurn()
        user.endOwnTurn()
        expect(user.maxConcentration).toBe(4)
        expect(user.concentration).toBe(4)
    })

    it("is prepared with resources and taken from the stock after the combat", () => {
        const data = save()
        expect(brewDrug(data, "comprehiensium")).toBe(false)
        data.resources.herbs = 3
        data.resources.leather = 1
        expect(brewDrug(data, "comprehiensium")).toBe(true)
        expect(drugStock(data, "comprehiensium")).toBe(1)
        expect(data.resources).toEqual(emptyResources())
        const user = hero()
        takeDrug(user, "comprehiensium")
        applyDrugUse(data, [user, hero()])
        expect(drugStock(data, "comprehiensium")).toBe(0)
    })
})
