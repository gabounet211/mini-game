import { describe, expect, it } from "vitest"
import { Character, createCharacter } from "./character"
import { emptyResources } from "./base"
import { bondKey } from "./bond"
import type { Piece } from "./piece"
import type { SaveData } from "./save"
import { canChoose, chooseInScene, describeChoice, fillNames, pendingScene, rollScene, villageScenes } from "./villageScene"

function hero(name: string, changes: Partial<Character> = {}) {
    return Object.assign(createCharacter("test", "common", "farmer"), { name, nation: undefined, personality: "fiery" }, changes) as Character
}

function setup(first: Character, second: Character, changes: Partial<SaveData> = {}) {
    return { roster: [first, second], resources: emptyResources(), bonds: {}, bondTypes: {}, ...changes } as unknown as SaveData
}

const pieces = (...characters: Character[]) => characters.map(character => ({ character })) as Piece[]
const named = (character: Character) => character.name!

function found(save: SaveData, heroes: Piece[], won: boolean) {
    const keys = new Set<string>()
    for (let pick = 0; pick < 1; pick += 0.02) {
        const rolls = [0, pick, 0]
        keys.add(rollScene(save, heroes, won, () => rolls.shift()!)!.key)
    }
    return [...keys].sort()
}

describe("rollScene", () => {
    it("needs luck and two living fighters", () => {
        const a = hero("Ana"), b = hero("Ben"), save = setup(a, b)
        expect(rollScene(save, pieces(a, b), true, () => 0.4)).toBeUndefined()
        expect(rollScene(save, pieces(a), true, () => 0)).toBeUndefined()
        save.roster = [a]
        expect(rollScene(save, pieces(a, b), true, () => 0)).toBeUndefined()
    })

    it("picks a scene that fits the two heroes and not the last one", () => {
        const a = hero("Ana"), b = hero("Ben"), save = setup(a, b)
        expect(found(save, pieces(a, b), true)).toEqual(["feast", "wornStrap"])
        expect(found(save, pieces(a, b), false)).toEqual(["longRoad", "wornStrap"])
        expect(found(save, pieces(a, b, hero("Cyr")), true)).toContain("emptySeat")
        save.lastScene = "feast"
        expect(found(save, pieces(a, b), true)).toEqual(["wornStrap"])
        b.personality = "wary"
        b.doubt = 6
        expect(found(save, pieces(a, b), true)).toEqual(["quarrel", "sleepless", "wornStrap"])
        save.bondTypes![bondKey(a.id, b.id)] = "rival"
        expect(found(save, pieces(a, b), true)).toEqual(["duel", "sleepless", "wornStrap"])
    })

    it("puts the mentor first", () => {
        const a = hero("Ana"), b = hero("Ben", { level: 5 }), save = setup(a, b)
        save.bondTypes![bondKey(a.id, b.id)] = "mentor"
        const rolls = [0, 0, 0]
        expect(rollScene(save, pieces(a, b), true, () => rolls.shift()!)).toEqual({ key: "lesson", heroes: [b.id, a.id] })
    })
})

describe("chooseInScene", () => {
    it("applies doubt, bond, mastery and cost once", () => {
        const a = hero("Ana", { doubt: 4 }), b = hero("Ben", { doubt: 1 })
        const save = setup(a, b, { scene: { key: "wornStrap", heroes: [a.id, b.id] } })
        const mend = villageScenes.wornStrap.choices[0]
        expect(canChoose(save, mend)).toBe(false)
        expect(chooseInScene(save, 0, named)).toBeUndefined()
        save.resources.leather = 3
        expect(chooseInScene(save, 0, named)!.text).toContain("Ana tests it twice")
        expect([a.doubt, b.doubt, save.resources.leather, save.bonds![bondKey(a.id, b.id)]]).toEqual([2, 1, 1, 1])
        expect([save.scene, save.lastScene]).toEqual([undefined, "wornStrap"])
        expect(chooseInScene(save, 1, named)).toBeUndefined()
        save.scene = { key: "wornStrap", heroes: [a.id, b.id] }
        chooseInScene(save, 1, named)
        expect(a.skills[a.equippedSkills[0]].mastery).toBe(1)
    })

    it("lets either rival win the duel", () => {
        for (const [roll, doubts, winner] of [[0.9, [3, 6], "Ana wins"], [0.1, [6, 3], "Ben wins"]] as const) {
            const a = hero("Ana", { doubt: 5 }), b = hero("Ben", { doubt: 5 })
            const save = setup(a, b, { scene: { key: "duel", heroes: [a.id, b.id] } })
            expect(chooseInScene(save, 0, named, () => roll)!.text).toContain(winner)
            expect([a.doubt, b.doubt]).toEqual(doubts)
        }
    })

    it("gives a bond its type at 5 combats and says so", () => {
        const a = hero("Ana", { personality: "loyal" }), b = hero("Ben", { personality: "proud" })
        const key = bondKey(a.id, b.id)
        const save = setup(a, b, { scene: { key: "quarrel", heroes: [a.id, b.id] }, bonds: { [key]: 4 } })
        expect(chooseInScene(save, 2, named, () => 0.5)!.news[0]).toContain("now bonded (level 1): Rivals")
        expect([save.bonds![key], save.bondTypes![key]]).toEqual([6, "rival"])
    })

    it("does not promise mastery to a hero with nothing left to train", () => {
        const a = hero("Ana"), b = hero("Ben"), train = villageScenes.emptySeat.choices[1]
        expect(describeChoice(train, [a, b], named)).toBe("both doubt +1 · both mastery +2")
        for (const known of Object.values(b.skills))
            known.rank = 3
        expect(describeChoice(train, [a, b], named)).toBe("both doubt +1 · Ana mastery +2")
        expect(describeChoice(train, [b, b], named)).toBe("both doubt +1 · no skill left to train")
    })

    it("ignores a scene whose hero is gone", () => {
        const a = hero("Ana"), b = hero("Ben")
        expect(pendingScene(setup(a, b, { scene: { key: "duel", heroes: [a.id, "gone"] } }))).toBeUndefined()
    })
})

describe("scene texts", () => {
    it("are short, filled and never mention the circle or a company", () => {
        const names = { a: "Ana", b: "Ben", winner: "Ana", loser: "Ben" }
        for (const scene of Object.values(villageScenes)) {
            expect(scene.lines.length).toBeLessThanOrEqual(3)
            expect(scene.choices.length).toBeGreaterThan(1)
            expect(scene.choices.some(choice => !choice.effect.cost)).toBe(true)
            for (const text of [...scene.lines, ...scene.choices.flatMap(choice => [choice.label, choice.outcome])])
                expect(fillNames(text, names)).not.toMatch(/[{}]|undefined|summon|company/i)
        }
        expect(describeChoice(villageScenes.duel.choices[2], [hero("Ana"), hero("Ben")], named)).toBe("costs 2 food · both doubt -1 · bond +1 combat")
    })
})
