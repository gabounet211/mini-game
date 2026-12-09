import { Action, applyEffect, effect } from "./action"
import { areaCells, piecesInArea } from "./area"
import type { Game } from "./game"
import type { Piece, SkillRecord } from "./piece"
import { harmfulEffects } from "./effect"
import { Vector2 } from "three"
import { forceMove } from "./movement"
import { Grid } from "./grid"

export type Awakening = (action: Action) => Action

export const burningGroundTurns = 2
export const sanctuaryShare = 0.5
export const tauntResistance = 2
export const chorusRadius = 2
export const secondWindResistance = 1
export const secondWindTurns = 2
export const knockoutTurns = 2
export const hindranceTurns = 2
export const pullRadius = 2
export const consecrateHealing = 2
export const lastingTurns = 99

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

function enemiesAround(game: Game, center: Vector2, player: boolean) {
    const grid = game?.gameLogic?.grid
    return grid ? piecesInArea(grid, areaCells({ kind: "radius", size: 1 }, center, center)).filter(piece => piece.player !== player && piece.healt > 0) : []
}

function enemiesHit(game: Game, action: Action, user: Piece, target?: Piece, cell?: Vector2) {
    const grid = game?.gameLogic?.grid
    const from = grid?.getPosition(user)
    const center = targetCell(game, target, user, cell)
    return grid && from && center && action.area ? piecesInArea(grid, areaCells(action.area, from, center)).filter(piece => piece.player !== user.player && piece.healt > 0) : []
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

function reachAllies(radius: number): Awakening {
    return action => awakened(action, radius === 1 ? "Also reaches the allies next to the target" : "Also reaches every ally within " + radius + " cells of the target", {
        action(game, target, user, cell) {
            action.action.call(this, game, target, user, cell)
            const center = targetCell(game, target)
            if (!target || !user || !center)
                return
            for (const ally of alliesAround(game, center, radius, user.player))
                if (ally !== target)
                    applyEffect(ally, user, action.info?.effect)
        },
    })
}

export const chorus: Awakening = reachAllies(chorusRadius)
export const sharedEnchant: Awakening = reachAllies(1)

export const secondWind: Awakening = action => awakened(action, "Also gives the ally resistance +" + secondWindResistance + " for " + secondWindTurns + " turns", {
    action(game, target, user, cell) {
        action.action.call(this, game, target, user, cell)
        if (target && user)
            applyEffect(target, user, effect("resistanceUp", secondWindTurns, secondWindResistance))
    },
})

export const knockout: Awakening = action => awakened(action, "Stuns for " + knockoutTurns + " turns", {
    action(game, target, user, cell) {
        action.action.call(this, game, target, user, cell)
        if (target && user)
            applyEffect(target, user, effect("stun", knockoutTurns))
    },
})

export const exorcism: Awakening = action => awakened(action, "Removes the helpful effects of the target; an undead defeated by it can never be raised again", {
    action(game, target, user, cell) {
        action.action.call(this, game, target, user, cell)
        if (!target)
            return
        if (target.healt > 0)
            target.dispelEffects()
        else if (target.config.undead)
            target.banished = true
    },
})

export const lanceShock: Awakening = action => awakened(action, "Also stuns the enemies next to the target for 1 turn", {
    action(game, target, user, cell) {
        action.action.call(this, game, target, user, cell)
        const center = targetCell(game, target)
        if (!user || !center)
            return
        for (const enemy of enemiesAround(game, center, user.player))
            if (enemy !== target)
                applyEffect(enemy, user, effect("stun", 1))
    },
})

export const execution: Awakening = action => awakened(action, "Always a critical hit against a target at half its HP or less", {
    action(game, target, user, cell) {
        const finishing = !!target && target.healt <= target.maxHealt / 2
        action.action.call(finishing ? { ...this, bonusCrit: 1 } : this, game, target, user, cell)
    },
})

export const stasis: Awakening = action => awakened(action, "Also stuns the enemy at the center for 1 turn", {
    action(game, target, user, cell) {
        action.action.call(this, game, target, user, cell)
        const center = targetCell(game, target, undefined, cell)
        const grid = game?.gameLogic?.grid
        const enemy = center && grid ? piecesInArea(grid, [center])[0] : undefined
        if (enemy && user && enemy.player !== user.player)
            applyEffect(enemy, user, effect("stun", 1))
    },
})

function reachEnemies(text: string): Awakening {
    return action => awakened(action, text, {
        action(game, target, user, cell) {
            action.action.call(this, game, target, user, cell)
            const center = targetCell(game, target)
            if (!user || !center)
                return
            for (const enemy of enemiesAround(game, center, user.player))
                if (enemy !== target)
                    applyEffect(enemy, user, action.info?.effect)
        },
    })
}

export const spreadingPoison: Awakening = reachEnemies("The poison also reaches the enemies next to the target")
export const spreadingFear: Awakening = reachEnemies("Also reaches the enemies next to the target")
export const sharedOrders: Awakening = reachAllies(1)

export const flecheRiposte: Awakening = action => awakened(action, "After the lunge, this hero keeps riposte for 1 turn", {
    action(game, target, user, cell) {
        action.action.call(this, game, target, user, cell)
        if (user && user.healt > 0)
            applyEffect(user, user, effect("riposte", 1))
    },
})

export const disciplinedFire: Awakening = action => awakened(action, "No longer hits allies", { friendlyFire: false })

export const lastingHindrance: Awakening = action => awakened(action, "Roots for " + hindranceTurns + " turns", {
    action(game, target, user, cell) {
        action.action.call(this, game, target, user, cell)
        if (target && user)
            applyEffect(target, user, effect("root", hindranceTurns))
    },
})

export const arcaneTether: Awakening = action => awakened(action, "Also pulls the enemies within " + pullRadius + " cells next to this hero", {
    action(game, target, user, cell) {
        action.action.call(this, game, target, user, cell)
        const grid = game?.gameLogic?.grid
        const from = user && grid?.getPosition(user)
        if (!user || !grid || !from || user.healt <= 0)
            return
        const enemies = piecesInArea(grid, areaCells({ kind: "radius", size: pullRadius }, from, from)).filter(piece => piece.player !== user.player && piece.healt > 0 && piece !== target && !piece.hasEffect("immune"))
        for (const enemy of enemies)
            forceMove(grid, "pull", user, enemy)
    },
})

export const blessedGround: Awakening = action => awakened(action, "Also heals the allies inside for " + consecrateHealing + " HP when cast", {
    action(game, target, user, cell) {
        action.action.call(this, game, target, user, cell)
        const center = targetCell(game, target, user, cell)
        const grid = game?.gameLogic?.grid
        if (!user || !center || !grid || !action.area)
            return
        for (const ally of piecesInArea(grid, areaCells(action.area, center, center)))
            if (ally.player === user.player && ally.healt > 0)
                ally.heal(consecrateHealing, user)
    },
})

export const quake: Awakening = action => awakened(action, "Always stuns for 1 turn and pushes the enemies hit 1 cell away", {
    action(game, target, user, cell) {
        const hit = user ? enemiesHit(game, action, user, target, cell) : []
        action.action.call(this, game, target, user, cell)
        const grid = game?.gameLogic?.grid
        if (!user || !grid)
            return
        for (const enemy of hit.filter(enemy => enemy.healt > 0)) {
            applyEffect(enemy, user, effect("stun", 1))
            if (!enemy.hasEffect("immune"))
                forceMove(grid, "push", user, enemy)
        }
    },
})

export const pinningVolley: Awakening = action => awakened(action, "Also slows the enemies hit for 1 turn", {
    action(game, target, user, cell) {
        const hit = user ? enemiesHit(game, action, user, target, cell) : []
        action.action.call(this, game, target, user, cell)
        if (user)
            for (const enemy of hit)
                applyEffect(enemy, user, effect("slow", 1, 1))
    },
})

export const verdict: Awakening = action => awakened(action, "Always a critical hit against an enemy under a harmful effect", {
    action(game, target, user, cell) {
        const weakened = !!target && target.effects.some(other => harmfulEffects.includes(other.kind))
        action.action.call(weakened ? { ...this, bonusCrit: 1 } : this, game, target, user, cell)
    },
})

export const dragnet: Awakening = action => awakened(action, "Also pulls the target next to this hero", {
    action(game, target, user, cell) {
        action.action.call(this, game, target, user, cell)
        const grid = game?.gameLogic?.grid
        const from = user && grid?.getPosition(user)
        const to = target && grid?.getPosition(target)
        if (!target || !user || !grid || !from || !to || target.healt <= 0 || target.hasEffect("immune") || Grid.manathanDistance(from, to) <= 1)
            return
        const landing = [[1, 0], [-1, 0], [0, 1], [0, -1]]
            .map(([dx, dy]) => new Vector2(from.x + dx, from.y + dy))
            .filter(cell => grid.isFree(cell))
            .sort((a, b) => Grid.manathanDistance(to, a) - Grid.manathanDistance(to, b))[0]
        if (landing)
            grid.move(to, landing)
    },
})

export const arcaneSnare: Awakening = action => awakened(action, "Also roots the enemies hit for 1 turn", {
    action(game, target, user, cell) {
        const hit = user ? enemiesHit(game, action, user, target, cell) : []
        action.action.call(this, game, target, user, cell)
        if (user)
            for (const enemy of hit)
                applyEffect(enemy, user, effect("root", 1))
    },
})

export const lastingRune: Awakening = action => awakened(action, "The bonus lasts until the end of the combat", {
    action(game, target, user, cell) {
        action.action.call(this, game, target, user, cell)
        const rune = target?.effects.find(other => other.kind === "damageUp")
        if (rune)
            rune.turns = lastingTurns
    },
})
