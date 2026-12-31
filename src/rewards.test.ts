import { describe, expect, it, vi } from "vitest"
import { emptyResources } from "./base"
import { awakeningRoll } from "./skill"

vi.mock("./gltf", () => ({ levels: { keys: () => [], getLevel: (key: string) => ({ introduction: key === "goblins", title: key, materials: key === "champion" ? { mythril: 2, gabounathium: 1 } : undefined }) } }))

const { addExperience, applyAwakening, applyCasualties, awakeningTriggers, applyMaterials, applyMastery, applyMvp, combatMvp, mvpMastery, experienceShare, experienceToNextLevel, sacrificeExperience, statPointsPerLevel, totalExperience, transferExperience } = await import("./rewards")

describe("addExperience", () => {
    it("needs 10 × level XP to level up", () => {
        expect(experienceToNextLevel(1)).toBe(10)
        expect(experienceToNextLevel(3)).toBe(30)
    })

    it("asks legendary heroes for 25% more XP", () => {
        expect(experienceToNextLevel(1, "legendary")).toBe(13)
        expect(experienceToNextLevel(4, "legendary")).toBe(50)
        expect(experienceToNextLevel(4, "rare")).toBe(40)
        const character = { level: 1, experience: 0, statPoints: 0, rarity: "legendary" } as Parameters<typeof addExperience>[0]
        expect(addExperience(character, 12)).toBe(0)
        expect(addExperience(character, 1)).toBe(1)
        expect(totalExperience({ ...character, level: 3, experience: 0 })).toBe(13 + 25)
    })

    it("makes a known Late Bloomer slower up to level 6, then gives 3 stat points per level", () => {
        const bloomer = (level: number, discovered = true) => ({ level, experience: 0, statPoints: 0, skillPoints: 0, traits: [{ key: "lateBloomer", origin: "nature", discovered }] }) as unknown as Parameters<typeof addExperience>[0]
        expect(addExperience(bloomer(4), 49)).toBe(0)
        expect(addExperience(bloomer(4), 50)).toBe(1)
        expect(addExperience(bloomer(4, false), 40)).toBe(1)
        expect(totalExperience(bloomer(6))).toBe(150)
        const grown = bloomer(6)
        expect(addExperience(grown, 60)).toBe(1)
        expect(grown.statPoints).toBe(3)
        const early = bloomer(5)
        addExperience(early, 63)
        expect(early).toMatchObject({ level: 6, statPoints: statPointsPerLevel })
    })

    it("keeps the leftover XP and gives stat points", () => {
        const character = { level: 1, experience: 0, statPoints: 0 } as Parameters<typeof addExperience>[0]
        expect(addExperience(character, 9)).toBe(0)
        expect(addExperience(character, 3)).toBe(1)
        expect(character).toMatchObject({ level: 2, experience: 2, statPoints: statPointsPerLevel })
    })

    it("can gain several levels at once", () => {
        const character = { level: 1, experience: 0, statPoints: 0 } as Parameters<typeof addExperience>[0]
        expect(addExperience(character, 60)).toBe(3)
        expect(character).toMatchObject({ level: 4, experience: 0, statPoints: 3 * statPointsPerLevel })
    })
})

describe("transferExperience", () => {
    function hero(level: number, experience: number) {
        return { level, experience, statPoints: 0, equipment: {} } as Parameters<typeof addExperience>[0]
    }

    it("counts the XP of every level already reached", () => {
        expect(totalExperience(hero(3, 5))).toBe(10 + 20 + 5)
    })

    it("gives half the XP plus a bonus and returns the equipment", () => {
        const from = hero(2, 4)
        from.equipment.weapon = "rustySword"
        const to = hero(1, 0)
        const save = { roster: [from, to], inventory: [] as string[] } as unknown as Parameters<typeof transferExperience>[0]
        transferExperience(save, from, to)
        expect(save.roster).toEqual([to])
        expect(save.inventory).toEqual(["rustySword"])
        expect(totalExperience(to)).toBe(7 + sacrificeExperience)
    })

    it("refuses to sacrifice a hero into itself", () => {
        const only = hero(2, 0)
        const save = { roster: [only], inventory: [] as string[] } as unknown as Parameters<typeof transferExperience>[0]
        expect(transferExperience(save, only, only)).toBe(0)
        expect(save.roster).toEqual([only])
    })
})

