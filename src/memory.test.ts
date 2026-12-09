import { describe, expect, it } from "vitest"
import { createCharacter, createHero } from "./character"
import { characterClasses } from "./characterClass"
import { classNations, mainNations } from "./nation"
import { findOrigin, heroMemories, memoryTexts, memoryUnlocks, unlockedMemoryCount } from "./memory"

describe("hero memories", () => {
    it("has an origin for every nation and four fragments for each common and uncommon class", () => {
        const starting = Object.keys(characterClasses).filter(key => characterClasses[key].starting && characterClasses[key].tier <= 2)
        for (const key of starting) {
            expect(heroMemories[key]?.fragments).toHaveLength(memoryUnlocks.length - 1)
            for (const nation of classNations[key] ?? mainNations)
                expect(heroMemories[key].origin[nation]).toBeTruthy()
        }
    })

    it("unlocks memories with levels and class changes", () => {
        const hero = createCharacter("hero", "common", "farmer")
        expect(unlockedMemoryCount(hero)).toBe(1)
        hero.level = 5
        expect(unlockedMemoryCount(hero)).toBe(3)
        hero.classChanges = ["chapter1"]
        expect(unlockedMemoryCount(hero)).toBe(4)
        hero.classChanges.push("chapter2")
        expect(unlockedMemoryCount(hero)).toBe(5)
    })

    it("tells the origin of the hero's nation first", () => {
        const texts = memoryTexts("farmer", "alpheim")
        expect(texts).toHaveLength(5)
        expect(texts[0]).toBe(heroMemories.farmer.origin.alpheim)
        expect(memoryTexts("soldier", "goldenCounts")[0]).toBe(heroMemories.soldier.origin.soh)
        expect(memoryTexts("berserker", "empire")).toEqual([])
    })

    it("remembers the starting class", () => {
        const hero = createHero("hero", "uncommon")
        expect(hero.origin).toBe(hero.characterClass)
    })

    it("finds the starting class of an old save through its first skills", () => {
        const hero = createCharacter("hero", "common", "hunter")
        delete hero.origin
        hero.characterClass = "tracker"
        hero.classChanges = ["chapter1"]
        expect(findOrigin(hero)).toBe("hunter")
    })
})
