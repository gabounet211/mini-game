import { beforeEach, describe, expect, it } from "vitest"
import { clearSave, loadOrCreateSave, loadSave, writeSave } from "./save"
import { emptyResources } from "./base"

beforeEach(() => {
    const store = new Map<string, string>()
    globalThis.localStorage = {
        getItem: key => store.get(key) ?? null,
        setItem: (key, value) => void store.set(key, value),
        removeItem: key => void store.delete(key),
    } as Storage
})

describe("save", () => {
    it("starts a new save with 5 heroes and only the first level unlocked", () => {
        const save = loadOrCreateSave()
        expect(save.roster).toHaveLength(5)
        expect(save.unlockedLevels).toBe(1)
        expect(loadSave().roster.map(character => character.id)).toEqual(save.roster.map(character => character.id))
    })

    it("gives a hero from an older save a nation that stays the same on the next load", () => {
        localStorage.setItem("miniGameSave", JSON.stringify({ version: 1, roster: [{ id: "a", entity: "hero", rarity: "common", characterClass: "farmer", stats: {}, level: 1, experience: 0, equipment: {} }] }))
        const nation = loadSave().roster[0].nation
        expect(nation).toBeTruthy()
        for (let i = 0; i < 5; i++)
            expect(loadSave().roster[0].nation).toBe(nation)
    })

    it("fills fields missing from an older save", () => {
        localStorage.setItem("miniGameSave", JSON.stringify({ version: 1, roster: [{ entity: "hero", rarity: "common", stats: {}, level: 2, experience: 0, equipment: {} }] }))
        const save = loadSave()
        expect(save.summons).toBe(0)
        expect(save.inventory).toEqual([])
        expect(save.lastTeam).toEqual([])
        expect(save.resources).toEqual(emptyResources())
        expect(save.harvest).toEqual({})
        expect(save.research).toEqual({ progress: 0, done: [] })
        expect(save.roster[0]).toMatchObject({ statPoints: 0, finaleAttempts: [], championsDefeated: [], classChanges: [] })
        expect(save.roster[0].id).toBeTruthy()
        expect(save.roster[0]).toMatchObject({ skillPoints: 1, skills: {}, equippedSkills: [] })
    })

    it("can be written and cleared", () => {
        const save = loadOrCreateSave()
        save.summons = 3
        save.lastTeam = [save.roster[1].id]
        writeSave(save)
        expect(loadSave().summons).toBe(3)
        expect(loadSave().lastTeam).toEqual([save.roster[1].id])
        clearSave()
        expect(loadSave().roster).toEqual([])
    })

    it("moves unlocked levels to the 10-level chapters once, for older saves", () => {
        localStorage.setItem("miniGameSave", JSON.stringify({ version: 1, roster: [], unlockedLevels: 7 }))
        expect(loadSave().unlockedLevels).toBe(13)
        localStorage.setItem("miniGameSave", JSON.stringify({ version: 1, levelLayout: 2, roster: [], unlockedLevels: 15 }))
        expect(loadSave().unlockedLevels).toBe(20)
        localStorage.setItem("miniGameSave", JSON.stringify({ version: 1, roster: [], unlockedLevels: 3 }))
        expect(loadSave().unlockedLevels).toBe(3)
        const save = loadSave()
        save.unlockedLevels = 12
        writeSave(save)
        expect(loadSave().unlockedLevels).toBe(12)
    })
})