describe("applyCasualties", () => {
    type Save = Parameters<typeof applyCasualties>[0]
    type Hero = Parameters<typeof applyCasualties>[1][number]

    function character(id: string) {
        return { id, entity: "hero", level: 3, equipment: {}, classChanges: [] as string[] } as Save["roster"][number]
    }

    function fought(target: Save["roster"][number], healt: number) {
        return { character: target, healt } as unknown as Hero
    }

    function save(...roster: Save["roster"]) {
        return { roster, inventory: [], lastTeam: roster.map(hero => hero.id), memorial: [] } as unknown as Save
    }

    it("only injures fallen heroes during the introduction", () => {
        const fallen = character("a"), standing = character("b"), resting = character("c")
        const data = save(fallen, standing, resting)
        applyCasualties(data, [fought(fallen, 0), fought(standing, 5)], "goblins")
        expect(data.roster).toEqual([fallen, standing, resting])
        expect(fallen.injured).toBe(1)
        expect(standing.injured).toBeUndefined()
        applyCasualties(data, [fought(standing, 5), fought(resting, 5)], "goblins")
        expect(fallen.injured).toBe(0)
    })

    it("heals an injured hero who fights again", () => {
        const injured = character("a")
        injured.injured = 1
        const data = save(injured)
        applyCasualties(data, [fought(injured, 5)], "goblins")
        expect(injured.injured).toBe(0)
    })

    it("kills fallen heroes after the introduction and keeps their equipment", () => {
        const fallen = character("a"), standing = character("b")
        fallen.equipment.weapon = "rustySword"
        const data = save(fallen, standing)
        const lines = applyCasualties(data, [fought(fallen, 0), fought(standing, 5)], "bandits")
        expect(data.roster).toEqual([standing])
        expect(data.inventory).toEqual(["rustySword"])
        expect(data.lastTeam).toEqual(["b"])
        expect(data.memorial).toEqual([{ name: "hero", level: 3, levelTitle: "bandits", memories: 2 }])
        expect(lines).toHaveLength(1)
    })

    it("lets the team recover when every hero is injured", () => {
        const first = character("a"), second = character("b")
        const data = save(first, second)
        applyCasualties(data, [fought(first, 0), fought(second, 0)], "goblins")
        expect(first.injured).toBe(0)
        expect(second.injured).toBe(0)
    })
})

describe("applyMastery", () => {
    it("ranks up the skills a hero used in combat", () => {
        const character = { id: "a", entity: "hero", skills: { standFirm: { rank: 1, from: "farmer", mastery: 4 } } } as unknown as Parameters<typeof addExperience>[0]
        const save = { roster: [character] } as unknown as Parameters<typeof applyMastery>[0]
        const hero = { character, skillUses: { standFirm: 7 } } as unknown as Parameters<typeof applyMastery>[1][number]
        expect(applyMastery(save, [hero])).toEqual(["hero: Stand Firm reached rank 2!"])
        expect(character.skills.standFirm).toEqual({ rank: 2, from: "farmer", mastery: 1 })
    })
})

describe("experienceShare", () => {
    it("gives full XP up to 1 level above the recommended level, then 25% less per level, at least 10%", () => {
        expect(experienceShare(3, 2)).toBe(1)
        expect(experienceShare(4, 2)).toBe(0.75)
        expect(experienceShare(5, 2)).toBe(0.5)
        expect(experienceShare(7, 2)).toBe(0.1)
        expect(experienceShare(1, 6)).toBe(1)
        expect(experienceShare(20)).toBe(1)
    })
})

