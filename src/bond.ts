import type { Game } from "./game"
import type { Piece } from "./piece"
import type { SaveData } from "./save"
import type { Character } from "./character"
import { hasTrait, revealTrait } from "./trait"

export const bondThresholds = [5, 15]
export const bondDamage = 1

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

export function applyBonds(save: SaveData, heroes: Piece[], name: (character: Character) => string) {
    const lines: string[] = []
    const fighters = heroes.map(hero => save.roster.find(character => character.id === hero.character.id)).filter(character => !!character)
    save.bonds = save.bonds ?? {}
    for (let i = 0; i < fighters.length; i++)
        for (let j = i + 1; j < fighters.length; j++) {
            const key = bondKey(fighters[i].id, fighters[j].id)
            const before = bondLevelBetween(save.bonds, fighters[i], fighters[j])
            save.bonds[key] = (save.bonds[key] ?? 0) + 1
            const after = bondLevelBetween(save.bonds, fighters[i], fighters[j])
            if (after > before)
                lines.push(name(fighters[i]) + ' and ' + name(fighters[j]) + ' are now bonded (level ' + after + '): +' + after * bondDamage + ' damage when side by side')
        }
    return lines
}

export function bondBonus(game: Game, user: Piece) {
    const grid = game?.gameLogic?.grid
    const from = grid?.getPosition(user)
    if (!grid || !from)
        return 0
    let best = 0
    for (const ally of grid.getPieces(user.player)) {
        const position = ally !== user && ally.healt > 0 ? grid.getPosition(ally) : undefined
        if (position && Math.max(Math.abs(position.x - from.x), Math.abs(position.y - from.y)) <= 1)
            best = Math.max(best, user.bonds[ally.character.id] ?? 0)
    }
    if (best && hasTrait(user.character, "loner")) {
        revealTrait(user, "loner")
        return 0
    }
    return best * bondDamage
}
