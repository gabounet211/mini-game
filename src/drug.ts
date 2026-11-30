import type { Action } from "./action"
import type { EffectKind } from "./effect"
import { canAfford, Cost, pay } from "./forge"
import type { Piece } from "./piece"
import type { SaveData } from "./save"

export type Drug = "volonthium" | "comprehiensium"

export const drugs: Drug[] = ["volonthium", "comprehiensium"]
export const drugAmount = 3
export const drugTurns = 2

export const drugInfo: Record<Drug, { name: string, description: string, up: EffectKind, down: EffectKind, recipe: Cost }> = {
    volonthium: { name: "Volonthium", description: "Willpower +3 for 2 turns, then willpower -3 for 2 turns", up: "willpowerUp", down: "willpowerDown", recipe: { herbs: 3, mythril: 1 } },
    comprehiensium: { name: "Compréhiensium", description: "Knowledge +3 and +3 concentration for 2 turns, then knowledge -3 for 2 turns", up: "knowledgeUp", down: "knowledgeDown", recipe: { herbs: 3, leather: 1 } },
}

export function drugStock(save: SaveData, drug: Drug) {
    return save.consumables?.[drug] ?? 0
}

export function brewDrug(save: SaveData, drug: Drug) {
    const recipe = drugInfo[drug].recipe
    if (!canAfford(save, recipe))
        return false
    pay(save, recipe)
    save.consumables = { ...save.consumables, [drug]: drugStock(save, drug) + 1 }
    return true
}

export function isDrug(action: Action) {
    return drugs.includes(action.name as Drug)
}

export function takeDrug(user: Piece, drug: Drug) {
    const { up, down } = drugInfo[drug]
    user.addEffect({ kind: up, amount: drugAmount, turns: drugTurns, fresh: true, crash: { kind: down, amount: drugAmount, turns: drugTurns } }, false)
    if (drug === "comprehiensium")
        user.concentration = Math.min(user.maxConcentration, user.concentration + drugAmount)
    user.drugUsed = drug
}

export function drugAction(drug: Drug): Action {
    return {
        name: drug,
        cost: 1,
        range: 0,
        action(game, _target, user) {
            const logic = game?.gameLogic
            if (!user || !logic || user.drugUsed || !logic.drugStock[drug])
                return
            takeDrug(user, drug)
            logic.drugStock[drug]--
            for (const hero of logic.heroes)
                hero.actions = hero.actions.filter(action => !isDrug(action) || (!hero.drugUsed && logic.drugStock[action.name as Drug] > 0))
        },
    }
}

export function applyDrugUse(save: SaveData, heroes: Piece[]) {
    for (const hero of heroes)
        if (hero.drugUsed)
            save.consumables = { ...save.consumables, [hero.drugUsed]: Math.max(0, drugStock(save, hero.drugUsed) - 1) }
}
