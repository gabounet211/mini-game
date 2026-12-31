import { Vector2 } from "three"
import { AiBehavior, approachTarget, createBehavior, distanceToEnemies, nearestTarget } from "./aiBehavior"
import type { Personality } from "./bark"
import { doubtAfterShaken } from "./doubt"
import type { Game } from "./game"
import { Grid } from "./grid"
import { Piece } from "./piece"

function bestOf(score: (enemy: Piece) => number) {
    return (piece: Piece, candidates: Piece[], game: Game) => {
        const best = Math.max(...candidates.map(score))
        return nearestTarget(piece, candidates.filter(candidate => score(candidate) === best), game)
    }
}

export const strongestEnemy = bestOf(enemy => enemy.config.phylactery ? 0 : enemy.maxHealt)
export const mostWoundedEnemy = bestOf(enemy => 1 - enemy.healt / enemy.maxHealt)

const charges: Partial<Record<Personality, AiBehavior>> = {
    fiery: createBehavior({ chooseTarget: nearestTarget, chooseDestination: approachTarget }),
    proud: createBehavior({ chooseTarget: strongestEnemy, chooseDestination: approachTarget }),
    grim: createBehavior({ chooseTarget: mostWoundedEnemy, chooseDestination: approachTarget }),
}

function bestCell(piece: Piece, game: Game, score: (cell: Vector2) => number) {
    const grid = game.gameLogic.grid
    const from = grid.getPosition(piece)
    if (!from || piece.movePoints <= 0)
        return undefined
    let best: Vector2 | undefined
    let bestScore = score(from)
    grid.floodFill(from, piece.movePoints).forEach((x, y, reachable) => {
        const cell = new Vector2(x, y)
        if (reachable && score(cell) > bestScore) {
            best = cell
            bestScore = score(cell)
        }
    })
    return best
}

export function fleeCell(piece: Piece, game: Game) {
    return bestCell(piece, game, distanceToEnemies(piece, game))
}

export function companionCell(piece: Piece, game: Game) {
    const grid = game.gameLogic.grid
    const from = grid.getPosition(piece)
    if (!from)
        return undefined
    const distance = (ally: Piece) => Grid.manathanDistance(from, grid.getPosition(ally)!)
    const companion = grid.getPieces(piece.player)
        .filter(ally => ally !== piece && ally.healt > 0 && !ally.config.npc)
        .sort((a, b) => (piece.bonds[b.character.id] ?? 0) - (piece.bonds[a.character.id] ?? 0) || distance(a) - distance(b))[0]
    const target = companion && grid.getPosition(companion)
    return target ? bestCell(piece, game, cell => -Grid.manathanDistance(cell, target)) : undefined
}

export async function playShakenTurn(piece: Piece, game: Game) {
    const personality = piece.character.personality ?? "gentle"
    piece.doubt = doubtAfterShaken
    try {
        const cell = personality === "wary" ? fleeCell(piece, game) : personality === "loyal" ? companionCell(piece, game) : undefined
        const from = game.gameLogic.grid.getPosition(piece)
        if (cell && from) {
            game.gameLogic.grid.move(from, cell)
            await piece.wait()
        }
        await charges[personality]?.takeTurn(piece, game)
    } finally {
        piece.actionPoints = 0
        piece.movePoints = 0
        piece.doubt = Math.min(piece.doubt, doubtAfterShaken)
    }
}
