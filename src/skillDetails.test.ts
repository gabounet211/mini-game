import { describe, expect, it } from "vitest"
import { characterClasses } from "./characterClass"
import { rankDetails, skillDetails } from "./skillDetails"
import { Stats } from "./stats"

const stats: Stats = { strength: 4, resistance: 2, constitution: 2, willpower: 4, knowledge: 2, intelligence: 3, dexterity: 2, perception: 2 }

function skill(classKey: string, name: string) {
    return characterClasses[classKey].actions.find(action => action.name === name)!
}

describe("skill details", () => {
    it("describes damage and critical chance with the hero's stats", () => {
        const lines = skillDetails(skill("miner", "weakSpot"), stats)
        expect(lines[0]).toBe("Deals 4 physical damage")
        expect(lines[1]).toContain("Critical chance 26% (+20% from this skill)")
    })

    it("describes effects on the hero", () => {
        expect(skillDetails(skill("miner", "stoneSkin"), stats)).toEqual(["This hero gets Resistance up +1 (2 turns): has more resistance"])
    })

    it("lists only what changes at ranks 2 and 3", () => {
        const [rank1, rank2, rank3] = rankDetails(skill("lumberjack", "heavyChop"), stats)
        expect(rank1[1]).toBe("Deals 5 physical damage")
        expect(rank2).toEqual(["Deals 6 physical damage"])
        expect(rank3).toEqual(["Deals 7 physical damage"])
    })

    it("describes every class skill", () => {
        for (const characterClass of Object.values(characterClasses))
            for (const action of characterClass.actions)
                for (const lines of rankDetails(action, stats))
                    expect(lines.every(line => line.length > 0)).toBe(true)
        for (const characterClass of Object.values(characterClasses))
            for (const action of characterClass.actions)
                expect(skillDetails(action, stats).length).toBeGreaterThan(0)
    })
})
