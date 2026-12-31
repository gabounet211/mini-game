import type { Game } from "./game"
import type { Piece } from "./piece"
import type { SaveData } from "./save"
import type { Character } from "./character"
import type { Grid } from "./grid"
import { hasTrait, revealTrait } from "./trait"
import { oppositePersonalities } from "./bark"

export const bondThresholds = [5, 15]
export const bondDamage = 1
export const rivalCrit = 0.1
export const mentorMastery = 1
export const mentorLevelGap = 3
export const oppositeRivalChance = 0.75
export const mentorChance = 0.75
export const rivalChance = 0.15

export type BondType = "friend" | "rival" | "mentor"

export function bondKey(first: string, second: string) {
    return [first, second].sort().join('|')
}

export function bondLevel(combats: number) {
    return bondThresholds.filter(threshold => combats >= threshold).length
}

export function sameNation(first: Character, second: Character) {
    return !!first.nation && first.nation === second.nation
}

export function bondLevelBetween(bonds: Record<string, number> | undefined, first: Character, second: Character) {
    return Math.max(bondLevel(bonds?.[bondKey(first.id, second.id)] ?? 0), sameNation(first, second) ? 1 : 0)
}

export function heroBonds(bonds: Record<string, number> | undefined, character: Character, others: Character[]) {
    const levels: Record<string, number> = {}
    for (const other of others) {
        const level = other.id === character.id ? 0 : bondLevelBetween(bonds, character, other)
        if (level)
            levels[other.id] = level
    }
    return levels
}

export function rollBondType(first: Character, second: Character, random = Math.random): BondType {
    const opposite = oppositePersonalities.some(pair => first.personality !== second.personality && pair.includes(first.personality!) && pair.includes(second.personality!))
    if (opposite && random() < oppositeRivalChance)
        return "rival"
    if (Math.abs(first.level - second.level) >= mentorLevelGap && random() < mentorChance)
        return "mentor"
    return random() < rivalChance ? "rival" : "friend"
}

export function bondTypeBetween(types: Record<string, BondType> | undefined, first: Character, second: Character): BondType {
    return types?.[bondKey(first.id, second.id)] ?? "friend"
}

export function heroBondTypes(types: Record<string, BondType> | undefined, character: Character, others: Character[]) {
    return Object.fromEntries(others.filter(other => other.id !== character.id).map(other => [other.id, bondTypeBetween(types, character, other)]))
}

export function bondText(type: BondType, level: number) {
    switch (type) {
        case "friend": return 'Friends · +' + level * bondDamage + ' damage side by side'
        case "rival": return 'Rivals · +' + Math.round(level * rivalCrit * 100) + '% critical chance side by side'
        case "mentor": return 'Mentor and student · +' + level * mentorMastery + ' mastery on each skill the lower level uses'
    }
}

export function applyBonds(save: SaveData, heroes: Piece[], name: (character: Character) => string, random = Math.random) {
    const lines: string[] = []
    const fighters = heroes.map(hero => save.roster.find(character => character.id === hero.character.id)).filter(character => !!character)
    save.bonds = save.bonds ?? {}
    save.bondTypes = save.bondTypes ?? {}
    for (let i = 0; i < fighters.length; i++)
        for (let j = i + 1; j < fighters.length; j++) {
            const key = bondKey(fighters[i].id, fighters[j].id)
            const before = bondLevelBetween(save.bonds, fighters[i], fighters[j])
            save.bonds[key] = (save.bonds[key] ?? 0) + 1
            const after = bondLevelBetween(save.bonds, fighters[i], fighters[j])
            const formed = !save.bondTypes[key] && save.bonds[key] >= bondThresholds[0]
            if (formed)
                save.bondTypes[key] = rollBondType(fighters[i], fighters[j], random)
            if (formed || after > before)
                lines.push(name(fighters[i]) + ' and ' + name(fighters[j]) + ' are now bonded (level ' + after + '): ' + bondText(bondTypeBetween(save.bondTypes, fighters[i], fighters[j]), after))
        }
    return lines
}

export function neighbours(grid: Grid | undefined, user: Piece, type: BondType) {
    const from = grid?.getPosition(user)
    if (!grid || !from)
        return []
    return grid.getPieces(user.player)
        .map(piece => ({ piece, level: user.bonds[piece.character.id] ?? 0 }))
        .filter(({ piece, level }) => {
            const position = level && piece !== user && piece.healt > 0 && (user.bondTypes[piece.character.id] ?? "friend") === type ? grid.getPosition(piece) : undefined
            return !!position && Math.max(Math.abs(position.x - from.x), Math.abs(position.y - from.y)) <= 1
        })
        .sort((a, b) => b.level - a.level)
}

function bestLevel(grid: Grid | undefined, user: Piece, type: BondType) {
    const best = neighbours(grid, user, type)[0]?.level ?? 0
    if (!best || !hasTrait(user.character, "loner"))
        return best
    revealTrait(user, "loner")
    return 0
}

export function bondBonus(game: Game, user: Piece) {
    return bestLevel(game?.gameLogic?.grid, user, "friend") * bondDamage
}

export function rivalBonus(user: Piece) {
    return bestLevel(user.grid, user, "rival") * rivalCrit
}
