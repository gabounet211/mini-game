import type { Character } from "./character"
import type { Piece } from "./piece"
import type { SaveData } from "./save"
import { oppositePersonalities } from "./bark"
import { Resource, resourceNames } from "./base"
import { addCombats, bondKey, bondTypeBetween } from "./bond"
import { addDoubt } from "./doubt"
import { addMastery, formatSkillName, maxSkillRank } from "./skill"
import { fulfillWish } from "./wish"

export const sceneChance = 0.4
export const troubledDoubt = 5

export interface PendingScene {
    key: string
    heroes: [string, string]
}

interface SceneEffect {
    doubt?: [number, number]
    eitherWay?: boolean
    bond?: number
    mastery?: [number, number]
    cost?: Partial<Record<Resource, number>>
}

interface SceneChoice {
    label: string
    outcome: string
    effect: SceneEffect
}

interface SceneContext {
    save: SaveData
    won: boolean
    lost: boolean
}

interface VillageScene {
    lines: string[]
    choices: SceneChoice[]
    fits: (first: Character, second: Character, context: SceneContext) => boolean
}

function bonded(type: string) {
    return (first: Character, second: Character, { save }: SceneContext) => !!save.bondTypes?.[bondKey(first.id, second.id)] && bondTypeBetween(save.bondTypes, first, second) === type
}

function areOpposed(first: Character, second: Character) {
    return first.personality !== second.personality && oppositePersonalities.some(pair => pair.includes(first.personality!) && pair.includes(second.personality!))
}

