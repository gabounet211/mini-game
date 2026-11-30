import { beforeEach, describe, expect, it } from "vitest"
import { Object3D } from "three"
import { Grid } from "./grid"
import { concentrationBreakEvent, concentrationRoll, Piece, PieceConfig } from "./piece"
import { createCharacter } from "./character"
import { allyBonus, areaAction, canUse, critRoll, cure, healing, hybridAttack, magicalAttack, physicalAttack, spendAction, statusAction, tauntAction, willpowerBoost, willpowerDrain } from "./action"
import { Game } from "./game"

function piece(player: boolean, characterClass?: string) {
    const config: PieceConfig = { obj: new Object3D(), name: "test", offset: 0, rarity: "common", actions: [] }
    const character = createCharacter("test", "common")
    character.characterClass = characterClass
    character.stats = { strength: 4, resistance: 1, constitution: 10, willpower: 3, knowledge: 1, intelligence: 1, dexterity: 4, perception: 1 }
    return new Piece(config, character, player)
}

function setup(pieces: [x: number, y: number, piece: Piece][]) {
    const grid = Object.create(Grid.prototype) as Grid
    const cells: Record<string, true | Piece> = {}
    for (let x = 0; x < 6; x++)
        for (let y = 0; y < 6; y++)
            cells[x + ',' + y] = true
    for (const [x, y, piece] of pieces)
        cells[x + ',' + y] = piece
    Object.assign(grid, { cells })
    return { gameLogic: { grid } } as unknown as Game
}

beforeEach(() => {
    critRoll.next = () => 1
    concentrationRoll.next = () => 1
    concentrationBreakEvent.notify = () => {}
})

describe("allyBonus", () => {
    it("adds 1 damage to allies of a living skald", () => {
        const fighter = piece(true)
        const bard = piece(true, "skald")
        const enemy = piece(false)
        const game = setup([[0, 0, fighter], [5, 5, bard], [0, 1, enemy]])
        expect(allyBonus(game, fighter)).toBe(1)
        const before = enemy.healt
        physicalAttack("strike", 1, 1).action(game, enemy, fighter)
        expect(before - enemy.healt).toBe(1 + 2 + 1)
    })

    it("does not boost the bard itself, enemies, or anyone once the bard is dead", () => {
        const fighter = piece(true)
        const bard = piece(true, "skald")
        const enemy = piece(false)
        const game = setup([[0, 0, fighter], [5, 5, bard], [0, 1, enemy]])
        expect(allyBonus(game, bard)).toBe(0)
        expect(allyBonus(game, enemy)).toBe(0)
        bard.healt = 0
        expect(allyBonus(game, fighter)).toBe(0)
    })

    it("does not stack with two skalds", () => {
        const fighter = piece(true)
        const game = setup([[0, 0, fighter], [5, 5, piece(true, "skald")], [5, 4, piece(true, "skald")]])
        expect(allyBonus(game, fighter)).toBe(1)
    })

    it("is not given by a bard", () => {
        const fighter = piece(true)
        const game = setup([[0, 0, fighter], [5, 5, piece(true, "bard")]])
        expect(allyBonus(game, fighter)).toBe(0)
    })
})

