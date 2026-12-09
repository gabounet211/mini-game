import { Action } from "./action"
import { getItem, ItemPower, sunderMaxStacks, sunderResistance, sunderTurns, venomMaxStacks, venomTurns } from "./items"
import type { Character } from "./character"
import { canWield, characterClasses, weaponAttackAction } from "./characterClass"
import { fusionActions, fusionClass, fusionCost, fusionRank, FusionRecipe, fusionRecipes } from "./fusion"

export interface KnownSkill {
    rank: number
    from: string
    mastery?: number
    awakened?: boolean
}

export const maxSkillRank = 3
export const awakeningChance = 0.25
export const awakeningHealt = 2
export const awakeningRoll = { next: () => Math.random() }
export const skillPointsPerLevel = 1
export const learnCost = 1
export const masteryToRank: Record<number, number> = { 2: 10, 3: 25 }
const formerRankCosts: Record<number, number> = { 2: 1, 3: 2 }
const slotsByTier: Record<number, number> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 5 }

function newSkill(from: string): KnownSkill {
    return { rank: 1, from, mastery: 0 }
}

export function formatSkillName(name: string) {
    const words = name.replace(/([A-Z])/g, ' $1').trim()
    return words.charAt(0).toUpperCase() + words.slice(1)
}

function classActions(classKey?: string) {
    if (classKey === fusionClass)
        return fusionActions()
    return classKey ? characterClasses[classKey]?.actions ?? [] : []
}

export function skillSlots(character: Character) {
    const tier = character.characterClass ? characterClasses[character.characterClass]?.tier ?? 1 : 1
    return slotsByTier[tier] ?? 5
}

export function initSkills(character: Character, skillPoints = 0) {
    character.skills = {}
    character.equippedSkills = []
    character.skillPoints = skillPoints
    for (const action of classActions(character.characterClass).slice(0, 2)) {
        character.skills[action.name] = newSkill(character.characterClass!)
        character.equippedSkills.push(action.name)
    }
}

export function baseSkill(character: Character, name: string) {
    const known = character.skills[name]
    return classActions(known?.from ?? character.characterClass).find(action => action.name === name)
}

export function skillAction(character: Character, name: string) {
    const known = character.skills[name]
    const action = known && classActions(known.from).find(action => action.name === name)
    return action && awakenedAction(action, effectiveRank(known), !!known.awakened)
}

export function awakenedAction(action: Action, rank: number, awakened: boolean) {
    const ranked = rankedAction(action, rank)
    return awakened && action.awaken ? action.awaken(ranked) : ranked
}

export function effectiveRank(known: KnownSkill) {
    return known.rank + (known.awakened ? 1 : 0)
}

export function rankedAction(action: Action, rank: number): Action {
    if (rank <= 1)
        return action
    if (rank > maxSkillRank) {
        const top = rankedAction(action, maxSkillRank)
        return { ...top, bonusDamage: (top.bonusDamage ?? 0) + rank - maxSkillRank }
    }
    const specific = action.ranks?.[Math.min(rank, maxSkillRank) - 2]
    if (specific)
        return specific
    return {
        ...action,
        bonusDamage: (action.bonusDamage ?? 0) + rank - 1,
        cooldown: rank >= 3 && action.cooldown ? action.cooldown - 1 : action.cooldown,
    }
}

export function weaponAction(character: Character) {
    const weapon = character.equipment?.weapon
    const attack = weapon && canWield(character, weapon) ? getItem(weapon)?.attack : undefined
    const basic = classActions(character.characterClass)[0]
    const known = basic ? character.skills[basic.name] : undefined
    if (!attack || !basic || !known)
        return undefined
    const action = { ...rankedAction(weaponAttackAction(attack, basic), effectiveRank(known)), masteryOf: basic.name }
    const power = weapon ? getItem(weapon)?.power : undefined
    return power === "venom" || power === "sunder" ? withWeaponPower(action, power) : action
}

function withWeaponPower(action: Action, power: ItemPower): Action {
    return {
        ...action,
        action(game, target, user, cell) {
            action.action.call(this, game, target, user, cell)
            if (!target || !user || target.player === user.player || target.healt <= 0)
                return
            if (power === "venom") {
                const stacks = target.hasEffect("poison") ? Math.min(venomMaxStacks, Math.max(1, target.effectAmount("poison")) + 1) : 1
                if (target.addEffect({ kind: "poison", amount: stacks, turns: venomTurns }, true) !== false)
                    user.noteAffected(target)
            } else {
                const stacks = Math.min(sunderMaxStacks, target.effectAmount("resistanceDown") / sunderResistance + 1)
                if (target.addEffect({ kind: "resistanceDown", amount: stacks * sunderResistance, turns: sunderTurns }, true) !== false)
                    user.noteAffected(target)
            }
        },
    }
}

export function weaponReplaces(character: Character) {
    return weaponAction(character)?.masteryOf
}

