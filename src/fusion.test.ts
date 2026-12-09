import { describe, expect, it, vi } from "vitest"
import { createCharacter } from "./character"

vi.mock("./gltf", () => ({ levels: { keys: () => [], getLevel: () => ({}) } }))

const { fuseSkills, pruneSkills, readyFusions, skillAction } = await import("./skill")
const { fusionActions, fusionClass, fusionRecipes } = await import("./fusion")
const { characterClasses } = await import("./characterClass")

function soldier(standFirmRank = 3, guardUpRank = 3) {
    const character = createCharacter("hero", "uncommon", "soldier")
    character.skills.standFirm = { rank: standFirmRank, from: "farmer", mastery: 0 }
    character.skills.guardUp = { rank: guardUpRank, from: "soldier", mastery: 0, awakened: true }
    character.equippedSkills = ["swordStrike", "standFirm", "guardUp"]
    character.skillPoints = 1
    return character
}

const bulwark = fusionRecipes.find(recipe => recipe.result === "bulwark")!

describe("skill fusion", () => {
    it("has an action for every recipe", () => {
        for (const recipe of fusionRecipes)
            expect(fusionActions().some(action => action.name === recipe.result)).toBe(true)
    })

    it("uses class skills as ingredients", () => {
        const classSkills = Object.values(characterClasses).flatMap(characterClass => characterClass.actions.map(action => action.name))
        for (const recipe of fusionRecipes)
            expect(recipe.skills.every(name => classSkills.includes(name))).toBe(true)
    })

    it("stays hidden until both skills are at rank 3", () => {
        expect(readyFusions(soldier(2, 3))).toEqual([])
        expect(readyFusions(soldier())).toEqual([bulwark])
    })

    it("needs skills from two different classes", () => {
        const character = soldier()
        character.skills.standFirm.from = "soldier"
        expect(readyFusions(character)).toEqual([])
    })

    it("costs a skill point and consumes both skills", () => {
        const character = soldier()
        character.skillPoints = 0
        expect(fuseSkills(character, bulwark)).toBe(false)
        character.skillPoints = 1
        expect(fuseSkills(character, bulwark)).toBe(true)
        expect(character.skillPoints).toBe(0)
        expect(character.skills.standFirm).toBeUndefined()
        expect(character.skills.guardUp).toBeUndefined()
        expect(character.skills.bulwark).toEqual({ rank: 1, from: fusionClass, mastery: 0 })
        expect(character.equippedSkills).toEqual(["swordStrike", "bulwark"])
        expect(readyFusions(character)).toEqual([])
    })

    it("equips the fused skill when a slot is free", () => {
        const character = soldier()
        character.equippedSkills = ["swordStrike"]
        fuseSkills(character, bulwark)
        expect(character.equippedSkills).toEqual(["swordStrike", "bulwark"])
    })

    it("keeps fused skills when old saves are pruned", () => {
        const character = soldier()
        fuseSkills(character, bulwark)
        pruneSkills(character)
        expect(character.skills.bulwark).toBeDefined()
        expect(skillAction(character, "bulwark")?.name).toBe("bulwark")
    })

    it("prices fused spells with concentration", () => {
        const toxicFlame = fusionActions().find(action => action.name === "toxicFlame")!
        expect(toxicFlame.concentration).toBeGreaterThan(0)
        expect(toxicFlame.ranks?.every(rank => rank.concentration === toxicFlame.concentration)).toBe(true)
    })
})
