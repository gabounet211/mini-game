import type { Game } from "./game"
import type { Piece } from "./piece"
import type { SaveData } from "./save"
import type { Character } from "./character"

export const bondThresholds = [5, 15]
export const bondDamage = 1

export function bondKey(first: string, second: string) {
    return [first, second].sort().join('|')
}

export function bondLevel(combats: number) {
    return bondThresholds.filter(threshold => combats >= threshold).length
}

export function heroBonds(bonds: Record<string, number> | undefined, id: string) {
    const levels: Record<string, number> = {}
    for (const [key, combats] of Object.entries(bonds ?? {})) {
        const [first, second] = key.split('|')
        const other = first === id ? second : second === id ? first : undefined
        if (other && bondLevel(combats))
            levels[other] = bondLevel(combats)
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
            const before = bondLevel(save.bonds[key] ?? 0)
            save.bonds[key] = (save.bonds[key] ?? 0) + 1
            const after = bondLevel(save.bonds[key])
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
    return best * bondDamage
}