describe("willpowerDrain", () => {
    function bardWith(willpower: number) {
        const bard = piece(true, "bard")
        bard.stats.willpower = willpower
        return bard
    }

    function enemyWith(willpower: number) {
        const enemy = piece(false)
        enemy.baseStats.willpower = willpower
        enemy.refreshStats()
        return enemy
    }

    it("lowers the target's willpower by the bard's willpower / 3, and its AP with it", () => {
        const enemy = enemyWith(9)
        const maxBefore = enemy.maxActionPoints
        willpowerDrain("dissonantChord", 2, 2).action(setup([]), enemy, bardWith(9))
        expect(enemy.stats.willpower).toBe(6)
        expect(enemy.maxActionPoints).toBe(maxBefore - 1)
    })

    it("gives the AP of a willpower boost right away, in the turn it is cast", () => {
        const ally = enemyWith(5)
        ally.player = true
        ally.actionPoints = 0
        const before = ally.maxActionPoints
        willpowerBoost("inspireChord", 2, 3).action(setup([]), ally, bardWith(12))
        expect(ally.maxActionPoints).toBe(before + 1)
        expect(ally.actionPoints).toBe(1)
    })

    it("gives no AP to a stunned ally", () => {
        const ally = enemyWith(5)
        ally.player = true
        ally.addEffect({ kind: "stun", amount: 0, turns: 1 }, true)
        ally.actionPoints = 0
        willpowerBoost("inspireChord", 2, 3).action(setup([]), ally, bardWith(12))
        expect(ally.actionPoints).toBe(0)
    })

    it("lasts 2 of the target's turns, then restores everything", () => {
        const enemy = enemyWith(9)
        willpowerDrain("dissonantChord", 2, 2).action(setup([]), enemy, bardWith(6))
        expect(enemy.stats.willpower).toBe(7)
        enemy.endOwnTurn()
        expect(enemy.stats.willpower).toBe(7)
        enemy.endOwnTurn()
        expect(enemy.stats.willpower).toBe(9)
        expect(enemy.effects).toEqual([])
    })

    it("does not stack: casting again only refreshes the duration", () => {
        const enemy = enemyWith(9)
        const chord = willpowerDrain("dissonantChord", 2, 2)
        chord.action(setup([]), enemy, bardWith(6))
        enemy.endOwnTurn()
        chord.action(setup([]), enemy, bardWith(6))
        expect(enemy.stats.willpower).toBe(7)
        expect(enemy.effects[0].turns).toBe(2)
    })

    it("deals no damage and drains at least 1", () => {
        const enemy = piece(false)
        const before = enemy.healt
        willpowerDrain("dissonantChord", 2, 2).action(setup([]), enemy, bardWith(1))
        expect(enemy.healt).toBe(before)
        expect(enemy.effectAmount("willpowerDown")).toBe(1)
    })
})

describe("status effects", () => {
    it("stuns the target for its next turn", () => {
        const fighter = piece(true)
        const enemy = piece(false)
        physicalAttack("bash", 2, 1, {}, () => ({ kind: "stun", amount: 0, turns: 1 })).action(setup([]), enemy, fighter)
        enemy.startOwnTurn(0)
        expect(enemy.actionPoints).toBe(0)
        expect(enemy.movePoints).toBe(0)
        enemy.endOwnTurn()
        enemy.startOwnTurn(0)
        expect(enemy.actionPoints).toBe(enemy.maxActionPoints)
    })

    it("burns for 2 magic damage and poisons for 1 damage that ignores resistance", () => {
        const enemy = piece(false)
        enemy.baseStats.resistance = 9
        enemy.refreshStats()
        enemy.addEffect({ kind: "burn", amount: 0, turns: 2 }, true)
        enemy.addEffect({ kind: "poison", amount: 0, turns: 2 }, true)
        const before = enemy.healt
        enemy.startOwnTurn(0)
        expect(before - enemy.healt).toBe(3)
    })

    it("slows and roots movement", () => {
        const enemy = piece(false)
        enemy.addEffect({ kind: "slow", amount: 1, turns: 1 }, true)
        enemy.startOwnTurn(0)
        expect(enemy.movePoints).toBe(enemy.moveRange - 1)
        enemy.addEffect({ kind: "root", amount: 0, turns: 1 }, true)
        enemy.startOwnTurn(0)
        expect(enemy.movePoints).toBe(0)
    })

    it("keeps a buff cast on the caster's own turn through the next enemy turn", () => {
        const guard = piece(true)
        const guardUp = statusAction("guardUp", 2, 0, {}, "self", () => ({ kind: "resistanceUp", amount: 2, turns: 1 }))
        guardUp.action(setup([]), undefined, guard)
        expect(guard.stats.resistance).toBe(3)
        guard.endOwnTurn()
        expect(guard.stats.resistance).toBe(3)
        guard.endOwnTurn()
        expect(guard.stats.resistance).toBe(1)
    })

    it("lets an immune hero ignore hostile effects, and cure removes harmful ones", () => {
        const duelist = piece(true)
        duelist.addEffect({ kind: "immune", amount: 0, turns: 1 }, false)
        expect(duelist.addEffect({ kind: "stun", amount: 0, turns: 1 }, true)).toBe(false)
        const ally = piece(true)
        ally.addEffect({ kind: "poison", amount: 0, turns: 2 }, true)
        ally.addEffect({ kind: "damageUp", amount: 1, turns: 2 }, false)
        cure("cureTouch", 2, 2).action(setup([]), ally, piece(true))
        expect(ally.effects.map(effect => effect.kind)).toEqual(["damageUp"])
    })

    it("adds damageUp to the user's attacks", () => {
        const fighter = piece(true)
        const enemy = piece(false)
        fighter.addEffect({ kind: "damageUp", amount: 1, turns: 2 }, false)
        const before = enemy.healt
        physicalAttack("strike", 1, 1).action(setup([]), enemy, fighter)
        expect(before - enemy.healt).toBe(1 + 2 + 1)
    })
})

