import type { Character } from "./character"
import type { Piece } from "./piece"
import type { SaveData } from "./save"
import { bondKey, bondLevelBetween, bondThresholds } from "./bond"
import { characterClasses } from "./characterClass"
import { awakeningHealt } from "./skill"
import { areOpposite, HeroTrait, traits } from "./trait"

export type Deed = "woundedCombats" | "closeCalls" | "goblinKills" | "banditKills" | "undeadKills" | "protections" | "healing"

export const deedGoals: Record<Deed, number> = {
    woundedCombats: 3,
    closeCalls: 3,
    goblinKills: 15,
    banditKills: 15,
    undeadKills: 15,
    protections: 3,
    healing: 60,
}

const deedTraits: [deed: Deed, key: string][] = [
    ["woundedCombats", "painTolerance"],
    ["goblinKills", "goblinBane"],
    ["banditKills", "banditBane"],
    ["undeadKills", "undeadBane"],
    ["protections", "shieldOfTheWeak"],
    ["healing", "mender"],
]

export const maxTraitSlots = 3

export interface Battle {
    level: string
    won: boolean
    protects: boolean
}

export function traitSlots(character: Character) {
    return Math.min(maxTraitSlots, characterClasses[character.characterClass ?? ""]?.tier ?? 1)
}

export function takesSlot(trait: HeroTrait) {
    return trait.origin === "deed" || trait.origin === "bond"
}

export function activeDeeds(character: Character) {
    return (character.traits ?? []).filter(trait => takesSlot(trait) && !trait.aside)
}

export function toggleDeed(character: Character, key: string) {
    const trait = character.traits?.find(trait => trait.key === key && takesSlot(trait))
    if (!trait || (trait.aside && activeDeeds(character).length >= traitSlots(character)))
        return false
    trait.aside = !trait.aside
    return true
}

export function levelNumber(title: string) {
    return title.match(/^Chapter (\d+) - (\d+)/)?.slice(1).join('-') ?? title
}

function countDeeds(character: Character, hero: Piece, battle: Battle) {
    const deeds = character.deeds ??= {}
    const add = (deed: Deed, amount: number) => {
        if (amount)
            deeds[deed] = (deeds[deed] ?? 0) + amount
    }
    const standing = hero.healt > 0
    add("woundedCombats", standing && hero.healt < hero.maxHealt / 2 ? 1 : 0)
    add("closeCalls", standing && hero.lowestHealt <= awakeningHealt ? 1 : 0)
    add("goblinKills", hero.raceKills.goblin ?? 0)
    add("banditKills", hero.raceKills.bandit ?? 0)
    add("undeadKills", hero.raceKills.undead ?? 0)
    add("protections", standing && battle.won && battle.protects ? 1 : 0)
    add("healing", hero.healingDone)
    return deeds
}

export function applyDeeds(save: SaveData, heroes: Piece[], battle: Battle, name: (character: Character) => string) {
    const lines: string[] = []
    const level = levelNumber(battle.level)
    const standing = heroes.filter(hero => hero.healt > 0)
    const lost = heroes.filter(hero => !save.roster.some(character => character.id === hero.character.id)).map(hero => hero.character)
    for (const hero of heroes) {
        const character = save.roster.find(candidate => candidate.id === hero.character.id)
        if (!character)
            continue
        const known = character.traits ??= []
        const has = (key: string) => known.some(trait => trait.key === key)
        const announce = (key: string) => {
            character.nickname = traits[key].nickname
            lines.push(name(character) + ' earned ' + traits[key].name + ' in ' + level + ' (' + traits[key].text + ') and is now called ' + name(character) + ' ' + character.nickname)
        }
        const earn = (key: string) => {
            if (has(key))
                return
            const aside = activeDeeds(character).length >= traitSlots(character)
            known.push({ key, origin: "deed", discovered: true, level, ...(aside ? { aside } : {}) })
            announce(key)
            if (aside)
                lines.push('No free trait slot: ' + traits[key].name + ' is set aside. Choose active traits in the hero details.')
        }
        const deeds = countDeeds(character, hero, battle)
        for (const [deed, key] of deedTraits)
            if ((deeds[deed] ?? 0) >= deedGoals[deed] && !(key === "painTolerance" && has("battleHardened")))
                earn(key)
        const pain = known.find(trait => trait.key === "painTolerance")
        if (pain && (deeds.closeCalls ?? 0) >= deedGoals.closeCalls) {
            pain.key = "battleHardened"
            pain.level = level
            announce("battleHardened")
        }
        if (hero.championKill)
            earn("chiefSlayer")
        if (battle.won && heroes.length > 1 && standing.length === 1 && standing[0] === hero)
            earn("lastOneStanding")
        if (lost.some(fallen => bondLevelBetween(save.bonds, fallen, character)))
            earn("survivorsGuilt")
    }
    return lines
}

const unteachable = ["lateBloomer", "loner"]

export function teachableTraits(teacher: Character, student: Character) {
    const known = (student.traits ?? []).map(trait => trait.key)
    return (teacher.traits ?? [])
        .filter(trait => trait.origin === "nature" && trait.discovered && !traits[trait.key].flaw && !unteachable.includes(trait.key))
        .map(trait => trait.key)
        .filter(key => !known.includes(key) && !known.some(other => areOpposite(key, other)))
}

export function applyLessons(save: SaveData, heroes: Piece[], name: (character: Character) => string, random = Math.random) {
    const lines: string[] = []
    const fighters = heroes.map(hero => save.roster.find(character => character.id === hero.character.id)).filter(character => !!character)
    for (const student of fighters) {
        if (student.traits?.some(trait => trait.origin === "bond"))
            continue
        const lessons = fighters
            .filter(teacher => teacher !== student && (save.bonds?.[bondKey(teacher.id, student.id)] ?? 0) >= bondThresholds[1])
            .flatMap(teacher => teachableTraits(teacher, student).map(key => ({ key, teacher: name(teacher) })))
        if (!lessons.length)
            continue
        const { key, teacher } = lessons[Math.floor(random() * lessons.length)]
        const aside = activeDeeds(student).length >= traitSlots(student)
        student.traits = [...student.traits ?? [], { key, origin: "bond", discovered: true, teacher, ...(aside ? { aside } : {}) }]
        lines.push(name(student) + ' learned ' + traits[key].name + ' from ' + teacher + ' (' + traits[key].text + ')' + (aside ? '. No free trait slot: it is set aside.' : ''))
    }
    return lines
}