describe("applyMvp", () => {
    type Hero = Parameters<typeof applyMvp>[1][number]

    function hero(id: string, damageDealt: number, healingDone: number, skillUses: Record<string, number> = {}, healt = 5) {
        const character = { id, entity: id, skills: { standFirm: { rank: 1, from: "farmer", mastery: 9 } } }
        return { character, damageDealt, healingDone, skillUses, healt } as unknown as Hero
    }

    it("picks the hero with the most damage and healing together", () => {
        const fighter = hero("fighter", 6, 0)
        const healer = hero("healer", 2, 5)
        expect(combatMvp([fighter, healer])).toBe(healer)
        expect(combatMvp([hero("idle", 0, 0)])).toBeUndefined()
    })

    it("only picks a hero still alive at the end", () => {
        const survivor = hero("survivor", 3, 0)
        expect(combatMvp([hero("fallen", 9, 0, {}, 0), survivor])).toBe(survivor)
    })

    it("gives mastery on each skill the MVP used", () => {
        const mvp = hero("healer", 1, 4, { standFirm: 1 })
        const save = { roster: [mvp.character] } as unknown as Parameters<typeof applyMvp>[0]
        expect(applyMvp(save, [mvp, hero("other", 2, 0)])).toEqual(["healer is the MVP (1 damage, 4 healing): +" + mvpMastery + " mastery on each skill used", "healer: Stand Firm reached rank 2!"])
    })
})

describe("applyAwakening", () => {
    type Hero = Parameters<typeof applyAwakening>[1][number]

    function hero(healt: number, lowestHealt: number, championKill = false) {
        const character = { id: "a", entity: "hero", equippedSkills: ["standFirm", "heavyChop"], skills: { standFirm: { rank: 3, from: "farmer", mastery: 0 }, heavyChop: { rank: 1, from: "farmer", mastery: 0 } } }
        return { character, healt, lowestHealt, championKill, skillUses: { standFirm: 2, heavyChop: 5 } } as unknown as Hero
    }

    it("gives a chance to awaken the most used skill when surviving at 1 or 2 HP or striking down the champion", () => {
        expect(awakeningTriggers(hero(4, 2))).toEqual(["survived at 2 HP"])
        expect(awakeningTriggers(hero(4, 3))).toEqual([])
        expect(awakeningTriggers(hero(0, 0))).toEqual([])
        expect(awakeningTriggers(hero(4, 9, true))).toEqual(["struck down the champion"])
    })

    it("awakens the most used equipped skill on a successful roll", () => {
        const survivor = hero(3, 1)
        const save = { roster: [survivor.character] } as unknown as Parameters<typeof applyAwakening>[0]
        awakeningRoll.next = () => 0.1
        expect(applyAwakening(save, [survivor])).toEqual(["hero survived at 1 HP: Heavy Chop has awakened!"])
        expect(survivor.character.skills.heavyChop.awakened).toBe(true)
        awakeningRoll.next = () => 0.9
        expect(applyAwakening(save, [hero(3, 1)])).toEqual([])
        awakeningRoll.next = () => Math.random()
    })

    it("always awakens a skill whose own condition was met", () => {
        const character = { id: "m", entity: "mage", equippedSkills: ["fireball"], skills: { fireball: { rank: 1, from: "elementalist", mastery: 0 } } }
        const mage = { character, healt: 9, lowestHealt: 9, championKill: false, skillUses: { fireball: 5 }, skillRecords: { fireball: { kills: 5, mostAffected: 2, healing: 0 } } } as unknown as Hero
        const save = { roster: [character] } as unknown as Parameters<typeof applyAwakening>[0]
        awakeningRoll.next = () => 0.9
        expect(applyAwakening(save, [mage])).toEqual(["mage managed to defeat 5 enemies with it in one combat: Fireball has awakened!"])
        expect(character.skills.fireball).toMatchObject({ awakened: true })
        awakeningRoll.next = () => Math.random()
    })
})

describe("applyMaterials", () => {
    it("adds the materials of a boss level and lists them", () => {
        const data = { resources: emptyResources() } as Parameters<typeof applyMaterials>[0]
        expect(applyMaterials(data, "champion")).toEqual(["Materials found: 2 Mythril, 1 Gabounathium"])
        expect(data.resources.mythril).toBe(2)
        expect(data.resources.gabounathium).toBe(1)
        expect(applyMaterials(data, "goblins")).toEqual([])
        expect(data.resources.mythril).toBe(2)
    })
})
