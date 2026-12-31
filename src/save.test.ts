import { beforeEach, describe, expect, it } from "vitest"
import { clearSave, loadOrCreateSave, loadSave, writeSave } from "./save"
import { emptyResources } from "./base"
import { heroNames } from "./heroName"
import type { HeroTrait } from "./trait"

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
        expect(new Set(save.roster.map(character => character.name)).size).toBe(5)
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

    it("names the heroes of an older save once, without duplicates, and leaves the memorial alone", () => {
        const stored = (id: string) => ({ id, entity: "hero", rarity: "common", characterClass: "farmer", nation: "empire", origin: "farmer", stats: {}, level: 1, experience: 0, equipment: {} })
        const memorial = [{ name: "Farmer", level: 2, levelTitle: "1-6" }]
        localStorage.setItem("miniGameSave", JSON.stringify({ version: 1, roster: Array.from({ length: 30 }, (_, index) => stored("h" + index)), memorial }))
        const names = loadSave().roster.map(character => character.name)
        expect(new Set(names).size).toBe(30)
        expect(names.every(name => heroNames.empire.includes(name!))).toBe(true)
        expect(loadSave().roster.map(character => character.name)).toEqual(names)
        expect(loadSave().memorial).toEqual(memorial)
    })

    it("gives a hero from an older save one hidden trait and a personality that stay the same on the next load", () => {
        localStorage.setItem("miniGameSave", JSON.stringify({ version: 1, roster: [{ id: "a", entity: "hero", rarity: "rare", characterClass: "guard", stats: {}, level: 3, experience: 0, equipment: {} }] }))
        const { traits, personality } = loadSave().roster[0] as { traits: HeroTrait[], personality: string }
        expect(personality).toBeTruthy()
        expect(traits).toHaveLength(1)
        expect(traits[0].discovered).toBe(false)
        for (let i = 0; i < 5; i++)
            expect(loadSave().roster[0]).toMatchObject({ traits, personality })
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
