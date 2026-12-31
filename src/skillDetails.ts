import { Action, critPerPerception, describeAction } from "./action"
import { AreaShape } from "./area"
import { burnDamage, describeEffect, EffectKind, poisonDamage } from "./effect"
import type { Piece } from "./piece"
import { Stats } from "./stats"
import type { Character } from "./character"
import { knownCritChance } from "./trait"
import { awakenedAction, maxSkillRank } from "./skill"

export const effectHelp: Record<EffectKind, string> = {
    stun: "skips its next turn",
    root: "cannot move",
    slow: "moves fewer cells",
    burn: "takes " + burnDamage + " magic damage at the start of each turn",
    poison: "takes " + poisonDamage + " damage per stack that ignores resistance at the start of each turn",
    willpowerDown: "has less willpower",
    willpowerUp: "has more willpower",
    knowledgeDown: "has less knowledge (lower maximum concentration)",
    knowledgeUp: "has more knowledge (higher maximum concentration)",
    resistanceUp: "has more resistance",
    resistanceDown: "has less resistance",
    damageUp: "deals more damage",
    immune: "ignores enemy effects and cannot be pushed or pulled",
    taunt: "must attack the caster",
    protected: "the caster takes the damage in its place",
    riposte: "strikes back at enemies who attack it in melee",
}

function areaText(shape: AreaShape) {
    switch (shape.kind) {
        case "square": return "a " + shape.size + "x" + shape.size + " square"
        case "radius": return "a radius of " + shape.size
        case "around": return "every cell within " + shape.size + ", diagonals included"
        case "sweep": return "the target and one cell on each side"
    }
}

function moveText(action: Action) {
    const move = action.info?.move
    if (!move)
        return undefined
    const cells = (move.cells ?? 1) + ((move.cells ?? 1) > 1 ? " cells" : " cell")
    switch (move.kind) {
        case "dash": return "Dashes next to the target" + (move.line ? " in a straight line" : "")
        case "push": return "Pushes the target " + cells
        case "pull": return "Pulls the target next to this hero"
        case "jump": return "Jumps over the target if the cell behind it is free"
        case "retreat": return "Steps back " + cells + " after the hit"
    }
}

export function skillDetails(action: Action, stats: Stats, character?: Character): string[] {
    const info = action.info ?? {}
    const lines: string[] = []
    const bonus = action.bonusDamage ?? 0
    const physical = 1 + Math.floor(stats.strength / 2) + bonus
    const magic = 2 + stats.intelligence + bonus
    const where = action.area && !info.taunt && !info.zone ? " to every enemy in " + areaText(action.area) + (action.friendlyFire ? ", allies included" : "") : ""
    if (info.damage === "physical")
        lines.push("Deals " + physical + " physical damage" + where)
    else if (info.damage === "magic")
        lines.push("Deals " + magic + " magic damage" + where)
    else if (info.damage === "hybrid")
        lines.push("Deals " + physical + " physical damage and " + magic + " magic damage")
    if (info.damage) {
        const crit = Math.round(knownCritChance(stats.perception * critPerPerception + (action.bonusCrit ?? 0), character) * 100)
        lines.push("Critical chance " + crit + "%" + (action.bonusCrit ? " (+" + Math.round(action.bonusCrit * 100) + "% from this skill)" : "") + ", critical hits deal double damage")
    }
    const move = moveText(action)
    if (move)
        lines.push(move)
    if (info.heal !== undefined)
        lines.push("Heals an ally for " + (info.heal + Math.floor(stats.willpower / 2)) + " HP")
    if (info.cure)
        lines.push("Removes the harmful effects of an ally")
    if (info.taunt && action.area?.kind === "radius")
        lines.push("Enemies within " + action.area.size + " cells must attack this hero for " + info.taunt + (info.taunt > 1 ? " turns" : " turn"))
    if (info.zone)
        lines.push("Leaves a zone with " + (action.area ? areaText(action.area) : "") + " for " + info.zone.turns + " turns: enemies who start their turn in it get " + describeEffect(info.zone.effect))
    if (info.effect) {
        const effect = info.effect({ stats } as unknown as Piece)
        const target = action.area ? "Each enemy hit" : action.range === 0 ? "This hero" : action.targets === "ally" ? "The ally" : "The target"
        lines.push(target + " gets " + describeEffect(effect) + ": " + effectHelp[effect.kind])
    }
    if (info.extra)
        lines.push(info.extra)
    if (info.awakening)
        lines.push("Awakened: " + info.awakening)
    return lines
}

export function rankDetails(action: Action, stats: Stats, character?: Character) {
    const ranks = Array.from({ length: maxSkillRank + 1 }, (_, index) => index + 1).map(rank => {
        const ranked = awakenedAction(action, rank, rank > maxSkillRank)
        return [describeAction(ranked), ...skillDetails(ranked, stats, character)]
    })
    return ranks.map((lines, index) => index === 0 ? lines : lines.filter(line => !ranks[index - 1].includes(line)))
}