export const villageScenes: Record<string, VillageScene> = {
    duel: {
        fits: bonded("rival"),
        lines: [
            "{a} and {b} face each other in the yard, weapons in hand.",
            "{a}: \"That last kill was mine, and you know it.\"",
            "{b}: \"Then come and take it back.\"",
        ],
        choices: [
            { label: "Let them duel", outcome: "They go at it until dusk. {winner} wins by a hair, and {loser} asks for a rematch before the dust settles.", effect: { doubt: [-2, 1], eitherWay: true, bond: 2 } },
            { label: "Pull them apart", outcome: "They leave by opposite gates, still muttering. At least nobody is bleeding.", effect: { doubt: [-1, -1] } },
            { label: "Sit them at the same table", outcome: "The first bowl is eaten in silence. By the third, they are arguing about technique.", effect: { doubt: [-1, -1], bond: 1, cost: { food: 2 } } },
        ],
    },
    fireside: {
        fits: bonded("friend"),
        lines: [
            "The fire is almost out. {a} and {b} are the last two sitting by it.",
            "{a}: \"When this is over, where will you go?\"",
            "{b}: \"Ask me when it's over.\"",
        ],
        choices: [
            { label: "Leave them to talk", outcome: "They are still there at dawn, and neither looks tired.", effect: { doubt: [-1, -1], bond: 1 } },
            { label: "Bring more wood", outcome: "The fire climbs again. {b} finally answers the question.", effect: { doubt: [-2, -2], bond: 1, cost: { wood: 2 } } },
        ],
    },
    lesson: {
        fits: (first, second, context) => bonded("mentor")(first, second, context) && first.level > second.level,
        lines: [
            "{b} repeats the same move for the hundredth time. {a} watches, arms crossed.",
            "{a}: \"Again. Slower.\"",
            "{b}: \"Slower? They won't be slow!\"",
        ],
        choices: [
            { label: "Let the lesson go on", outcome: "On the last try, {a} nods. It is the only praise {b} will get, and it is enough.", effect: { mastery: [0, 3], doubt: [0, 1] } },
            { label: "Tell them to rest", outcome: "{a} tells an old story instead. {b} learns something all the same.", effect: { mastery: [0, 1], doubt: [-1, -1] } },
        ],
    },
    quarrel: {
        fits: (first, second, { save }) => areOpposed(first, second) && !save.bondTypes?.[bondKey(first.id, second.id)],
        lines: [
            "Voices rise behind the storehouse.",
            "{a}: \"You nearly got us killed out there.\"",
            "{b}: \"I am the reason we're still breathing.\"",
        ],
        choices: [
            { label: "Side with {a}", outcome: "{a} walks off taller. {b} says nothing, which is worse.", effect: { doubt: [-2, 1] } },
            { label: "Side with {b}", outcome: "{b} gives a short nod. {a} kicks a bucket across the yard.", effect: { doubt: [1, -2] } },
            { label: "Make them share the night watch", outcome: "A whole night on the same wall. By morning they have stopped shouting, and started listening.", effect: { bond: 2, doubt: [1, 1] } },
        ],
    },
    sleepless: {
        fits: (_first, second) => (second.doubt ?? 0) >= troubledDoubt,
        lines: [
            "{b} has not slept. {a} noticed two nights ago, and has not known what to say.",
            "{b}: \"My hands shake when I hold it. They never used to.\"",
        ],
        choices: [
            { label: "Ask {a} to stay with {b}", outcome: "{a} does not find the right words, so {a} simply stays.", effect: { doubt: [1, -3], bond: 1 } },
            { label: "Brew a calming tea", outcome: "It smells of earth and smoke. {b} sleeps until noon.", effect: { doubt: [0, -3], cost: { herbs: 2 } } },
        ],
    },
    emptySeat: {
        fits: (_first, _second, { lost }) => lost,
        lines: [
            "Someone set one bowl too many on the table tonight.",
            "{a} reaches to take it away. {b} stops the hand halfway.",
            "{b}: \"Leave it. Just for tonight.\"",
        ],
        choices: [
            { label: "Leave the bowl", outcome: "They speak of the one who is gone until the candles die. It hurts, and it helps.", effect: { doubt: [-1, -1], bond: 1 } },
            { label: "Send them both to train", outcome: "They hit the posts until their hands are raw. Nobody mentions the bowl again.", effect: { mastery: [2, 2], doubt: [1, 1] } },
        ],
    },
    longRoad: {
        fits: (_first, _second, { won }) => !won,
        lines: [
            "Nobody has spoken since the return.",
            "{a}: \"We should have held the line.\"",
            "{b}: \"We should have run sooner.\"",
        ],
        choices: [
            { label: "Go over the fight together", outcome: "They draw the whole field in the dirt, mistakes included. Next time will be different.", effect: { mastery: [1, 1], bond: 1 } },
            { label: "Let it go, and eat", outcome: "Hot food, no questions. The silence gets lighter.", effect: { doubt: [-2, -2], cost: { food: 2 } } },
        ],
    },
    feast: {
        fits: (_first, _second, { won, lost }) => won && !lost,
        lines: [
            "{a} retells the fight to half the village. The enemy is twice as tall as it was this morning.",
            "{b}: \"You forgot the part where you tripped.\"",
        ],
        choices: [
            { label: "Open the stores", outcome: "The story grows with every bowl. By midnight there were a hundred of them, and a dragon.", effect: { doubt: [-2, -2], bond: 1, cost: { food: 3 } } },
            { label: "Ask {b} for the true version", outcome: "{b} tells it straight. {a} laughs the loudest at the fall.", effect: { doubt: [0, -1], bond: 1 } },
        ],
    },
    oldSong: {
        fits: (first, second) => !!first.nation && first.nation === second.nation,
        lines: [
            "{a} hums while mending a strap. {b} looks up, then joins in on the second line.",
            "{b}: \"My grandmother sang that one.\"",
            "{a}: \"Everyone's grandmother sang that one.\"",
        ],
        choices: [
            { label: "Listen", outcome: "For one song, home is not so far away.", effect: { doubt: [-1, -1], bond: 1 } },
            { label: "Ask them to teach the others", outcome: "The whole village gets the words wrong. {a} and {b} have never been prouder.", effect: { doubt: [-2, 0], bond: 1 } },
        ],
    },
    wornStrap: {
        fits: () => true,
        lines: [
            "{a}'s gear is held together by knots and hope. {b} has been staring at it for a while.",
            "{b}: \"That will kill you before any blade does.\"",
        ],
        choices: [
            { label: "Give them leather to mend it", outcome: "They work side by side until it holds. {a} tests it twice, then a third time to be polite.", effect: { doubt: [-2, 0], bond: 1, cost: { leather: 2 } } },
            { label: "Let {b} show how it's done", outcome: "{b} undoes every knot and makes {a} start over.", effect: { mastery: [1, 0], bond: 1 } },
        ],
    },
}