export function equippedActions(character: Character) {
    const basic = classActions(character.characterClass)[0]?.name
    const weapon = weaponAction(character)
    return character.equippedSkills
        .map(name => name === basic && weapon ? weapon : skillAction(character, name))
        .filter((action): action is Action => !!action)
}

export function learnableSkills(character: Character) {
    return classActions(character.characterClass).filter(action => !character.skills[action.name])
}

export function learnSkill(character: Character, name: string) {
    if (character.skillPoints < learnCost || !learnableSkills(character).some(action => action.name === name))
        return false
    character.skillPoints -= learnCost
    character.skills[name] = newSkill(character.characterClass!)
    if (character.equippedSkills.length < skillSlots(character))
        character.equippedSkills.push(name)
    return true
}

export function masteryNeeded(known: KnownSkill) {
    return known.rank < maxSkillRank ? masteryToRank[known.rank + 1] : undefined
}

export function addMastery(character: Character, name: string, uses: number) {
    const known = character.skills[name]
    if (!known)
        return 0
    let ranksGained = 0
    known.mastery = (known.mastery ?? 0) + uses
    for (let needed = masteryNeeded(known); needed !== undefined && known.mastery >= needed; needed = masteryNeeded(known)) {
        known.mastery -= needed
        known.rank++
        ranksGained++
    }
    if (known.rank >= maxSkillRank)
        known.mastery = 0
    return ranksGained
}

export function migrateMastery(character: Character) {
    for (const known of Object.values(character.skills)) {
        if (known.mastery !== undefined)
            continue
        for (let rank = 2; rank <= known.rank; rank++)
            character.skillPoints += formerRankCosts[rank]
        known.mastery = 0
    }
}

export function toggleEquipped(character: Character, name: string) {
    if (character.equippedSkills.includes(name)) {
        if (character.equippedSkills.length > 1)
            character.equippedSkills = character.equippedSkills.filter(other => other !== name)
    } else if (character.skills[name] && character.equippedSkills.length < skillSlots(character)) {
        character.equippedSkills.push(name)
    }
}

export function pruneSkills(character: Character) {
    for (const [name, known] of Object.entries(character.skills)) {
        if (classActions(known.from).some(action => action.name === name))
            continue
        character.skillPoints += learnCost
        delete character.skills[name]
    }
    character.equippedSkills = character.equippedSkills.filter(name => character.skills[name])
    const basic = classActions(character.characterClass)[0]?.name
    if (!character.equippedSkills.length && basic && character.skills[basic])
        character.equippedSkills.push(basic)
}

export function upgradeSkillsForClass(character: Character, previousClass?: string) {
    const actions = classActions(character.characterClass)
    for (const action of actions)
        if (character.skills[action.name])
            character.skills[action.name].from = character.characterClass!
    const basic = actions[0]
    if (!basic || character.skills[basic.name])
        return
    character.skills[basic.name] = newSkill(character.characterClass!)
    const oldBasic = classActions(previousClass)[0]?.name
    const index = oldBasic ? character.equippedSkills.indexOf(oldBasic) : -1
    if (index >= 0)
        character.equippedSkills[index] = basic.name
    else if (character.equippedSkills.length < skillSlots(character))
        character.equippedSkills.push(basic.name)
}

export function awakeningCandidate(character: Character, uses: Record<string, number>) {
    return Object.entries(uses)
        .filter(([name]) => character.equippedSkills.includes(name) && character.skills[name] && !character.skills[name].awakened)
        .sort((a, b) => b[1] - a[1])[0]?.[0]
}

export function tryAwakening(character: Character, uses: Record<string, number>) {
    const name = awakeningCandidate(character, uses)
    if (!name || awakeningRoll.next() >= awakeningChance)
        return undefined
    character.skills[name].awakened = true
    return name
}

export function readyFusions(character: Character) {
    return fusionRecipes.filter(recipe => {
        const [first, second] = recipe.skills.map(name => character.skills[name])
        return first && second && !character.skills[recipe.result]
            && first.rank >= fusionRank && second.rank >= fusionRank
            && first.from !== second.from && first.from !== fusionClass && second.from !== fusionClass
    })
}

export function fuseSkills(character: Character, recipe: FusionRecipe) {
    if (character.skillPoints < fusionCost || !readyFusions(character).includes(recipe))
        return false
    character.skillPoints -= fusionCost
    for (const name of recipe.skills)
        delete character.skills[name]
    character.skills[recipe.result] = newSkill(fusionClass)
    const slot = character.equippedSkills.findIndex(name => recipe.skills.includes(name))
    character.equippedSkills = character.equippedSkills.flatMap((name, index) => !recipe.skills.includes(name) ? [name] : index === slot ? [recipe.result] : [])
    if (slot < 0 && character.equippedSkills.length < skillSlots(character))
        character.equippedSkills.push(recipe.result)
    return true
}
