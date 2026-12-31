import { describe, expect, it } from "vitest"
import { heroNames, nameWithClass, randomHeroName, takenNames } from "./heroName"
import { createCharacter, createHero } from "./character"
import type { Nation } from "./nation"

describe("hero names", () => {
    it("never lists the same name twice, even across nations", () => {
        const names = Object.values(heroNames).flat()
        expect(new Set(names).size).toBe(names.length)
    })

    it("gives a summoned hero a name of its nation, but not an enemy or a villager", () => {
        for (let i = 0; i < 20; i++) {
            const hero = createHero("hero")
            expect(heroNames[hero.nation!]).toContain(hero.name)
        }
        expect(createCharacter("goblin", "common", "farmer").name).toBeUndefined()
    })

    it("skips the names of living and fallen heroes until the whole list is taken", () => {
        for (const nation of Object.keys(heroNames) as Nation[]) {
            const [free, ...others] = heroNames[nation]
            const taken = takenNames({ roster: [{ name: others[0] }, {}], memorial: others.slice(1).map(name => ({ name })) })
            for (let i = 0; i < 10; i++)
                expect(randomHeroName(nation, taken)).toBe(free)
            expect(heroNames[nation]).toContain(randomHeroName(nation, heroNames[nation]))
        }
    })

    it("shows the class next to the name", () => {
        expect(nameWithClass("Renzo", "Farmer")).toBe("Renzo · Farmer")
        expect(nameWithClass(undefined, "Farmer")).toBe("Farmer")
    })
})
