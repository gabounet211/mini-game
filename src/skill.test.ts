import { describe, expect, it, vi } from "vitest"
import { createCharacter } from "./character"
import { applyClassChange, canWield } from "./characterClass"

vi.mock("./gltf", () => ({ levels: { keys: () => [], getLevel: () => ({}) } }))

const { addExperience } = await import("./rewards")
import { addMastery, baseSkill, equippedActions, weaponAction, weaponReplaces, learnSkill, masteryToRank, migrateMastery, pruneSkills, rankedAction, skillAction, skillSlots, toggleEquipped } from "./skill"
import { physicalAttack, spendAction } from "./action"

function hero(characterClass: string, skillPoints = 0) {
    const character = createCharacter("hero", "rare", characterClass)
    character.skillPoints = skillPoints
    return character
}

describe("skills", () => {
    it("starts with the class basic attack and its first skill, both equipped", () => {
        const tracker = hero("tracker")
        expect(Object.keys(tracker.skills)).toEqual(["aimedShot", "knifeStrike"])
        expect(tracker.equippedSkills).toEqual(["aimedShot", "knifeStrike"])
        expect(tracker.skillPoints).toBe(0)
    })

    it("gives one skill point per level", () => {
        const tracker = hero("tracker")
        addExperience(tracker, 10 + 20)
        expect(tracker.skillPoints).toBe(2)
    })

    it("learns a class skill for 1 point and equips it while a slot is free", () => {
        const tracker = hero("tracker")
        expect(learnSkill(tracker, "legShot")).toBe(false)
        tracker.skillPoints = 1
        expect(learnSkill(tracker, "legShot")).toBe(true)
        expect(tracker.skillPoints).toBe(0)
        expect(tracker.equippedSkills).toEqual(["aimedShot", "knifeStrike", "legShot"])
    })

    it("limits equipped skills by tier", () => {
        const farmer = hero("farmer")
        expect(skillSlots(farmer)).toBe(2)
        const tracker = hero("tracker", 1)
        learnSkill(tracker, "legShot")
        expect(skillSlots(tracker)).toBe(3)
        toggleEquipped(tracker, "knifeStrike")
        expect(tracker.equippedSkills).toEqual(["aimedShot", "legShot"])
        toggleEquipped(tracker, "knifeStrike")
        expect(tracker.equippedSkills).toEqual(["aimedShot", "legShot", "knifeStrike"])
    })

    it("ranks up after 10 then 25 uses, with generic bonuses when a skill has no rank versions", () => {
        const duelist = hero("duelist", 3)
        duelist.skills.rapierSweep = { rank: 1, from: "duelist", mastery: 0 }
        expect(addMastery(duelist, "rapierSweep", 9)).toBe(0)
        expect(addMastery(duelist, "rapierSweep", 1)).toBe(1)
        expect(duelist.skills.rapierSweep).toEqual({ rank: 2, from: "duelist", mastery: 0 })
        expect(duelist.skillPoints).toBe(3)
        expect(skillAction(duelist, "rapierSweep")!.bonusDamage).toBe(1)
        expect(addMastery(duelist, "rapierSweep", 30)).toBe(1)
        expect(duelist.skills.rapierSweep).toEqual({ rank: 3, from: "duelist", mastery: 0 })
        expect(skillAction(duelist, "rapierSweep")!.bonusDamage).toBe(2)
        expect(addMastery(duelist, "rapierSweep", 50)).toBe(0)
        expect(rankedAction(physicalAttack("strike", 1, 1, { cooldown: 2 }), 3).cooldown).toBe(1)
    })

    it("keeps skills on a class change, upgrading those the new class shares and swapping the basic attack", () => {
        const tracker = hero("tracker", 1)
        learnSkill(tracker, "legShot")
        tracker.skills.legShot.rank = 2
        tracker.level = 6
        tracker.championsDefeated = ["chapter1"]
        expect(applyClassChange(tracker, "sharpshooter", [])).toBe(true)
        expect(tracker.skills.legShot).toEqual({ rank: 2, from: "sharpshooter", mastery: 0 })
        expect(tracker.skills.knifeStrike.from).toBe("tracker")
        expect(tracker.equippedSkills).toEqual(["piercingShot", "knifeStrike", "legShot"])
        expect(skillAction(tracker, "legShot")!.cooldown).toBe(2)
        expect(equippedActions(tracker).map(action => action.name)).toEqual(["piercingShot", "knifeStrike", "legShot"])
    })

    it("uses a skill's own rank versions when it has them", () => {
        const farmer = hero("farmer", 3)
        expect(Object.keys(farmer.skills)).toEqual(["pitchforkStrike", "standFirm"])
        addMastery(farmer, "standFirm", masteryToRank[2])
        expect(skillAction(farmer, "standFirm")!.cooldown).toBe(2)
        addMastery(farmer, "standFirm", masteryToRank[3])
        expect(skillAction(farmer, "standFirm")!.cooldown).toBe(1)
        const hunter = hero("hunter", 3)
        learnSkill(hunter, "snare")
        addMastery(hunter, "snare", masteryToRank[2])
        expect(skillAction(hunter, "snare")!.range).toBe(4)
    })

    it("evolves a legendary's skills to the tier 5 versions at the same rank", () => {
        const cleric = createCharacter("hero", "legendary", "cleric")
        cleric.skillPoints = 2
        learnSkill(cleric, "holyWard")
        addMastery(cleric, "holyWard", masteryToRank[2])
        cleric.level = 6
        cleric.championsDefeated = ["chapter1"]
        const inventory = ["holyRelic"]
        expect(applyClassChange(cleric, "saint", inventory)).toBe(true)
        expect(cleric.skills.holyWard).toEqual({ rank: 2, from: "saint", mastery: 0 })
        expect(skillAction(cleric, "holyWard")!.range).toBe(4)
        expect(skillSlots(cleric)).toBe(5)
        expect(inventory).toEqual([])
    })

    it("removes skills that no longer exist and gives their points back", () => {
        const elementalist = createCharacter("hero", "legendary", "elementalist")
        elementalist.skills = { staffStrike: { rank: 1, from: "elementalist" }, elementalBlast: { rank: 3, from: "elementalist" } }
        elementalist.equippedSkills = ["staffStrike", "elementalBlast"]
        elementalist.skillPoints = 0
        migrateMastery(elementalist)
        pruneSkills(elementalist)
        expect(Object.keys(elementalist.skills)).toEqual(["staffStrike"])
        expect(elementalist.equippedSkills).toEqual(["staffStrike"])
        expect(elementalist.skillPoints).toBe(1 + 1 + 2)
    })

    it("gives back the points spent on ranks before mastery, once", () => {
        const scholar = hero("scholar", 0)
        scholar.skills.bookSmack = { rank: 3, from: "scholar" }
        migrateMastery(scholar)
        expect(scholar.skillPoints).toBe(1 + 2)
        expect(scholar.skills.bookSmack).toEqual({ rank: 3, from: "scholar", mastery: 0 })
        migrateMastery(scholar)
        expect(scholar.skillPoints).toBe(1 + 2)
    })

    it("treats an awakened skill as one rank higher, up to rank 4", () => {
        expect(rankedAction(physicalAttack("chop", 1, 3), 4).bonusDamage).toBe(3)
        const tracker = hero("tracker")
        tracker.skills.aimedShot.awakened = true
        expect(skillAction(tracker, "aimedShot")).toEqual(rankedAction(baseSkill(tracker, "aimedShot")!, 2))
        tracker.skills.aimedShot.rank = 3
        expect(skillAction(tracker, "aimedShot")!.bonusDamage).toBe((rankedAction(baseSkill(tracker, "aimedShot")!, 3).bonusDamage ?? 0) + 1)
    })
})

