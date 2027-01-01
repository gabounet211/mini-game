import type { Character } from "./character"
import type { Piece } from "./piece"
import type { SaveData } from "./save"
import { bondLevelBetween, bondThresholds } from "./bond"
import { classChangeNeeds } from "./characterClass"
import { maxSkillRank } from "./skill"
import { hasTrait, traits } from "./trait"

export interface HeroWish {
    key: string
    progress: number
    done?: boolean
}

type WishSave = Pick<SaveData, "roster" | "bonds">

interface Wish {
    text: string
    trait: string
    memory: string
    goal?: number
    chapter?: string
    reached: (character: Character, save: WishSave) => boolean
    possible?: (character: Character) => boolean
}

function champion(chapter: string) {
    return {
        chapter,
        reached: (character: Character) => character.championsDefeated.includes(chapter),
        possible: (character: Character) => !character.finaleAttempts.includes(chapter),
    }
}

function counted(goal: number) {
    return { goal, reached: (character: Character) => (character.wish?.progress ?? 0) >= goal }
}

export const wishes: Record<string, Wish> = {
    marco: { ...champion("chapter2"), text: "See Marco defeated", trait: "settledScore", memory: "I knew a man who marched off with a general and never wrote home. Now I can tell his mother it is over." },
    elwen: { ...champion("chapter3"), text: "See Elwen laid to rest", trait: "quietHeart", memory: "We buried my grandmother twice. I never told anyone. Tonight, I think she will stay asleep." },
    everyoneHome: { ...counted(5), text: "Fight 5 combats in a row without seeing an ally fall", trait: "keepersVow", memory: "I once counted heads after a storm and came up one short. I have been counting ever since. Today the number was right." },
    spotlight: { ...counted(5), text: "Be the MVP of 5 combats", trait: "centerStage", memory: "My brother was the one they cheered for. I wish he had heard them say my name." },
    companion: {
        text: "Reach a level 2 bond with someone", trait: "neverAlone", memory: "I used to set my bedroll apart, so nobody would have to miss me. Someone moved it next to theirs.",
        reached: (character, save) => save.roster.some(other => other.id !== character.id && bondLevelBetween(save.bonds, character, other) >= bondThresholds.length),
        possible: character => !hasTrait(character, "loner"),
    },
    newLife: {
        text: "Change class", trait: "secondLife", memory: "They told me what I would be before I could walk. They were wrong, and I want them to know it.",
        reached: character => character.classChanges.length > 0,
        possible: character => !!classChangeNeeds(character),
    },
    mastery: {
        text: "Bring a skill to rank 3", trait: "mastersHand", memory: "My teacher said I would understand when my hands stopped asking questions. They went quiet today.",
        reached: character => Object.values(character.skills).some(known => known.rank >= maxSkillRank),
    },
    unscathed: { ...counted(3), text: "Win 3 combats without losing HP", trait: "untouched", memory: "I promised someone I would come home without a scratch. It took me this long to keep it." },
}

export function rollWish(character: Character, save: WishSave, random = Math.random): HeroWish {
    const fresh = { ...character, wish: undefined }
    const keys = Object.keys(wishes).filter(key => key !== character.wish?.key && !wishes[key].reached(fresh, save) && (wishes[key].possible?.(character) ?? true))
    return { key: keys[Math.floor(random() * keys.length)], progress: 0 }
}

export function wishStatus(character: Character) {
    const wish = character.wish && wishes[character.wish.key]
    if (!character.wish || !wish)
        return undefined
    return character.wish.done ? 'fulfilled' : wish.goal && wish.goal > 1 ? character.wish.progress + ' / ' + wish.goal : 'not yet'
}

export function fulfillWish(save: WishSave, character: Character, name: (character: Character) => string) {
    const wish = character.wish && wishes[character.wish.key]
    if (!character.wish || !wish || character.wish.done || !wish.reached(character, save))
        return []
    character.wish.done = true
    character.traits = [...character.traits ?? [], { key: wish.trait, origin: "wish", discovered: true }]
    return [name(character) + ' fulfilled a wish (' + wish.text + ') and gained ' + traits[wish.trait].name + ' (' + traits[wish.trait].text + '). A new memory awaits at the Shrine.']
}

export function applyWishes(save: SaveData, heroes: Piece[], won: boolean, mvp: Piece | undefined, name: (character: Character) => string, random = Math.random) {
    const lines: string[] = []
    const fallen = heroes.some(hero => hero.healt <= 0)
    for (const hero of heroes) {
        const character = save.roster.find(candidate => candidate.id === hero.character.id)
        if (!character?.wish || character.wish.done)
            continue
        switch (character.wish.key) {
            case "everyoneHome":
                character.wish.progress = fallen ? 0 : character.wish.progress + 1
                break
            case "spotlight":
                character.wish.progress += hero === mvp ? 1 : 0
                break
            case "unscathed":
                character.wish.progress += won && !hero.hurt ? 1 : 0
                break
        }
        const chapter = wishes[character.wish.key].chapter
        if (chapter && character.finaleAttempts.includes(chapter) && !character.championsDefeated.includes(chapter)) {
            character.wish = rollWish(character, save, random)
            lines.push(name(character) + ' lets go of a wish that can no longer come true, and finds another: ' + wishes[character.wish.key].text)
        }
    }
    return [...lines, ...save.roster.flatMap(character => fulfillWish(save, character, name))]
}
