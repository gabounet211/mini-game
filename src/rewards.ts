import { Character } from "./character"
import { Rarity } from "./stats"
import { characterClasses } from "./characterClass"
import { Piece, PieceConfig } from "./piece"
import { loadSave, SaveData, writeSave } from "./save"
import { addMastery, awakeningHealt, baseSkill, formatSkillName, skillPointsPerLevel, tryAwakening } from "./skill"
import { conditionMet, conditionText } from "./awakening"
import { applyBonds, bondLevelBetween, bondTypeBetween, mentorMastery } from "./bond"
import { randomItem, itemName, itemSlots } from "./items"
import { levels } from "./gltf"
import { applyHarvest, Material, resourceNames } from "./base"
import { applyResearch } from "./research"
import { applyDrugUse } from "./drug"
import { applyFragments } from "./engraving"
import { rollScene } from "./villageScene"
import { applyWishes } from "./wish"
import { applyScars } from "./lastGesture"
import { unlockedMemoryCount } from "./memory"
import { applyDeeds, applyLessons, levelNumber } from "./deed"
import { addDoubt, applyDoubt, mourners, sacrificeDoubt } from "./doubt"
import { applyTraits, hasTrait, isLateBloomer, lateBloomerExperience, lateBloomerLevel, lateBloomerPoints } from "./trait"

export const killExperience = 6
export const victoryExperience = 3
export const championExperience = 10
export const statPointsPerLevel = 2
export const summonRewardChance = 0.25
export const lootChance = 0.5
export const sacrificeExperience = 5
export const sacrificeShare = 0.5
export const injuryCombats = 1

export const freeLevelGap = 1
export const reductionPerLevel = 0.25
export const minimumExperienceShare = 0.1

export function experienceShare(heroLevel: number, recommendedLevel?: number) {
    if (recommendedLevel === undefined)
        return 1
    const gap = heroLevel - recommendedLevel - freeLevelGap
    return gap <= 0 ? 1 : Math.max(minimumExperienceShare, 1 - gap * reductionPerLevel)
}

export function characterName(character: Character) {
    return character.name ?? (character.characterClass ? characterClasses[character.characterClass].name : character.entity)
}

export function isDeadly(levelKey: string) {
    return !levels.getLevel(levelKey).introduction
}

export function applyCasualties(save: SaveData, heroes: Piece[], levelKey: string) {
    const lines: string[] = []
    const fighting = new Set(heroes.map(hero => hero.character.id))
    for (const character of save.roster)
        if (character.injured)
            character.injured = fighting.has(character.id) ? 0 : character.injured - 1
    for (const hero of heroes) {
        const character = save.roster.find(candidate => candidate.id === hero.character.id)
        if (!character || hero.healt > 0)
            continue
        if (!isDeadly(levelKey)) {
            character.injured = injuryCombats
            lines.push(characterName(character) + ' is injured and will miss the next combat.')
            continue
        }
        for (const slot of itemSlots) {
            const item = character.equipment[slot]
            if (item)
                save.inventory.push(item)
        }
        save.roster.splice(save.roster.indexOf(character), 1)
        save.lastTeam = save.lastTeam.filter(id => id !== character.id)
        save.memorial.push({ name: characterName(character), nickname: character.nickname, characterClass: character.name ? character.characterClass : undefined, level: character.level, levelTitle: levels.getLevel(levelKey).title, origin: character.origin, nation: character.nation, memories: unlockedMemoryCount(character), wish: character.wish?.done ? character.wish.key : undefined, tookAlong: hero.tookAlong })
        lines.push(characterName(character) + ' has fallen' + (hero.tookAlong ? ' and took ' + hero.tookAlong + ' along' : '') + '. Their equipment returns to the inventory.')
    }
    if (save.roster.length && save.roster.every(character => character.injured)) {
        for (const character of save.roster)
            character.injured = 0
        lines.push('With no one left standing, the whole team rests and recovers.')
    }
    return lines
}

export const legendaryExperience = 1.25

export function experienceToNextLevel(level: number, rarity?: Rarity, lateBloomer = false) {
    return Math.ceil(10 * level * (rarity === "legendary" ? legendaryExperience : 1) * (lateBloomer && level < lateBloomerLevel ? lateBloomerExperience : 1))
}

export function addExperience(character: Character, amount: number) {
    let levelsGained = 0
    character.experience += amount
    while (character.experience >= experienceToNextLevel(character.level, character.rarity, isLateBloomer(character))) {
        character.experience -= experienceToNextLevel(character.level, character.rarity, isLateBloomer(character))
        character.level++
        character.statPoints += isLateBloomer(character) && character.level > lateBloomerLevel ? lateBloomerPoints : statPointsPerLevel
        character.skillPoints += skillPointsPerLevel
        levelsGained++
    }
    return levelsGained
}

export function totalExperience(character: Character) {
    let total = character.experience
    for (let level = 1; level < character.level; level++)
        total += experienceToNextLevel(level, character.rarity)
    return total
}

