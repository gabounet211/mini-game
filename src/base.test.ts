import { describe, expect, it } from "vitest"
import { applyHarvest, assignHarvest, emptyResources, harvestAmount, harvestYield, isBuildingUnlocked, specialistBonus } from "./base"
import { createCharacter } from "./character"
import { SaveData } from "./save"

function save(...roster: SaveData["roster"]): SaveData {
    return { roster, summons: 0, inventory: [], unlockedLevels: 1, lastTeam: [], memorial: [], resources: emptyResources(), harvest: {}, researchers: [], research: { progress: 0, done: [] } }
}

describe("harvest", () => {
    it("gives villager classes a bonus on their own resource", () => {
        const lumberjack = createCharacter("hero", "common", "lumberjack")
        expect(harvestAmount(lumberjack, "wood")).toBe(harvestYield + specialistBonus)
        expect(harvestAmount({ ...lumberjack, characterClass: "herbGatherer" }, "herbs")).toBe(harvestYield + specialistBonus)
        expect(harvestAmount(lumberjack, "food")).toBe(harvestYield)
    })

    it("gives 4 ore with a miner", () => {
        expect(harvestAmount(createCharacter("hero", "common", "miner"), "ore")).toBe(4)
    })

    it("halves the harvest of an injured hero", () => {
        const farmer = createCharacter("hero", "common", "farmer")
        farmer.injured = 1
        expect(harvestAmount(farmer, "food")).toBe(Math.ceil((harvestYield + specialistBonus) / 2))
    })

    it("gathers for each hero at the base who did not fight", () => {
        const hunter = createCharacter("hero", "common", "hunter")
        const soldier = createCharacter("hero", "uncommon", "soldier")
        const data = save(hunter, soldier)
        assignHarvest(data, hunter, "leather")
        assignHarvest(data, soldier, "ore")
        const lines = applyHarvest(data, [soldier.id])
        expect(data.resources).toEqual({ ...emptyResources(), leather: harvestYield + specialistBonus })
        expect(lines).toHaveLength(1)
    })

    it("forgets heroes who left the roster", () => {
        const farmer = createCharacter("hero", "common", "farmer")
        const data = save()
        assignHarvest(data, farmer, "food")
        applyHarvest(data, [])
        expect(data.harvest).toEqual({})
        expect(data.resources.food).toBe(0)
    })
})

describe("isBuildingUnlocked", () => {
    it("opens the shrine and library after 1-5 and the forge after 1-10", () => {
        const progress = save()
        expect(isBuildingUnlocked(progress, "fields")).toBe(true)
        expect(isBuildingUnlocked(progress, "shrine")).toBe(false)
        progress.unlockedLevels = 6
        expect(isBuildingUnlocked(progress, "shrine")).toBe(true)
        expect(isBuildingUnlocked(progress, "library")).toBe(true)
        expect(isBuildingUnlocked(progress, "forge")).toBe(false)
        progress.unlockedLevels = 11
        expect(isBuildingUnlocked(progress, "forge")).toBe(true)
    })
})
