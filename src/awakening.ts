import { Action, applyEffect, effect } from "./action"
import { areaCells, piecesInArea } from "./area"
import type { Game } from "./game"
import type { Piece, SkillRecord } from "./piece"
import { Vector2 } from "three"

export type Awakening = (action: Action) => Action

export const burningGroundTurns = 2
export const sanctuaryShare = 0.5
export const tauntResistance = 2
export const chorusRadius = 2

export interface AwakeningCondition {
    kills?: number
    affected?: number
    healing?: number
    uses?: number
}

export function withAwakening(action: Action, awaken: Awakening, condition?: AwakeningCondition) {
    action.awaken = awaken
    action.awakenWhen = condition
    return action
}

export function conditionMet(condition: AwakeningCondition, record: SkillRecord | undefined, uses: number) {
    return (condition.kills === undefined || (record?.kills ?? 0) >= condition.kills)
        && (condition.affected === undefined || (record?.mostAffected ?? 0) >= condition.affected)
        && (condition.healing === undefined || (record?.healing ?? 0) >= condition.healing)
        && (condition.uses === undefined || uses >= condition.uses)
}

export function conditionText(condition: AwakeningCondition) {
    const parts: string[] = []
    if (condition.kills !== undefined)
        parts.push("defeat " + condition.kills + " enemies with it")
    if (condition.affected !== undefined)
        parts.push("reach " + condition.affected + " enemies with a single use")
    if (condition.healing !== undefined)
        parts.push("heal " + condition.healing + " HP with it")
    if (condition.uses !== undefined)
        parts.push("use it " + condition.uses + " times")
    return parts.join(" and ") + " in one combat"
}

function targetCell(game: Game, target?: Piece, user?: Piece, cell?: Vector2) {
    const grid = game?.gameLogic?.grid
    return cell ?? (target && grid?.getPosition(target)) ?? (user && grid?.getPosition(user))
}

function alliesAround(game: Game, center: Vector2, size: number, player: boolean) {
    const grid = game?.gameLogic?.grid
    return grid ? piecesInArea(grid, areaCells({ kind: "radius", size }, center, center)).filter(piece => piece.player === player && piece.healt > 0) : []
}

function awakened(action: Action, text: string, extra: Partial<Action> = {}): Action {
    return { ...action, ...extra, info: { ...action.info, awakening: text } }
}

export const burningGround: Awakening = action => awakened(action, "Leaves the ground burning for " + burningGroundTurns + " turns: enemies who start their turn in it get burned", {
    action(game, target, user, cell) {
        action.action.call(this, game, target, user, cell)
        const center = targetCell(game, target, user, cell)
        if (user && center && action.area)
            game?.gameLogic?.addGroundZone({ cells: areaCells(action.area, center, center), player: user.player, effect: { kind: "burn", amount: 0, turns: burningGroundTurns }, turns: burningGroundTurns })
    },
})

export const sanctuary: Awakening = action => awakened(action, "Also removes the harmful effects of the ally, and heals allies next to it for half as much", {
    action(game, target, user, cell) {
        action.action.call(this, game, target, user, cell)
        const center = targetCell(game, target)
        if (!target || !user || !center)
            return
        target.cureEffects()
        const amount = Math.ceil(((action.info?.heal ?? 0) + Math.floor(user.stats.willpower / 2)) * sanctuaryShare)
        for (const ally of alliesAround(game, center, 1, user.player))
            if (ally !== target)
                ally.heal(amount, user)
    },
})

export const bloodWhirl: Awakening = action => awakened(action, "This hero recovers 1 HP for each enemy hit", {
    action(game, target, user, cell) {
        const grid = game?.gameLogic?.grid
        const from = user && grid?.getPosition(user)
        const hit = grid && from && action.area ? piecesInArea(grid, areaCells(action.area, from, targetCell(game, target, user, cell) ?? from)).filter(piece => piece.player !== user!.player && piece.healt > 0).length : 0
        action.action.call(this, game, target, user, cell)
        if (user && user.healt > 0 && hit)
            user.heal(hit, user)
    },
})

export const sureShot: Awakening = action => awakened(action, "Always a critical hit", { bonusCrit: 1 })

export const ironProvocation: Awakening = action => awakened(action, "This hero also gets resistance +" + tauntResistance + " while the enemies are taunted", {
    action(game, target, user, cell) {
        action.action.call(this, game, target, user, cell)
        if (user)
            applyEffect(user, user, effect("resistanceUp", action.info?.taunt ?? 1, tauntResistance))
    },
})

export const chorus: Awakening = action => awakened(action, "Also reaches every ally within " + chorusRadius + " cells of the target", {
    action(game, target, user, cell) {
        action.action.call(this, game, target, user, cell)
        const center = targetCell(game, target)
        if (!target || !user || !center)
            return
        for (const ally of alliesAround(game, center, chorusRadius, user.player))
            if (ally !== target)
                applyEffect(ally, user, action.info?.effect)
    },
})
