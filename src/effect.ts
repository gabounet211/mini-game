import { Stats } from "./stats"
import type { Piece } from "./piece"

export type EffectKind = "stun" | "root" | "slow" | "burn" | "poison" | "willpowerDown" | "willpowerUp" | "knowledgeDown" | "knowledgeUp" | "resistanceUp" | "resistanceDown" | "damageUp" | "immune" | "taunt" | "protected" | "riposte"

export interface StatusEffect {
    kind: EffectKind
    amount: number
    turns: number
    fresh?: boolean
    source?: Piece
    crash?: StatusEffect
}

export const burnDamage = 2
export const poisonDamage = 1

export const harmfulEffects: EffectKind[] = ["stun", "root", "slow", "burn", "poison", "willpowerDown", "knowledgeDown", "resistanceDown", "taunt"]

export const effectNames: Record<EffectKind, string> = {
    stun: "Stunned",
    root: "Rooted",
    slow: "Slowed",
    burn: "Burning",
    poison: "Poisoned",
    willpowerDown: "Willpower down",
    willpowerUp: "Willpower up",
    knowledgeDown: "Knowledge down",
    knowledgeUp: "Knowledge up",
    resistanceUp: "Resistance up",
    resistanceDown: "Resistance down",
    damageUp: "Damage up",
    immune: "Immune to effects",
    taunt: "Taunted",
    protected: "Protected",
    riposte: "Riposte",
}

export function effectStatChanges(effects: StatusEffect[]): Partial<Stats> {
    const amount = (kind: EffectKind) => effects.filter(effect => effect.kind === kind).reduce((sum, effect) => sum + effect.amount, 0)
    return {
        willpower: amount("willpowerUp") - amount("willpowerDown"),
        resistance: amount("resistanceUp") - amount("resistanceDown"),
        knowledge: amount("knowledgeUp") - amount("knowledgeDown"),
    }
}

export function describeEffect(effect: StatusEffect) {
    const amount = effect.kind === "poison" && effect.amount > 1 ? ' ×' + effect.amount : ["stun", "root", "burn", "poison", "immune", "taunt", "protected", "riposte"].includes(effect.kind) ? '' : ' ' + (effect.kind === "slow" || effect.kind === "willpowerDown" || effect.kind === "knowledgeDown" || effect.kind === "resistanceDown" ? '-' : '+') + effect.amount
    return effectNames[effect.kind] + amount + ' (' + effect.turns + (effect.turns > 1 ? ' turns' : ' turn') + ')'
}