export function rollScene(save: SaveData, heroes: Piece[], won: boolean, random = Math.random): PendingScene | undefined {
    const fighters = heroes.map(hero => save.roster.find(character => character.id === hero.character.id)).filter(character => !!character)
    if (fighters.length < 2 || random() >= sceneChance)
        return undefined
    const context = { save, won, lost: fighters.length < heroes.length }
    const keys = Object.keys(villageScenes).filter(key => key !== save.lastScene)
    const found = keys.map(key => ({ key, pairs: fighters.flatMap(first => fighters.filter(second => second !== first && villageScenes[key].fits(first, second, context)).map(second => [first.id, second.id] as [string, string])) }))
        .filter(({ pairs }) => pairs.length)
    if (!found.length)
        return undefined
    const { key, pairs } = found[Math.floor(random() * found.length)]
    return { key, heroes: pairs[Math.floor(random() * pairs.length)] }
}

export function pendingScene(save: SaveData) {
    const scene = save.scene ? villageScenes[save.scene.key] : undefined
    const [first, second] = (save.scene?.heroes ?? []).map(id => save.roster.find(character => character.id === id))
    return scene && first && second ? { scene, first, second } : undefined
}

export function fillNames(text: string, names: Record<string, string>) {
    return text.replace(/\{(\w+)\}/g, (_match, key) => names[key])
}

export function choiceCost(choice: SceneChoice) {
    return Object.entries(choice.effect.cost ?? {}) as [Resource, number][]
}

export function canChoose(save: SaveData, choice: SceneChoice) {
    return choiceCost(choice).every(([resource, amount]) => save.resources[resource] >= amount)
}

function signed(amount: number) {
    return (amount > 0 ? '+' : '') + amount
}

export function describeChoice(choice: SceneChoice, heroes: [Character, Character], name: (character: Character) => string) {
    const { doubt, eitherWay, bond, mastery } = choice.effect
    const each = (amounts: [number, number] | undefined, label: string) => {
        if (!amounts)
            return []
        if (amounts[0] && amounts[0] === amounts[1])
            return ['both ' + label + ' ' + signed(amounts[0])]
        return heroes.flatMap((hero, index) => amounts[index] ? [name(hero) + ' ' + label + ' ' + signed(amounts[index])] : [])
    }
    const learned = mastery?.map((amount, index) => trainedSkill(heroes[index]) ? amount : 0) as [number, number] | undefined
    return [
        ...choiceCost(choice).map(([resource, amount]) => 'costs ' + amount + ' ' + resourceNames[resource].toLowerCase()),
        ...(doubt && eitherWay ? ['winner doubt ' + signed(doubt[0]) + ', loser ' + signed(doubt[1])] : each(doubt, 'doubt')),
        ...each(learned, 'mastery'), ...(mastery && !learned?.some(amount => amount) ? ['no skill left to train'] : []),
        ...(bond ? ['bond ' + signed(bond) + (bond > 1 ? ' combats' : ' combat')] : []),
    ].join(' · ')
}

function trainedSkill(character: Character) {
    return character.equippedSkills.find(name => character.skills[name]?.rank < maxSkillRank)
}

export function chooseInScene(save: SaveData, index: number, name: (character: Character) => string, random = Math.random) {
    const pending = pendingScene(save)
    const choice = pending?.scene.choices[index]
    if (!pending || !choice || !canChoose(save, choice))
        return undefined
    const { first, second } = pending
    const { doubt, eitherWay, bond, mastery } = choice.effect
    const news: string[] = []
    for (const [resource, amount] of choiceCost(choice))
        save.resources[resource] -= amount
    const [winner, loser] = eitherWay && random() < 0.5 ? [second, first] : [first, second]
    if (doubt) {
        addDoubt(winner, doubt[0])
        addDoubt(loser, doubt[1])
    }
    ;[first, second].forEach((character, position) => {
        const skill = trainedSkill(character)
        if (mastery?.[position] && skill)
            if (addMastery(character, skill, mastery[position]))
                news.push(name(character) + ': ' + formatSkillName(skill) + ' reached rank ' + character.skills[skill].rank + '!')
    })
    if (bond)
        news.push(...addCombats(save, first, second, bond, name, random))
    news.push(...[first, second].flatMap(character => fulfillWish(save, character, name)))
    save.lastScene = save.scene!.key
    save.scene = undefined
    return { text: fillNames(choice.outcome, { a: name(first), b: name(second), winner: name(winner), loser: name(loser) }), news }
}