describe("weapon attacks", () => {
    it("replaces the class basic attack with the weapon's attack, at the basic attack's rank", () => {
        const soldier = hero("soldier")
        expect(equippedActions(soldier)[0].name).toBe("swordStrike")
        soldier.equipment.weapon = "longbow"
        const bowShot = equippedActions(soldier)[0]
        expect(bowShot).toMatchObject({ name: "bowShot", range: 5, masteryOf: "swordStrike", info: { damage: "physical" } })
        soldier.skills.swordStrike.rank = 3
        expect(weaponAction(soldier)!.bonusDamage).toBe(rankedAction(physicalAttack("bowShot", 1, 5), 3).bonusDamage)
        soldier.equipment.weapon = "runedStaff"
        expect(weaponAction(soldier)).toMatchObject({ name: "staffBolt", range: 4, info: { damage: "magic" } })
        soldier.equipment.weapon = "leatherArmor"
        expect(weaponAction(soldier)).toBeUndefined()
    })

    it("keeps the class basic attack's bonuses and the longer range", () => {
        const archmage = hero("archmage")
        archmage.equipment.weapon = "oakStaff"
        expect(weaponAction(archmage)).toMatchObject({ name: "staffBolt", range: 5, bonusDamage: 1, info: { damage: "magic" } })
        const assassin = hero("assassin")
        assassin.equipment.weapon = "rustySword"
        expect(weaponAction(assassin)).toMatchObject({ name: "swordSlash", range: 1, bonusCrit: 0.2 })
    })

    it("counts the weapon attack's uses for the basic attack's mastery", () => {
        const piece = { actionPoints: 3, concentration: 0, skillUses: {}, cooldowns: new Map() } as unknown as Parameters<typeof spendAction>[0]
        spendAction(piece, { ...physicalAttack("bowShot", 1, 4), masteryOf: "swordStrike" })
        expect(piece.skillUses).toEqual({ swordStrike: 1 })
    })

    it("only uses a weapon the class can carry; commons carry every weapon", () => {
        const elementalist = hero("elementalist")
        expect(canWield(elementalist, "rustySword")).toBe(false)
        expect(canWield(elementalist, "oakStaff")).toBe(true)
        expect(canWield(elementalist, "leatherArmor")).toBe(true)
        elementalist.equipment.weapon = "rustySword+1"
        expect(weaponAction(elementalist)).toBeUndefined()
        expect(weaponReplaces(elementalist)).toBeUndefined()
        const farmer = hero("farmer")
        expect(["rustySword", "huntingBow", "oakStaff"].every(key => canWield(farmer, key))).toBe(true)
    })

    it("puts back a weapon the new class cannot carry after a class change", () => {
        const scout = hero("scout")
        scout.equipment.weapon = "huntingBow"
        scout.championsDefeated = ["chapter1"]
        const inventory: string[] = []
        applyClassChange(scout, "elementalist", inventory)
        expect(scout.equipment.weapon).toBeUndefined()
        expect(inventory).toEqual(["huntingBow"])
    })
})