describe("concentration and cooldowns", () => {
    it("needs enough concentration and spends it", () => {
        const mage = piece(true)
        const bolt = magicalAttack("bolt", 1, 3, { concentration: 3 })
        expect(mage.concentration).toBe(4)
        expect(canUse(mage, bolt)).toBe(true)
        spendAction(mage, bolt)
        expect(mage.concentration).toBe(1)
        expect(canUse(mage, bolt)).toBe(false)
    })

    it("blocks an action for its cooldown, counted in the user's own turns", () => {
        const fighter = piece(true)
        const bash = physicalAttack("bash", 1, 1, { cooldown: 2 })
        spendAction(fighter, bash)
        fighter.endOwnTurn()
        fighter.actionPoints = fighter.maxActionPoints
        expect(canUse(fighter, bash)).toBe(false)
        fighter.endOwnTurn()
        expect(canUse(fighter, bash)).toBe(false)
        fighter.endOwnTurn()
        expect(canUse(fighter, bash)).toBe(true)
    })

    it("deals physical and magic damage with a hybrid attack", () => {
        const user = piece(true)
        const enemy = piece(false)
        const before = enemy.healt
        hybridAttack("spellStrike", 2, 1).action(setup([]), enemy, user)
        expect(before - enemy.healt).toBe(3 + 3)
    })

    it("can break the concentration of a caster hit by an enemy, less often with high willpower", () => {
        const mage = piece(true)
        const enemy = piece(false)
        mage.usesConcentration = true
        concentrationRoll.next = () => 0.34
        physicalAttack("strike", 1, 1).action(setup([]), mage, enemy)
        expect(mage.concentration).toBe(2)
        concentrationRoll.next = () => 0.36
        physicalAttack("strike", 1, 1).action(setup([]), mage, enemy)
        expect(mage.concentration).toBe(2)
        mage.stats.willpower = 10
        mage.concentration = 4
        concentrationRoll.next = () => 0
        physicalAttack("strike", 1, 1).action(setup([]), mage, enemy)
        expect(mage.concentration).toBe(4)
    })

    it("does not break concentration on burn, poison, reactions or an ally's hit", () => {
        const mage = piece(true)
        const ally = piece(true)
        const enemy = piece(false)
        mage.usesConcentration = true
        concentrationRoll.next = () => 0
        mage.takeDamage(2, "magic", enemy, false)
        physicalAttack("strike", 1, 1).action(setup([]), mage, ally)
        expect(mage.concentration).toBe(4)
    })

    it("tells the game how much concentration was lost", () => {
        const mage = piece(true)
        const enemy = piece(false)
        mage.usesConcentration = true
        mage.concentration = 1
        const losses: number[] = []
        concentrationBreakEvent.notify = (_piece, lost) => losses.push(lost)
        concentrationRoll.next = () => 0
        physicalAttack("strike", 1, 1).action(setup([]), mage, enemy)
        physicalAttack("strike", 1, 1).action(setup([]), mage, enemy)
        expect(mage.concentration).toBe(0)
        expect(losses).toEqual([1])
    })
})

