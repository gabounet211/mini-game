import type { Character } from "./character"
import type { Piece } from "./piece"
import type { SaveData } from "./save"
import type { deriveAttributes, Rarity } from "./stats"
import { resourceNames, resources } from "./base"
import { addDoubt, hungerDoubt } from "./doubt"

export type TraitOrigin = "nature" | "deed" | "bond" | "wish" | "scar"

export interface HeroTrait {
    key: string
    origin: TraitOrigin
    discovered: boolean
    level?: string
    teacher?: string
    aside?: boolean
}

interface Trait {
    name: string
    phrase: string
    text: string
    flaw?: boolean
    permanent?: boolean
    nickname?: string
    wish?: boolean
    scar?: boolean
}

export const traits: Record<string, Trait> = {
    hotBlooded: { name: "Hot-Blooded", phrase: "is Hot-Blooded", text: "+1 damage below half HP, resistance -1" },
    loner: { name: "Loner", phrase: "is a Loner", text: "+1 damage with no ally within 2 cells, no bond bonus" },
    herdHeart: { name: "Herd Heart", phrase: "has a Herd Heart", text: "resistance +3 next to an ally, -1 damage with no ally within 2 cells" },
    grudge: { name: "Grudge", phrase: "holds a Grudge", text: "+1 damage against the last enemy who struck this hero" },
    cautious: { name: "Cautious", phrase: "is Cautious", text: "resistance +3 after a turn without attacking, critical chance -5%" },
    stubborn: { name: "Stubborn", phrase: "is Stubborn", text: "ignores willpower loss from enemies, healing received -1" },
    quickFeet: { name: "Quick Feet", phrase: "has Quick Feet", text: "Ms +1, max HP -2", permanent: true },
    steadyHands: { name: "Steady Hands", phrase: "has Steady Hands", text: "critical chance +10% on a turn without moving" },
    coolHead: { name: "Cool Head", phrase: "keeps a Cool Head", text: "a hit never breaks concentration" },
    earlyBird: { name: "Early Bird", phrase: "is an Early Bird", text: "+1 AP on the first turn" },
    scavenger: { name: "Scavenger", phrase: "is a Scavenger", text: "finds 1 random resource after a victory" },
    lateBloomer: { name: "Late Bloomer", phrase: "is a Late Bloomer", text: "25% more XP per level up to level 6, then 3 stat points per level", permanent: true },
    frail: { name: "Frail", phrase: "is Frail", text: "max HP -3", flaw: true, permanent: true },
    heavyFeet: { name: "Heavy Feet", phrase: "has Heavy Feet", text: "Ms -1", flaw: true, permanent: true },
    dullEyes: { name: "Dull Eyes", phrase: "has Dull Eyes", text: "never lands a critical hit", flaw: true },
    bloodShy: { name: "Blood-Shy", phrase: "is Blood-Shy", text: "-1 damage below half HP", flaw: true },
    glutton: { name: "Glutton", phrase: "is a Glutton", text: "eats 1 food after each combat, or gains 1 doubt without food", flaw: true },
    coward: { name: "Coward", phrase: "is a Coward", text: "1 more doubt when an ally falls", flaw: true },
    painTolerance: { name: "Pain Tolerance", phrase: "endures the pain", text: "poison and burn deal 1 less damage", nickname: "the Tough" },
    battleHardened: { name: "Battle-Hardened", phrase: "is Battle-Hardened", text: "poison and burn deal 1 less damage, first attack of the turn +1 damage below 5 HP", nickname: "the Unbroken" },
    goblinBane: { name: "Goblin Bane", phrase: "is a Goblin Bane", text: "+1 damage against goblins", nickname: "the Goblin Hunter" },
    banditBane: { name: "Bandit Bane", phrase: "is a Bandit Bane", text: "+1 damage against bandits", nickname: "the Bandit Hunter" },
    undeadBane: { name: "Undead Bane", phrase: "is an Undead Bane", text: "+1 damage against the undead", nickname: "the Gravekeeper" },
    lastOneStanding: { name: "Last One Standing", phrase: "stands alone", text: "+1 AP on each turn started as the last hero standing", nickname: "the Last" },
    shieldOfTheWeak: { name: "Shield of the Weak", phrase: "shields the weak", text: "resistance +3 next to a villager or an ally below half HP", nickname: "the Shield" },
    chiefSlayer: { name: "Chief Slayer", phrase: "is a Chief Slayer", text: "+1 damage against champions and mini-bosses", nickname: "the Chief Slayer" },
    mender: { name: "Mender", phrase: "is a Mender", text: "heals also remove 1 turn of a harmful effect", nickname: "the Mender" },
    survivorsGuilt: { name: "Survivor's Guilt", phrase: "carries Survivor's Guilt", text: "+1 damage, willpower -1", nickname: "the Mourner" },
    settledScore: { name: "Settled Score", phrase: "has settled a score", text: "+1 AP on the first turn against a champion or a mini-boss", wish: true },
    quietHeart: { name: "Quiet Heart", phrase: "has a Quiet Heart", text: "1 less doubt when an ally falls", wish: true },
    keepersVow: { name: "Keeper's Vow", phrase: "keeps a vow", text: "allies side by side have resistance +3", wish: true },
    centerStage: { name: "Center Stage", phrase: "takes Center Stage", text: "1 less doubt for the whole team after a victory", wish: true },
    neverAlone: { name: "Never Alone", phrase: "is Never Alone", text: "+10% chance to react for a bonded hero", wish: true },
    secondLife: { name: "Second Life", phrase: "lives a Second Life", text: "max HP +2", wish: true },
    mastersHand: { name: "Master's Hand", phrase: "has a Master's Hand", text: "+1 mastery per combat on each skill used", wish: true },
    untouched: { name: "Untouched", phrase: "remains Untouched", text: "resistance +3 until the first HP lost in a combat", wish: true },
    badKnee: { name: "Bad Knee", phrase: "has a Bad Knee", text: "Ms -1, but can no longer be pushed or pulled", scar: true },
    lostEye: { name: "Lost Eye", phrase: "has a Lost Eye", text: "critical chance -10%, but willpower +1", scar: true },
    oldWound: { name: "Old Wound", phrase: "has an Old Wound", text: "max HP -2, but resistance +3 at 2 HP or less", scar: true },
}

