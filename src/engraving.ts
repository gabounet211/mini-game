import type { Character } from "./character"
import type { Grid } from "./grid"
import type { Piece } from "./piece"
import type { SaveData } from "./save"

export type EngravingKey = "ember" | "banner" | "shard"

export const engravingLevel = 12
export const emberTurns = 1
export const emberWeakness = 1
export const bannerDamage = 1
export const bannerDoubt = 1
export const shardWillpower = 3
const chapterLength = 10

export const engravings: Record<EngravingKey, { name: string, champion: string, chapter: string, text: string, price: string }> = {
    ember: { name: "Ember of the Chief", champion: "the goblin chief", chapter: "chapter1", text: "the first hit of each turn sets its target on fire for 1 turn", price: "takes 1 more damage from burning" },
    banner: { name: "Marco's Banner", champion: "Marco", chapter: "chapter2", text: "allies side by side deal +1 damage", price: "+1 more doubt when an ally falls" },
    shard: { name: "Shard of Elwen", champion: "Elwen", chapter: "chapter3", text: "survives one deadly blow per combat with 1 HP", price: "then willpower -3 until the end of the combat" },
}

export const engravingKeys = Object.keys(engravings) as EngravingKey[]
export const engravingEvent = { notify: (_text: string) => {} }

export function foundFragments(roster: Character[], unlockedLevels: number) {
    const fragments: Partial<Record<EngravingKey, number>> = {}
    engravingKeys.forEach((key, index) => {
        if (unlockedLevels > (index + 1) * chapterLength || roster.some(character => character.championsDefeated.includes(engravings[key].chapter)))
            fragments[key] = 1
    })
    return fragments
}

export function applyFragments(save: SaveData, level: { chapter: string, finale?: boolean }) {
    const key = level.finale ? engravingKeys.find(key => engravings[key].chapter === level.chapter) : undefined
    if (!key)
        return []
    save.fragments = { ...save.fragments, [key]: (save.fragments?.[key] ?? 0) + 1 }
    return ['Champion fragment found: ' + engravings[key].name + '. A level ' + engravingLevel + ' hero can engrave it at the Shrine.']
}

export function canEngrave(save: SaveData, character: Character, key: EngravingKey) {
    return character.level >= engravingLevel && character.engraving !== key && !!save.fragments?.[key]
}

export function engrave(save: SaveData, character: Character, key: EngravingKey) {
    if (!canEngrave(save, character, key))
        return false
    save.fragments![key]!--
    character.engraving = key
    return true
}

export function engravingText(character: Character) {
    if (character.engraving)
        return engravings[character.engraving].text + '; ' + engravings[character.engraving].price
    return character.level < engravingLevel ? 'opens at level ' + engravingLevel : 'engrave a champion fragment at the Shrine'
}

export function bannerBonus(grid: Grid | undefined, user: Piece) {
    const from = grid?.getPosition(user)
    if (!grid || !from)
        return 0
    const near = grid.getPieces(user.player).some(ally => {
        const position = ally !== user && ally.healt > 0 && ally.character.engraving === "banner" ? grid.getPosition(ally) : undefined
        return !!position && Math.max(Math.abs(position.x - from.x), Math.abs(position.y - from.y)) <= 1
    })
    return near ? bannerDamage : 0
}

export function kindle(user: Piece, target: Piece) {
    if (user.character.engraving !== "ember" || user.emberSpent || target.player === user.player)
        return
    user.emberSpent = true
    if (target.healt > 0 && !target.hasEffect("burn"))
        target.addEffect({ kind: "burn", amount: 0, turns: emberTurns }, true)
}

export function burnWeakness(character: Character) {
    return character.engraving === "ember" ? emberWeakness : 0
}

export function defyDeath(piece: Piece) {
    if (piece.character.engraving !== "shard" || piece.shardSpent)
        return false
    piece.shardSpent = true
    piece.baseStats.willpower = Math.max(0, piece.baseStats.willpower - shardWillpower)
    piece.refreshStats()
    engravingEvent.notify('The Shard of Elwen keeps ' + piece.name + ' standing! Willpower -' + shardWillpower)
    return true
}
