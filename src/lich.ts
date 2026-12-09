import { Vector2 } from "three";
import { Game } from "./game";
import { Piece } from "./piece";
import { AiBehavior, AiSteps } from "./aiBehavior";
import { Grid } from "./grid";
import { applyEffect, effect } from "./action";

export const raisePerTurn = 1
export const willDrain = 2
export const willAuraSize = 2
export const tetherDistance = 3

export function raiseDead(lich: Piece, game: Game) {
    const grid = game.gameLogic.grid
    const from = grid.getPosition(lich)
    if (!from)
        return []
    const raised: Piece[] = []
    for (let count = 0; count < raisePerTurn; count++) {
        const dead = [...grid.fallen].reverse().find(dead => dead.player === lich.player && dead.config.undead && !dead.banished && dead !== lich)
        if (!dead)
            break
        const cell = freeCellNear(from, game)
        if (!cell)
            break
        grid.fallen.splice(grid.fallen.indexOf(dead), 1)
        raised.push(grid.add(dead.config, dead.character, cell, dead.player))
    }
    return raised
}

function freeCellNear(from: Vector2, game: Game) {
    const grid = game.gameLogic.grid
    for (let distance = 1; distance <= 3; distance++)
        for (let dx = -distance; dx <= distance; dx++)
            for (let dy = -distance; dy <= distance; dy++) {
                const cell = new Vector2(from.x + dx, from.y + dy)
                if (Math.max(Math.abs(dx), Math.abs(dy)) === distance && grid.isFree(cell))
                    return cell
            }
}

export function drainWill(lich: Piece, game: Game) {
    const grid = game.gameLogic.grid
    const from = grid.getPosition(lich)
    if (!from)
        return []
    const drained = grid.getPieces(!lich.player).filter(target => {
        const pos = grid.getPosition(target)
        return pos && Math.max(Math.abs(pos.x - from.x), Math.abs(pos.y - from.y)) <= willAuraSize
    })
    for (const target of drained)
        applyEffect(target, lich, effect("willpowerDown", 1, willDrain))
    return drained
}

export function lichBehavior(base: AiBehavior): AiBehavior {
    return {
        initiative: base.initiative,
        async takeTurn(piece, game) {
            const raised = raiseDead(piece, game)
            if (raised.length)
                game.ui.showBanner(piece.name + " raises " + raised.map(dead => dead.name).join(", "))
            drainWill(piece, game)
            await base.takeTurn(piece, game)
        },
    }
}

export function tethered(chooseDestination: AiSteps["chooseDestination"]): AiSteps["chooseDestination"] {
    return (piece, target, game) => {
        const grid = game.gameLogic.grid
        const anchor = grid.getPieces(piece.player).find(ally => ally.config.phylactery)
        const anchorPos = anchor && grid.getPosition(anchor)
        const destination = chooseDestination(piece, target, game)
        if (!anchorPos || !destination || Grid.manathanDistance(destination, anchorPos) <= tetherDistance)
            return destination
        const from = grid.getPosition(piece)
        if (!from)
            return
        let best: Vector2 | undefined
        let bestScore = Infinity
        grid.floodFill(from, piece.movePoints).forEach((x, y, reachable) => {
            const cell = new Vector2(x, y)
            if (!reachable || Grid.manathanDistance(cell, anchorPos) > tetherDistance)
                return
            const score = Grid.manathanDistance(cell, destination)
            if (score < bestScore) {
                best = cell
                bestScore = score
            }
        })
        return best && !best.equals(from) ? best : undefined
    }
}
