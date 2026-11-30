export type Nation = "soh" | "alpheim" | "empire" | "goldenCounts" | "wasteland"

export const nationNames: Record<Nation, string> = {
    soh: "SOH",
    alpheim: "Alpheim",
    empire: "Empire",
    goldenCounts: "Golden Counts",
    wasteland: "Wasteland",
}

export const mainNations: Nation[] = ["soh", "alpheim", "empire", "goldenCounts"]

export const classNations: Record<string, Nation[]> = {
    soldier: ["empire", "soh"],
    apprentice: ["alpheim", "empire"],
    healer: ["alpheim", "soh"],
    guard: ["soh"],
    shieldbearer: ["soh"],
    brawler: ["empire"],
    scholar: ["alpheim"],
    mercenary: ["goldenCounts", "empire"],
    warden: ["alpheim"],
    exorcist: ["soh"],
    alchemist: ["goldenCounts"],
    duelist: ["soh"],
    berserker: ["empire"],
    elementalist: ["alpheim"],
    knight: ["soh"],
    juggernaut: ["wasteland", "goldenCounts"],
    sage: ["alpheim"],
    warlord: ["empire"],
    paladin: ["soh"],
    gladiator: ["empire"],
    runesmith: ["alpheim"],
    spellblade: ["alpheim"],
    assassin: ["empire"],
    beastmaster: ["wasteland", "alpheim"],
    ravager: ["empire"],
    archmage: ["alpheim"],
    saint: ["soh"],
}

export function randomNation(characterClass?: string, random = Math.random): Nation {
    const choices = (characterClass && classNations[characterClass]) || mainNations
    return choices[Math.floor(random() * choices.length)]
}