export function sacrificeValue(character: Character) {
    return Math.floor(totalExperience(character) * sacrificeShare) + sacrificeExperience
}

export function transferExperience(save: SaveData, from: Character, to: Character) {
    if (from === to || !save.roster.includes(from) || !save.roster.includes(to))
        return 0
    for (const slot of itemSlots) {
        const item = from.equipment[slot]
        if (item)
            save.inventory.push(item)
    }
    for (const mourner of mourners(save, from))
        addDoubt(mourner, sacrificeDoubt)
    save.roster.splice(save.roster.indexOf(from), 1)
    return addExperience(to, sacrificeValue(from))
}

function recordFinale(character: Character, levelKey: string, won: boolean) {
    const level = levels.getLevel(levelKey)
    if (!level.finale)
        return
    character.finaleAttempts.push(level.chapter)
    if (won)
        character.championsDefeated.push(level.chapter)
}

export function applyMastery(save: SaveData, heroes: Piece[]) {
    const lines: string[] = []
    for (const hero of heroes) {
        const character = save.roster.find(candidate => candidate.id === hero.character.id)
        if (!character)
            continue
        for (const [name, uses] of Object.entries(hero.skillUses))
            if (addMastery(character, name, uses + (hasTrait(character, "mastersHand") ? 1 : 0)))
                lines.push(characterName(character) + ': ' + formatSkillName(name) + ' reached rank ' + character.skills[name].rank + '!')
    }
    return lines
}

export const mvpMastery = 2

export function combatMvp(heroes: Piece[]) {
    let best: Piece | undefined
    for (const hero of heroes)
        if (hero.healt > 0 && hero.damageDealt + hero.healingDone > (best ? best.damageDealt + best.healingDone : 0))
            best = hero
    return best
}

export function applyMvp(save: SaveData, heroes: Piece[]) {
    const mvp = combatMvp(heroes)
    const character = mvp && save.roster.find(candidate => candidate.id === mvp.character.id)
    if (!mvp || !character)
        return []
    const lines = [characterName(character) + ' is the MVP (' + mvp.damageDealt + ' damage, ' + mvp.healingDone + ' healing): +' + mvpMastery + ' mastery on each skill used']
    for (const name of Object.keys(mvp.skillUses))
        if (addMastery(character, name, mvpMastery))
            lines.push(characterName(character) + ': ' + formatSkillName(name) + ' reached rank ' + character.skills[name].rank + '!')
    return lines
}

export function applyMentoring(save: SaveData, heroes: Piece[]) {
    const lines: string[] = []
    const fighters = heroes.map(hero => ({ hero, character: save.roster.find(candidate => candidate.id === hero.character.id) }))
    for (const { hero, character: student } of fighters) {
        if (!student)
            continue
        const mentors = fighters.map(({ character }) => character).filter(character => !!character && character.level > student.level && bondTypeBetween(save.bondTypes, character, student) === "mentor") as Character[]
        const mentor = mentors.sort((a, b) => bondLevelBetween(save.bonds, b, student) - bondLevelBetween(save.bonds, a, student))[0]
        const skills = Object.keys(hero.skillUses).filter(name => student.skills[name])
        if (!mentor || !skills.length)
            continue
        const mastery = bondLevelBetween(save.bonds, mentor, student) * mentorMastery
        lines.push(characterName(student) + ' learns from ' + characterName(mentor) + ': +' + mastery + ' mastery on each skill used')
        for (const name of skills)
            if (addMastery(student, name, mastery))
                lines.push(characterName(student) + ': ' + formatSkillName(name) + ' reached rank ' + student.skills[name].rank + '!')
    }
    return lines
}

export function awakeningTriggers(hero: Piece) {
    const triggers: string[] = []
    if (hero.healt > 0 && hero.lowestHealt <= awakeningHealt)
        triggers.push('survived at ' + hero.lowestHealt + ' HP')
    if (hero.championKill)
        triggers.push('struck down the champion')
    if (hero.healt > 0 && hero.foundResolve)
        triggers.push('found new resolve')
    return triggers
}

export function applyAwakening(save: SaveData, heroes: Piece[]) {
    const lines: string[] = []
    for (const hero of heroes) {
        const character = save.roster.find(candidate => candidate.id === hero.character.id)
        if (!character)
            continue
        for (const [name, uses] of Object.entries(hero.skillUses)) {
            const known = character.skills[name]
            const condition = baseSkill(character, name)?.awakenWhen
            if (!known || known.awakened || !condition || !conditionMet(condition, hero.skillRecords?.[name], uses))
                continue
            known.awakened = true
            lines.push(characterName(character) + ' managed to ' + conditionText(condition) + ': ' + formatSkillName(name) + ' has awakened!')
        }
        for (const trigger of awakeningTriggers(hero)) {
            const name = tryAwakening(character, hero.skillUses)
            if (name)
                lines.push(characterName(character) + ' ' + trigger + ': ' + formatSkillName(name) + ' has awakened!')
        }
    }
    return lines
}

