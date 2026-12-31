import type { Piece } from "./piece"

export type BarkMoment = "start" | "firstBlow" | "critical" | "kill" | "allyFalls" | "nearDeath" | "healed" | "victory"

export type Personality = "fiery" | "wary" | "loyal" | "proud" | "gentle" | "grim"

export const oppositePersonalities: Personality[][] = [["fiery", "wary"], ["loyal", "proud"], ["gentle", "grim"]]

export const personalityNames: Record<Personality, string> = {
    fiery: "Fiery",
    wary: "Wary",
    loyal: "Loyal",
    proud: "Proud",
    gentle: "Gentle",
    grim: "Grim",
}

export const barks: Record<Personality, Record<BarkMoment, string>> = {
    fiery: {
        start: "Finally! Let's go!",
        firstBlow: "That's just the start!",
        critical: "Feel that one?",
        kill: "Next!",
        allyFalls: "You'll pay for that!",
        nearDeath: "I'm not done yet!",
        healed: "Good. Back to it!",
        victory: "Is that all they had?",
    },
    wary: {
        start: "Eyes open. I don't like this.",
        firstBlow: "Careful now...",
        critical: "There. An opening.",
        kill: "One less to watch.",
        allyFalls: "I knew it. I knew it.",
        nearDeath: "Too close. Far too close.",
        healed: "Thank you. I needed that.",
        victory: "Is it really over?",
    },
    loyal: {
        start: "Stay close. I've got you.",
        firstBlow: "For all of us!",
        critical: "Nobody touches my friends!",
        kill: "The way is clear!",
        allyFalls: "No! Stay with me!",
        nearDeath: "I can still stand. For them.",
        healed: "I won't forget this.",
        victory: "We did it. Together.",
    },
    proud: {
        start: "Watch and learn.",
        firstBlow: "As expected.",
        critical: "Perfect. Naturally.",
        kill: "You were never a match.",
        allyFalls: "They deserved a better end.",
        nearDeath: "I refuse to fall here.",
        healed: "I had it under control.",
        victory: "Was there ever any doubt?",
    },
    gentle: {
        start: "I wish it didn't come to this.",
        firstBlow: "I'm sorry.",
        critical: "Oh! I didn't mean...",
        kill: "Rest now.",
        allyFalls: "Please, no...",
        nearDeath: "It hurts... but I'm still here.",
        healed: "You're very kind.",
        victory: "Is everyone all right?",
    },
    grim: {
        start: "Another day, another grave.",
        firstBlow: "First blood. Or whatever they have.",
        critical: "That was the end of it.",
        kill: "They all fall.",
        allyFalls: "So it goes.",
        nearDeath: "Not yet, old friend.",
        healed: "You only delay it.",
        victory: "We live. For now.",
    },
}

export const nearDeathShare = 0.25

const momentRanks: Partial<Record<BarkMoment, number>> = { allyFalls: 1, nearDeath: 1, victory: 2 }

export const barkEvent = { notify: (_piece: Piece, _text: string, _rank: number): boolean => false }

export function randomPersonality(random = Math.random) {
    const choices = Object.keys(barks) as Personality[]
    return choices[Math.floor(random() * choices.length)]
}

export function bark(piece: Piece, moment: BarkMoment) {
    const personality = piece.character.personality
    if (!piece.player || !personality || piece.healt <= 0 || piece.saidBarks.has(moment))
        return false
    if (!barkEvent.notify(piece, barks[personality][moment], momentRanks[moment] ?? 0))
        return false
    piece.saidBarks.add(moment)
    return true
}

export function barkFirstBlow(piece: Piece) {
    if (piece.hasStruck)
        return
    piece.hasStruck = true
    bark(piece, "firstBlow")
}

export function barkNearDeath(piece: Piece) {
    if (piece.healt <= piece.maxHealt * nearDeathShare)
        bark(piece, "nearDeath")
}

export function barkAllyFalls(fallen: Piece, witnesses: { piece: Piece, distance: number }[]) {
    if (!fallen.player || fallen.config.npc)
        return
    const bond = (piece: Piece) => piece.bonds[fallen.character.id] ?? 0
    witnesses
        .filter(({ piece }) => piece !== fallen)
        .sort((a, b) => bond(b.piece) - bond(a.piece) || a.distance - b.distance)
        .some(({ piece }) => bark(piece, "allyFalls"))
}
