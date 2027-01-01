import { canTarget } from "./action"
import { neighbours } from "./bond"
import { hasTrait } from "./trait"
import type { Game } from "./game"
import type { Piece } from "./piece"
import { DamageKind, damageReduction } from "./stats"

export const reactionChancePerLevel = 0.25
export const neverAloneChance = 0.1
export const reactionRoll = { next: () => Math.random() }
export const reactionEvent = { notify: (_text: string) => {} }

let reacting = false

function reacts(piece: Piece, level: number) {
    return !piece.reacted && !hasTrait(piece.character, "loner") && !piece.hasEffect("stun") && reactionRoll.next() < level * reactionChancePerLevel + (hasTrait(piece.character, "neverAlone") ? neverAloneChance : 0)
}

function survives(piece: Piece, amount: number, kind: DamageKind) {
    const margin = kind === "physical" && hasTrait(piece.character, "hotBlooded") ? 1 : 0
    return Math.max(1, amount - damageReduction(piece.stats, kind)) + margin < piece.healt
}

export function lifeSaver(victim: Piece, amount: number, kind: DamageKind) {
    if (hasTrait(victim.character, "loner"))
        return undefined
    const saver = neighbours(victim.grid, victim, "friend")
        .find(({ piece, level }) => survives(piece, amount, kind) && reacts(piece, level))?.piece
    if (!saver)
        return undefined
    saver.reacted = true
    reactionEvent.notify(saver.name + ' takes the blow for ' + victim.name + '!')
    return saver
}

export function rivalStrike(game: Game, target: Piece, user: Piece) {
    const grid = game?.gameLogic?.grid
    const to = grid?.getPosition(target)
    if (reacting || hasTrait(user.character, "loner") || !to || target.healt <= 0)
        return
    for (const { piece, level } of neighbours(grid, user, "rival")) {
        const from = grid.getPosition(piece)!
        const attack = piece.actions.find(action => action.info?.damage && action.needsTarget && !action.area && !action.info.move && !action.concentration && !action.cooldown
            && (action.targets ?? "enemy") === "enemy" && canTarget(action, from, to) && grid.canSee(from, to))
        if (!attack || !reacts(piece, level))
            continue
        piece.reacted = true
        reactionEvent.notify(piece.name + ' will not be outdone by ' + user.name + '!')
        reacting = true
        try {
            piece.beginSkill(attack.name)
            attack.action(game, target, piece)
            piece.attack(target.obj.position)
        } finally {
            reacting = false
        }
        return
    }
}