function battleOf(levelKey: string, won: boolean) {
    const level = levels.getLevel(levelKey)
    const entities: Record<string, PieceConfig> = levels.entities
    return { level: level.title, won, protects: level.entities.some(([, , entity, player]) => player && entities[entity].npc) }
}

export function grantDefeatResults(heroes: Piece[], levelKey: string) {
    const save = loadSave()
    const lines = [...applyHarvest(save, heroes.map(hero => hero.character.id)), ...applyResearch(save, heroes.map(hero => hero.character.id)), ...applyCasualties(save, heroes, levelKey), ...applyMastery(save, heroes), ...applyMvp(save, heroes), ...applyMentoring(save, heroes), ...applyAwakening(save, heroes), ...applyBonds(save, heroes, characterName), ...applyDoubt(save, heroes, false, combatMvp(heroes), characterName), ...applyTraits(save, heroes, false, characterName), ...applyDeeds(save, heroes, battleOf(levelKey, false), characterName), ...applyLessons(save, heroes, characterName)]
    applyDrugUse(save, heroes)
    for (const hero of heroes) {
        const character = save.roster.find(candidate => candidate.id === hero.character.id)
        if (character)
            recordFinale(character, levelKey, false)
    }
    lines.push(...applyScars(save, heroes, levelNumber(levels.getLevel(levelKey).title), characterName))
    lines.push(...applyWishes(save, heroes, false, combatMvp(heroes), characterName))
    save.scene = rollScene(save, heroes, false)
    writeSave(save)
    return lines
}

export function applyMaterials(save: SaveData, levelKey: string) {
    const found = Object.entries(levels.getLevel(levelKey).materials ?? {}) as [Material, number][]
    for (const [material, amount] of found)
        save.resources[material] += amount
    return found.length ? ['Materials found: ' + found.map(([material, amount]) => amount + ' ' + resourceNames[material]).join(', ')] : []
}

export function grantVictoryRewards(heroes: Piece[], levelKey: string) {
    const save = loadSave()
    const lines = [...applyHarvest(save, heroes.map(hero => hero.character.id)), ...applyResearch(save, heroes.map(hero => hero.character.id)), ...applyCasualties(save, heroes, levelKey), ...applyMastery(save, heroes), ...applyMvp(save, heroes), ...applyMentoring(save, heroes), ...applyAwakening(save, heroes), ...applyBonds(save, heroes, characterName), ...applyDoubt(save, heroes, true, combatMvp(heroes), characterName), ...applyTraits(save, heroes, true, characterName), ...applyDeeds(save, heroes, battleOf(levelKey, true), characterName), ...applyLessons(save, heroes, characterName)]
    applyDrugUse(save, heroes)
    const keys = levels.keys()
    const nextUnlocked = Math.min(keys.length, keys.indexOf(levelKey) + 2)
    if (nextUnlocked > save.unlockedLevels) {
        save.unlockedLevels = nextUnlocked
        lines.push('New level unlocked: ' + levels.getLevel(keys[nextUnlocked - 1]).title)
    }
    for (const hero of heroes) {
        const character = save.roster.find(candidate => candidate.id === hero.character.id)
        if (!character)
            continue
        recordFinale(character, levelKey, true)
        const classItem = Object.values(characterClasses).find(characterClass => characterClass.evolvesFrom === character.characterClass)?.requiredItem
        if (levels.getLevel(levelKey).finale && character.rarity === "legendary" && classItem) {
            save.inventory.push(classItem)
            lines.push('The champion dropped: ' + itemName(classItem))
        }
        const fullAmount = victoryExperience + hero.kills * killExperience + (levels.getLevel(levelKey).finale ? championExperience : 0)
        const share = experienceShare(character.level, levels.getLevel(levelKey).recommendedLevel)
        const amount = Math.max(1, Math.round(fullAmount * share))
        const levelsGained = addExperience(character, amount)
        lines.push(characterName(character) + ': +' + amount + ' XP' + (share < 1 ? ' (reduced: level too high)' : '') + (levelsGained ? ' - Level up! (Level ' + character.level + ')' : ''))
    }
    if (Math.random() < summonRewardChance) {
        save.summons++
        lines.push('You found a summon token!')
    }
    lines.push(...applyMaterials(save, levelKey), ...applyFragments(save, levels.getLevel(levelKey)))
    if (Math.random() < lootChance) {
        const item = randomItem()
        save.inventory.push(item)
        lines.push('You found: ' + itemName(item))
    }
    lines.push(...applyScars(save, heroes, levelNumber(levels.getLevel(levelKey).title), characterName))
    lines.push(...applyWishes(save, heroes, true, combatMvp(heroes), characterName))
    save.scene = rollScene(save, heroes, true)
    writeSave(save)
    return lines
}
