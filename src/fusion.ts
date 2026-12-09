import { Action, applyEffect, byRank, effect, healing, magicalAttack, moveAction, physicalAttack, spellComplexity, statusAction, tauntAction } from "./action"
import { forceMove } from "./movement"

export const fusionClass = "fusion"
export const fusionCost = 1
export const fusionRank = 3

export interface FusionRecipe {
    skills: [string, string]
    result: string
}

function withExtra(action: Action, extra: string, after: Action["action"]): Action {
    return {
        ...action,
        info: { ...action.info, extra },
        action(game, target, user, cell) {
            action.action.call(this, game, target, user, cell)
            after.call(this, game, target, user, cell)
        },
    }
}

function buildFusionActions(): Action[] {
    const actions = [
        byRank(rank => withExtra(
            statusAction("bulwark", 2, 0, { cooldown: rank === 3 ? 2 : 3 }, "self", effect("resistanceUp", 2, 3)),
            "This hero also gets riposte for 1 turn" + (rank > 1 ? ", +1 damage" : ""),
            (_game, _target, user) => user && applyEffect(user, user, effect("riposte", 1, rank > 1 ? 1 : 0)))),
        byRank(rank => withExtra(
            physicalAttack("hamstring", 2, 4, { cooldown: rank === 3 ? 2 : 3, bonusDamage: rank > 1 ? 1 : 0 }, effect("root", 1)),
            "The target also gets slow -" + (rank === 3 ? 2 : 1) + " for 2 turns",
            (_game, target, user) => target && user && applyEffect(target, user, effect("slow", 2, rank === 3 ? 2 : 1)))),
        byRank(rank => {
            const heal = healing("herbalRemedy", 2, rank === 1 ? 2 : 3, { spell: true, cooldown: rank === 3 ? 0 : 1 }, rank > 1 ? 1 : 0)
            return {
                ...heal,
                info: { ...heal.info, cure: true },
                action(game, target, user, cell) {
                    target?.cureEffects()
                    heal.action.call(this, game, target, user, cell)
                },
            }
        }),
        byRank(rank => withExtra(
            magicalAttack("toxicFlame", 2, 3, { spell: true, cooldown: rank === 3 ? 1 : 2, bonusDamage: rank > 1 ? 1 : 0 }, effect("burn", 2)),
            "The target is also poisoned ×" + (rank === 3 ? 2 : 1) + " for 3 turns",
            (_game, target, user) => target && user && applyEffect(target, user, effect("poison", 3, rank === 3 ? 2 : 1)))),
        byRank(rank => withExtra(
            moveAction("breakthrough", 2, rank === 1 ? 3 : 4, { cooldown: rank === 3 ? 1 : 2, bonusDamage: rank > 1 ? 1 : 0 }, { kind: "dash", line: true, damage: true }),
            "Then pushes the target " + (rank === 3 ? "2 cells" : "1 cell"),
            (game, target, user) => {
                const grid = game?.gameLogic?.grid
                if (grid && target && user && target.healt > 0 && !target.hasEffect("immune"))
                    forceMove(grid, "push", user, target, rank === 3 ? 2 : 1)
            })),
        byRank(rank => withExtra(
            tauntAction("berserkChallenge", 2, rank === 1 ? 3 : 4, { cooldown: rank === 3 ? 2 : 3 }, 2),
            "This hero also gets damage +2 while the enemies are taunted",
            (_game, _target, user) => user && applyEffect(user, user, effect("damageUp", 2, 2)))),
    ]
    for (const action of actions)
        if (action.spell)
            for (const version of [action, ...action.ranks ?? []])
                version.concentration = spellComplexity(action)
    return actions
}

let builtActions: Action[] | undefined

export function fusionActions() {
    builtActions ??= buildFusionActions()
    return builtActions
}

export const fusionRecipes: FusionRecipe[] = [
    { skills: ["standFirm", "guardUp"], result: "bulwark" },
    { skills: ["snare", "legShot"], result: "hamstring" },
    { skills: ["healingSalve", "healingTouch"], result: "herbalRemedy" },
    { skills: ["arcaneFire", "poisonSplash"], result: "toxicFlame" },
    { skills: ["lunge", "fistCharge"], result: "breakthrough" },
    { skills: ["taunt", "rage"], result: "berserkChallenge" },
]
