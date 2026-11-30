import { Character } from "./character"
import { SaveData } from "./save"
import type { Building } from "./lobby"

export const buildingUnlocks: Partial<Record<Building, number>> = {
    shrine: 5,
    library: 5,
    forge: 10,
    dwarvenForge: 20,
}

export function isBuildingUnlocked(save: SaveData, building: Building) {
    return save.unlockedLevels > (buildingUnlocks[building] ?? 0)
}

export type Resource = "wood" | "food" | "leather" | "ore" | "herbs"

export type Material = Resource | "mythril" | "gabounathium"

export const resources: Resource[] = ["wood", "food", "leather", "ore", "herbs"]
export const materials: Material[] = [...resources, "mythril", "gabounathium"]

export const resourceNames: Record<Material, string> = {
    wood: "Wood",
    food: "Food",
    leather: "Leather",
    ore: "Ore",
    herbs: "Herbs",
    mythril: "Mythril",
    gabounathium: "Gabounathium",
}

export const specialistResources: Record<string, Resource> = {
    lumberjack: "wood",
    farmer: "food",
    hunter: "leather",
    miner: "ore",
    herbGatherer: "herbs",
}

export const harvestYield = 2
export const specialistBonus = 2

export function emptyResources(): Record<Material, number> {
    return { wood: 0, food: 0, leather: 0, ore: 0, herbs: 0, mythril: 0, gabounathium: 0 }
}

export function harvestAmount(character: Character, resource: Resource) {
    const amount = harvestYield + (specialistResources[character.characterClass ?? ""] === resource ? specialistBonus : 0)
    return character.injured ? Math.ceil(amount / 2) : amount
}

export function isHarvesting(save: SaveData, character: Character) {
    return character.id in save.harvest
}

export function assignHarvest(save: SaveData, character: Character, resource?: Resource) {
    if (resource) {
        save.harvest[character.id] = resource
        save.researchers = save.researchers.filter(id => id !== character.id)
    }
    else
        delete save.harvest[character.id]
}

export function applyHarvest(save: SaveData, fightingIds: string[]) {
    const gathered = emptyResources()
    for (const [id, resource] of Object.entries(save.harvest)) {
        const character = save.roster.find(candidate => candidate.id === id)
        if (!character) {
            delete save.harvest[id]
            continue
        }
        if (fightingIds.includes(id))
            continue
        gathered[resource] += harvestAmount(character, resource)
    }
    const lines: string[] = []
    for (const resource of resources) {
        save.resources[resource] += gathered[resource]
        if (gathered[resource])
            lines.push('Harvest: +' + gathered[resource] + ' ' + resourceNames[resource])
    }
    return lines
}
