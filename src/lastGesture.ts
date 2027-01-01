import type { Character } from "./character"
import type { Grid } from "./grid"
import type { Piece } from "./piece"
import type { SaveData } from "./save"
import { traits } from "./trait"

export type LastGesture = "holdOn" | "takeAlong"

export function canMakeLastGesture(piece: Piece) {
    return piece.player && !piece.config.npc && piece.healt <= 0 && !piece.gestureMade && !piece.character.lastGesture
}

export function pendingGestures(grid: Grid) {
    return grid.getPieces(true).filter(piece => piece.gesturePending)
}

export function gestureTarget(piece: Piece) {
    const attacker = piece.wastedAway ? undefined : piece.lastAttacker
    return attacker && attacker.player !== piece.player && attacker.healt > 0 && !attacker.invulnerable && piece.grid?.getPosition(attacker) ? attacker : undefined
}

export function isMightyFoe(piece: Piece) {
    return !!piece.config.champion || !!piece.config.miniBoss
}

export function makeLastGesture(piece: Piece, gesture: LastGesture, random = Math.random) {
    piece.gesturePending = false
    piece.gestureMade = true
    const target = gestureTarget(piece)
    if (gesture === "takeAlong" && target) {
        target.takeDamage(isMightyFoe(target) ? piece.maxHealt : target.healt, "pure", piece, false)
        if (target.healt > 0)
            return piece.name + ' falls, and wounds ' + target.name + ' one last time!'
        target.banished = true
        piece.tookAlong = target.name
        return piece.name + ' falls, and takes ' + target.name + ' along!'
    }
    piece.healt = 1
    piece.lowestHealt = 1
    piece.cureEffects()
    const choices = Object.keys(traits).filter(key => traits[key].scar && !piece.character.traits?.some(trait => trait.key === key))
    piece.scar = choices[Math.floor(random() * choices.length)]
    return piece.name + ' refuses to fall! A scar will remain: ' + traits[piece.scar].name
}

export function applyScars(save: SaveData, heroes: Piece[], level: string, name: (character: Character) => string) {
    return heroes.flatMap(hero => {
        const character = save.roster.find(candidate => candidate.id === hero.character.id)
        if (!character || !hero.scar)
            return []
        character.lastGesture = true
        character.traits = [...character.traits ?? [], { key: hero.scar, origin: "scar", discovered: true, level }]
        return [name(character) + ' refused to fall and keeps a scar: ' + traits[hero.scar].name + ' (' + traits[hero.scar].text + ')']
    })
}
