import { initSkills, migrateMastery, pruneSkills, skillPointsPerLevel } from "./skill"
import { Nation, randomNation } from "./nation"
import { canWield } from "./characterClass"
import { Character, createHero, createId, earlySummonChances, rollRarity } from "./character"
import { emptyResources, Material, Resource } from "./base"
import type { Drug } from "./drug"
import { findOrigin } from "./memory"
import { rollTraits } from "./trait"
import { randomPersonality } from "./bark"
import { randomHeroName, takenNames } from "./heroName"
import type { BondType } from "./bond"
import { EngravingKey, foundFragments } from "./engraving"
import type { PendingScene } from "./villageScene"
import { rollWish } from "./wish"

const saveKey = "miniGameSave"
const saveVersion = 1
const levelLayout = 3
const chapterLength = 10
const chapterOneOldLength = 5
const chapterTwoNewPositions = [0, 1, 3, 5, 6, 10]
const startingHeroes = 5

export interface SaveData {
    roster: Character[],
    summons: number,
    inventory: string[],
    unlockedLevels: number,
    lastTeam: string[],
    memorial: FallenHero[],
    resources: Record<Material, number>,
    harvest: Record<string, Resource>,
    researchers: string[],
    research: ResearchState,
    consumables?: Partial<Record<Drug, number>>,
    bonds?: Record<string, number>,
    bondTypes?: Record<string, BondType>,
    fragments?: Partial<Record<EngravingKey, number>>,
    scene?: PendingScene,
    lastScene?: string,
}

export interface ResearchState {
    current?: string,
    progress: number,
    done: string[],
}

export interface FallenHero {
    name: string,
    nickname?: string,
    characterClass?: string,
    level: number,
    levelTitle: string,
    origin?: string,
    nation?: Nation,
    memories?: number,
    wish?: string,
    tookAlong?: string,
}

export function loadSave(): SaveData {
    try {
        const data = JSON.parse(localStorage.getItem(saveKey) ?? "null")
        if (data?.version === saveVersion && Array.isArray(data.roster)) {
            const roster: Character[] = data.roster.map((stored: Character) => {
                const character = {
                    ...stored,
                    id: stored.id ?? createId(),
                    statPoints: stored.statPoints ?? 0,
                    finaleAttempts: stored.finaleAttempts ?? [],
                    championsDefeated: stored.championsDefeated ?? [],
                    classChanges: stored.classChanges ?? [],
                    nation: stored.nation ?? randomNation(stored.characterClass),
                    traits: stored.traits ?? rollTraits("common"),
                    personality: stored.personality ?? randomPersonality(),
                }
                if (!character.skills)
                    initSkills(character, (character.level - 1) * skillPointsPerLevel)
                else {
                    migrateMastery(character)
                    pruneSkills(character)
                }
                character.origin = findOrigin(character)
                return character
            })
            const memorial: FallenHero[] = data.memorial ?? []
            for (const character of roster)
                character.name ??= randomHeroName(character.nation!, takenNames({ roster, memorial }))
            for (const character of roster)
                character.wish ??= rollWish(character, { roster, bonds: data.bonds })
            const inventory: string[] = data.inventory ?? []
            const unwieldable = roster.filter(character => character.equipment?.weapon && !canWield(character, character.equipment.weapon))
            for (const character of unwieldable) {
                inventory.push(character.equipment.weapon!)
                character.equipment.weapon = undefined
            }
            const unlockedLevels = migrateUnlockedLevels(data)
            const loaded: SaveData = { roster, summons: data.summons ?? 0, inventory, unlockedLevels, lastTeam: data.lastTeam ?? [], memorial, resources: { ...emptyResources(), ...data.resources }, harvest: data.harvest ?? {}, researchers: data.researchers ?? [], research: { progress: 0, done: [], ...data.research }, consumables: data.consumables ?? {}, bonds: data.bonds ?? {}, bondTypes: data.bondTypes ?? {}, fragments: data.fragments ?? foundFragments(roster, unlockedLevels), scene: data.scene, lastScene: data.lastScene }
            if (unwieldable.length || !data.fragments || data.roster.some((stored: Character) => !stored.name || !stored.traits || !stored.personality || !stored.nation || !stored.origin || !stored.wish))
                writeSave(loaded)
            return loaded
        }
    } catch (error) {
        console.warn("Save could not be loaded", error)
    }
    return { roster: [], summons: 0, inventory: [], unlockedLevels: 1, lastTeam: [], memorial: [], resources: emptyResources(), harvest: {}, researchers: [], research: { progress: 0, done: [] }, fragments: {} }
}

function migrateUnlockedLevels(data: { unlockedLevels?: number, levelLayout?: number }) {
    let unlocked = data.unlockedLevels ?? 1
    const layout = data.levelLayout ?? 1
    if (layout < 2 && unlocked > chapterOneOldLength)
        unlocked += chapterLength - chapterOneOldLength
    if (layout < 3 && unlocked > chapterLength)
        unlocked = chapterLength + chapterTwoNewPositions[Math.min(unlocked - chapterLength, chapterTwoNewPositions.length - 1)]
    return unlocked
}

export function loadOrCreateSave(): SaveData {
    const save = loadSave()
    if (!save.roster.length) {
        for (let i = 0; i < startingHeroes; i++)
            save.roster.push(createHero("hero", rollRarity(Math.random, earlySummonChances(save.unlockedLevels)), Math.random, takenNames(save)))
        writeSave(save)
    }
    return save
}

export function writeSave(save: SaveData) {
    try {
        localStorage.setItem(saveKey, JSON.stringify({ version: saveVersion, levelLayout, ...save }))
    } catch (error) {
        console.warn("Save could not be written", error)
    }
}

export function clearSave() {
    try {
        localStorage.removeItem(saveKey)
    } catch (error) {
        console.warn("Save could not be cleared", error)
    }
}