export const oppositeTraits = [["quickFeet", "heavyFeet"], ["hotBlooded", "bloodShy"], ["loner", "herdHeart"], ["steadyHands", "dullEyes"]]
export const flawChance = 0.25
export const secondTraitChance = 0.5
export const combatsToDiscover = 5
export const traitResistanceBonus = 3
export const steadyCrit = 0.1
export const cautiousCrit = -0.05
export const lateBloomerLevel = 6
export const lateBloomerExperience = 1.25
export const lateBloomerPoints = 3
export const hardenedHealt = 5
export const woundedHealt = 2
export const lostEyeCrit = -0.1
export const maxPassiveDamage = 3

export const traitEvent = { notify: (_piece: Piece, _key: string) => {} }

export function areOpposite(first: string, second: string) {
    return oppositeTraits.some(pair => pair.includes(first) && pair.includes(second))
}

export function rollTraits(rarity: Rarity, random = Math.random): HeroTrait[] {
    const pick = (flaw: boolean, other?: string) => {
        const choices = Object.keys(traits).filter(key => !traits[key].nickname && !traits[key].wish && !traits[key].scar && !!traits[key].flaw === flaw && key !== other && !(other && areOpposite(key, other)))
        return choices[Math.floor(random() * choices.length)]
    }
    const keys = [pick(random() < flawChance)]
    if (rarity !== "common" && random() < secondTraitChance)
        keys.push(pick(false, keys[0]))
    return keys.map(key => ({ key, origin: "nature", discovered: false }))
}

export function hasTrait(character: Character | undefined, key: string) {
    return !!character?.traits?.some(trait => trait.key === key && !trait.aside)
}

export function isLateBloomer(character: Character) {
    return !!character.traits?.some(trait => trait.key === "lateBloomer" && trait.discovered)
}

export function traitRows(character: Character, revealed?: Set<string>) {
    return (character.traits ?? []).map(trait => (trait.discovered || revealed?.has(trait.key)
        ? [traits[trait.key].name, traits[trait.key].text + ' · ' + (trait.origin === "deed" ? 'earned in ' + trait.level : trait.origin === "bond" ? 'learned from ' + trait.teacher : trait.origin === "wish" ? 'a wish fulfilled' : trait.origin === "scar" ? 'a scar from ' + trait.level : 'nature') + (trait.aside ? ' · set aside' : '')]
        : ['Unknown trait', 'reveals itself in combat']) as [string, string])
}

export function traitAttributes(attributes: ReturnType<typeof deriveAttributes>, character: Character, discoveredOnly = false) {
    const active = (key: string) => !!character.traits?.some(trait => trait.key === key && !trait.aside && (trait.discovered || !discoveredOnly))
    return {
        ...attributes,
        maxHealt: Math.max(1, attributes.maxHealt - (active("frail") ? 3 : 0) - (active("quickFeet") ? 2 : 0) - (active("oldWound") ? 2 : 0) + (active("secondLife") ? 2 : 0)),
        moveRange: Math.max(1, attributes.moveRange + (active("quickFeet") ? 1 : 0) - (active("heavyFeet") ? 1 : 0) - (active("badKnee") ? 1 : 0)),
    }
}

export function toleratedDamage(character: Character, amount: number) {
    return hasTrait(character, "painTolerance") || hasTrait(character, "battleHardened") ? amount - 1 : amount
}

export function revealTrait(piece: Piece, key: string) {
    const trait = piece.character.traits?.find(trait => trait.key === key)
    if (!piece.player || !trait || trait.discovered || piece.revealedTraits.has(key))
        return
    piece.revealedTraits.add(key)
    traitEvent.notify(piece, key)
}

