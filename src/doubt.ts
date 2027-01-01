import type { Character } from "./character"
import type { Piece } from "./piece"
import type { SaveData } from "./save"
import { bondLevelBetween } from "./bond"
import { hasTrait, revealTrait } from "./trait"
import { bannerDoubt } from "./engraving"

export const maxDoubt = 10
export const doubtAfterShaken = 6
export const heavyDoubt = 7
export const allyFallDoubt = 2
export const bondedFallDoubt = 4
export const cowardDoubt = 1
export const hungerDoubt = 1
export const defeatDoubt = 2
export const closeCallDoubt = 1
export const closeCallHealt = 2
export const victoryRelief = 1
export const mvpRelief = 2
export const musicRelief = 1
export const quietRelief = 1
export const stageRelief = 1
export const restRelief = 2
export const sacrificeDoubt = 3
export const resolveBaseChance = 0.1
export const resolvePerWillpower = 0.05
export const resolveMaxChance = 0.75
export const resolveRoll = { next: () => Math.random() }

const musicians = ["bard", "skald"]

export function clampDoubt(value: number) {
    return Math.max(0, Math.min(maxDoubt, value))
}

export function addDoubt(character: Character, amount: number) {
    character.doubt = clampDoubt((character.doubt ?? 0) + amount)
}

export function witnessFall(fallen: Piece, allies: Piece[]) {
    if (!fallen.player || fallen.config.npc)
        return
    for (const ally of allies) {
        if (ally === fallen || ally.healt <= 0 || ally.config.npc)
            continue
        const coward = hasTrait(ally.character, "coward")
        ally.doubt = clampDoubt(ally.doubt + (ally.bonds[fallen.character.id] ? bondedFallDoubt : allyFallDoubt) + (coward ? cowardDoubt : 0) + (ally.character.engraving === "banner" ? bannerDoubt : 0) - (hasTrait(ally.character, "quietHeart") ? quietRelief : 0))
        if (coward)
            revealTrait(ally, "coward")
    }
}

export function resolveChance(willpower: number) {
    return Math.min(resolveMaxChance, resolveBaseChance + willpower * resolvePerWillpower)
}

export function testDoubt(piece: Piece): "resolve" | "shaken" | undefined {
    if (piece.doubt < maxDoubt || piece.doubtTested || piece.healt <= 0 || !piece.player || piece.config.npc)
        return undefined
    piece.doubtTested = true
    if (resolveRoll.next() >= resolveChance(piece.stats.willpower)) {
        piece.shaken = true
        return "shaken"
    }
    const stunned = piece.hasEffect("stun")
    piece.cureEffects()
    piece.healt = Math.min(piece.maxHealt, piece.healt + Math.ceil(piece.maxHealt / 2))
    piece.actionPoints = Math.max(piece.actionPoints, piece.maxActionPoints + piece.bonusActionPoints)
    if (stunned)
        piece.standAlone()
    piece.movePoints = piece.moveRange
    piece.doubt = 0
    piece.foundResolve = true
    return "resolve"
}

export function applyDoubt(save: SaveData, heroes: Piece[], won: boolean, mvp: Piece | undefined, name: (character: Character) => string) {
    const lines: string[] = []
    const music = heroes.some(hero => musicians.includes(hero.character.characterClass ?? ""))
    const stage = save.roster.some(character => hasTrait(character, "centerStage") && heroes.some(hero => hero.character.id === character.id))
    for (const character of save.roster) {
        const hero = heroes.find(hero => hero.character.id === character.id)
        if (!hero) {
            addDoubt(character, -restRelief)
            continue
        }
        character.doubt = clampDoubt(hero.doubt)
        addDoubt(character, (won ? -victoryRelief - (music ? musicRelief : 0) - (stage ? stageRelief : 0) : defeatDoubt)
            + (hero.healt > 0 && hero.healt <= closeCallHealt ? closeCallDoubt : 0)
            - (hero === mvp ? mvpRelief : 0))
        if (character.doubt >= heavyDoubt)
            lines.push(name(character) + ' is full of doubt (' + character.doubt + ' / ' + maxDoubt + '). Rest, a victory or a Bard would help.')
    }
    return lines
}

export function mourners(save: SaveData, sacrificed: Character) {
    return save.roster.filter(character => character !== sacrificed && bondLevelBetween(save.bonds, sacrificed, character) > 0)
}