describe("critical hits and reactions", () => {
    it("doubles the damage on a critical hit, more likely with perception and headShot", () => {
        const user = piece(true)
        const enemy = piece(false)
        critRoll.next = () => 0.02
        let before = enemy.healt
        physicalAttack("strike", 1, 1).action(setup([]), enemy, user)
        expect(before - enemy.healt).toBe(6)
        critRoll.next = () => 0.2
        before = enemy.healt
        physicalAttack("strike", 1, 1).action(setup([]), enemy, user)
        expect(before - enemy.healt).toBe(3)
        before = enemy.healt
        physicalAttack("headShot", 3, 5, { bonusDamage: 2, bonusCrit: 0.3 }).action(setup([]), enemy, user)
        expect(before - enemy.healt).toBe(10)
    })

    it("makes the protector take the damage instead of the protected ally", () => {
        const guard = piece(true)
        const ally = piece(true)
        const enemy = piece(false)
        statusAction("protect", 3, 2, {}, "ally", user => ({ kind: "protected", amount: 0, turns: 1, source: user })).action(setup([]), ally, guard)
        const allyBefore = ally.healt, guardBefore = guard.healt
        physicalAttack("strike", 1, 1).action(setup([]), ally, enemy)
        expect(ally.healt).toBe(allyBefore)
        expect(guard.healt).toBe(guardBefore - 3)
    })

    it("hits back a melee attacker while riposte is active, but not a ranged one", () => {
        const duelist = piece(true)
        const melee = piece(false)
        const archer = piece(false)
        const game = setup([[2, 2, duelist], [2, 3, melee], [2, 5, archer]])
        duelist.addEffect({ kind: "riposte", amount: 0, turns: 1 }, false)
        const meleeBefore = melee.healt, archerBefore = archer.healt
        physicalAttack("strike", 1, 1).action(game, duelist, melee)
        physicalAttack("shot", 1, 3).action(game, duelist, archer)
        expect(meleeBefore - melee.healt).toBe(3)
        expect(archer.healt).toBe(archerBefore)
    })

    it("adds the riposte effect's amount to the counter", () => {
        const gladiator = piece(true)
        const melee = piece(false)
        const game = setup([[2, 2, gladiator], [2, 3, melee]])
        gladiator.addEffect({ kind: "riposte", amount: 1, turns: 1 }, false)
        const before = melee.healt
        physicalAttack("strike", 1, 1).action(game, gladiator, melee)
        expect(before - melee.healt).toBe(4)
    })

    it("taunts the enemies around the caster", () => {
        const guard = piece(true)
        const near = piece(false)
        const far = piece(false)
        const game = setup([[0, 0, guard], [2, 1, near], [5, 5, far]])
        tauntAction("taunt", 2, 3, {}, 2).action(game, undefined, guard)
        expect(near.effects[0]).toMatchObject({ kind: "taunt", source: guard, turns: 2 })
        expect(far.hasEffect("taunt")).toBe(false)
    })
})

describe("legendary skill bricks", () => {
    it("hits every enemy around the user with a self-centered area", () => {
        const berserker = piece(true)
        const ally = piece(true)
        const near = piece(false)
        const far = piece(false)
        const game = setup([[2, 2, berserker], [2, 3, ally], [1, 2, near], [4, 4, far]])
        const whirlwind = areaAction("whirlwind", 3, 0, {}, { shape: { kind: "radius", size: 1 }, damage: "physical" })
        expect(whirlwind.needsTarget).toBe(false)
        const allyBefore = ally.healt, nearBefore = near.healt, farBefore = far.healt
        whirlwind.action(game, undefined, berserker)
        expect(nearBefore - near.healt).toBe(3)
        expect(ally.healt).toBe(allyBefore)
        expect(far.healt).toBe(farBefore)
    })

    it("heals with a bonus and applies an effect to the ally", () => {
        const saint = piece(true)
        const ally = piece(true)
        ally.healt -= 8
        const before = ally.healt
        healing("divineIntervention", 3, 4, {}, 1, () => ({ kind: "immune", amount: 0, turns: 2 })).action(setup([]), ally, saint)
        expect(ally.healt - before).toBe(2 + 1 + 1)
        expect(ally.hasEffect("immune")).toBe(true)
    })
})

describe("undead", () => {
    function undead() {
        const config: PieceConfig = { obj: new Object3D(), name: "Zombie", offset: 0, rarity: "common", actions: [], undead: true, moveRange: 2 }
        const character = createCharacter("test", "common")
        character.stats = { strength: 4, resistance: 0, constitution: 10, willpower: 3, knowledge: 1, intelligence: 1, dexterity: 8, perception: 1 }
        return new Piece(config, character, false)
    }

    it("keeps the move range of its config", () => {
        expect(undead().moveRange).toBe(2)
    })

    it("ignores willpower loss, since the dead have no doubt", () => {
        const zombie = undead()
        expect(zombie.addEffect({ kind: "willpowerDown", amount: 2, turns: 2 }, true)).toBe(false)
        expect(zombie.hasEffect("willpowerDown")).toBe(false)
    })

    it("takes 2 more damage from an exorcist", () => {
        const zombie = undead()
        const exorcist = piece(true, "exorcist")
        const before = zombie.healt
        zombie.takeDamage(3, "magic", exorcist)
        expect(before - zombie.healt).toBe(5)
        zombie.takeDamage(3, "magic", piece(true))
        expect(before - zombie.healt).toBe(8)
    })
})