function allyNear(piece: Piece, isNear: (dx: number, dy: number) => boolean, matches: (ally: Piece) => boolean = () => true) {
    const from = piece.grid?.getPosition(piece)
    if (!piece.grid || !from)
        return undefined
    return piece.grid.getPieces(piece.player).some(ally => {
        const position = ally !== piece && ally.healt > 0 && matches(ally) ? piece.grid?.getPosition(ally) : undefined
        return !!position && isNear(Math.abs(position.x - from.x), Math.abs(position.y - from.y))
    })
}

function isAlone(piece: Piece) {
    return allyNear(piece, (dx, dy) => dx + dy <= 2) === false
}

function hasNeighbour(piece: Piece, matches: (ally: Piece) => boolean = () => true) {
    return allyNear(piece, (dx, dy) => Math.max(dx, dy) <= 1, matches) === true
}

function sumTraits(piece: Piece, changes: [key: string, amount: number, applies: () => boolean][]) {
    let total = 0
    for (const [key, amount, applies] of changes) {
        if (!hasTrait(piece.character, key) || !applies())
            continue
        total += amount
        revealTrait(piece, key)
    }
    return total
}

export function traitDamage(user: Piece, target?: Piece) {
    const wounded = () => user.healt < user.maxHealt / 2
    return sumTraits(user, [
        ["hotBlooded", 1, wounded],
        ["bloodShy", -1, wounded],
        ["loner", 1, () => isAlone(user)],
        ["herdHeart", -1, () => isAlone(user)],
        ["grudge", 1, () => !!target && user.lastEnemy === target],
        ["battleHardened", 1, () => user.healt < hardenedHealt && !user.struck],
        ["goblinBane", 1, () => target?.config.race === "goblin"],
        ["banditBane", 1, () => target?.config.race === "bandit"],
        ["undeadBane", 1, () => target?.config.race === "undead"],
        ["chiefSlayer", 1, () => !!target?.config.champion || !!target?.config.miniBoss],
        ["survivorsGuilt", 1, () => true],
    ])
}

export function traitResistance(piece: Piece) {
    return sumTraits(piece, [
        ["herdHeart", traitResistanceBonus, () => hasNeighbour(piece)],
        ["cautious", traitResistanceBonus, () => piece.rested && !piece.attacked],
        ["shieldOfTheWeak", traitResistanceBonus, () => hasNeighbour(piece, ally => !!ally.config.npc || ally.healt < ally.maxHealt / 2)],
        ["oldWound", traitResistanceBonus, () => piece.healt <= woundedHealt],
        ["untouched", traitResistanceBonus, () => !piece.hurt],
    ]) + (hasNeighbour(piece, ally => hasTrait(ally.character, "keepersVow")) ? traitResistanceBonus : 0) - (hasTrait(piece.character, "hotBlooded") ? 1 : 0)
}

export function rollCritical(user: Piece, chance: number, roll: number) {
    if (hasTrait(user.character, "dullEyes")) {
        if (roll < chance)
            revealTrait(user, "dullEyes")
        return false
    }
    if (chance >= 1)
        return true
    if (hasTrait(user.character, "cautious"))
        chance += cautiousCrit
    if (hasTrait(user.character, "lostEye"))
        chance += lostEyeCrit
    if (hasTrait(user.character, "steadyHands") && !user.moved) {
        if (roll >= chance && roll < chance + steadyCrit)
            revealTrait(user, "steadyHands")
        chance += steadyCrit
    }
    return roll < chance
}

export function knownCritChance(chance: number, character?: Character) {
    const known = (key: string) => !!character?.traits?.some(trait => trait.key === key && trait.discovered && !trait.aside)
    if (known("dullEyes"))
        return 0
    return chance >= 1 ? 1 : Math.max(0, chance + (known("cautious") ? cautiousCrit : 0) + (known("lostEye") ? lostEyeCrit : 0))
}

export function applyTraits(save: SaveData, heroes: Piece[], won: boolean, name: (character: Character) => string, random = Math.random) {
    const lines: string[] = []
    for (const hero of heroes) {
        const character = save.roster.find(candidate => candidate.id === hero.character.id)
        if (!character?.traits)
            continue
        character.combats = (character.combats ?? 0) + 1
        const revealed = new Set(hero.revealedTraits)
        if (hasTrait(character, "scavenger") && won) {
            const resource = resources[Math.floor(random() * resources.length)]
            save.resources[resource]++
            revealed.add("scavenger")
            lines.push(name(character) + ' scavenged 1 ' + resourceNames[resource])
        }
        if (hasTrait(character, "glutton")) {
            const fed = save.resources.food > 0
            if (fed)
                save.resources.food--
            else
                addDoubt(character, hungerDoubt)
            revealed.add("glutton")
            lines.push(name(character) + (fed ? ' ate 1 ' + resourceNames.food : ' found nothing to eat: +1 doubt'))
        }
        for (const trait of character.traits) {
            if (trait.discovered || !(revealed.has(trait.key) || traits[trait.key].permanent || character.combats >= combatsToDiscover))
                continue
            trait.discovered = true
            lines.push('Trait discovered: ' + name(character) + ' ' + traits[trait.key].phrase + ' (' + traits[trait.key].text + ')')
        }
    }
    return lines
}
