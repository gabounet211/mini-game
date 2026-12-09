import { beforeEach, describe, expect, it, vi } from "vitest"
import { Object3D } from "three"
import { Grid } from "./grid"
import { concentrationBreakEvent, concentrationRoll, Piece, PieceConfig } from "./piece"
import { createCharacter } from "./character"
import { characterClasses } from "./characterClass"
import { Action, critRoll } from "./action"
import { Game } from "./game"
import { awakenedAction } from "./skill"
import { burningGroundTurns, conditionMet, conditionText, consecrateHealing, hindranceTurns, knockoutTurns, lastingTurns, secondWindResistance, tauntResistance } from "./awakening"

function piece(player: boolean) {
    const config: PieceConfig = { obj: new Object3D(), name: "test", offset: 0, rarity: "common", actions: [] }
    const character = createCharacter("test", "common")
    character.stats = { strength: 4, resistance: 1, constitution: 10, willpower: 4, knowledge: 1, intelligence: 1, dexterity: 4, perception: 1 }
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
    const addGroundZone = vi.fn()
    return { game: { gameLogic: { grid, addGroundZone } } as unknown as Game, addGroundZone }
}

function awakened(classKey: string, name: string): Action {
    const action = characterClasses[classKey].actions.find(action => action.name === name)!
    return awakenedAction(action, 1, true)
}

beforeEach(() => {
    critRoll.next = () => 0.99
    concentrationRoll.next = () => 1
    concentrationBreakEvent.notify = () => {}
})

describe("awakened signature skills", () => {
    it("gives an awakened version to the signature skills of their classes", () => {
        const signatures: [string, string][] = [["elementalist", "fireball"], ["archmage", "fireball"], ["cleric", "divineHealing"], ["saint", "divineHealing"], ["berserker", "whirlwind"], ["ravager", "whirlwind"], ["sharpshooter", "headShot"], ["marksman", "headShot"], ["guard", "taunt"], ["shieldbearer", "taunt"], ["bard", "inspireChord"], ["healer", "healingTouch"], ["brawler", "uppercut"], ["exorcist", "banish"], ["knight", "lanceCharge"], ["assassin", "assassinate"], ["sage", "timeSlow"], ["archmage", "timeSlow"], ["scholar", "enchant"], ["alchemist", "poisonSplash"], ["duelist", "fleche"], ["mercenary", "bulletShower"], ["warden", "wardenHindrance"], ["mageblade", "spellStrike"], ["spellblade", "spellStrike"], ["skald", "warChant"], ["paladin", "consecrate"], ["warlord", "battleOrder"], ["juggernaut", "groundSlam"], ["ranger", "multiShot"], ["inquisitor", "judgment"], ["gladiator", "netThrow"], ["beastmaster", "terrify"], ["spellblade", "arcaneBurst"], ["runesmith", "forgeRune"]]
        for (const [classKey, name] of signatures)
            expect(awakened(classKey, name).info?.awakening).toBeTruthy()
        expect(awakened("lumberjack", "heavyChop").info?.awakening).toBeUndefined()
    })

    it("fireball leaves the ground burning", () => {
        const mage = piece(true), enemy = piece(false)
        const { game, addGroundZone } = setup([[0, 0, mage], [3, 3, enemy]])
        awakened("elementalist", "fireball").action(game, enemy, mage)
        expect(addGroundZone).toHaveBeenCalledWith(expect.objectContaining({ player: true, turns: burningGroundTurns, effect: expect.objectContaining({ kind: "burn" }) }))
        expect(addGroundZone.mock.calls[0][0].cells).toHaveLength(5)
    })

    it("divine healing cures the ally and heals its neighbours for half", () => {
        const cleric = piece(true), ally = piece(true), neighbour = piece(true), enemy = piece(false)
        const { game } = setup([[0, 0, cleric], [2, 2, ally], [2, 3, neighbour], [3, 2, enemy]])
        ally.healt = 1
        neighbour.healt = 1
        enemy.healt = 1
        ally.addEffect({ kind: "poison", amount: 0, turns: 2 }, true)
        awakened("cleric", "divineHealing").action(game, ally, cleric)
        expect(ally.healt).toBe(1 + 2 + 2)
        expect(ally.hasEffect("poison")).toBe(false)
        expect(neighbour.healt).toBe(1 + 2)
        expect(enemy.healt).toBe(1)
    })

    it("whirlwind gives back 1 HP per enemy hit", () => {
        const berserker = piece(true)
        const { game } = setup([[2, 2, berserker], [2, 3, piece(false)], [3, 2, piece(false)], [1, 2, piece(true)]])
        berserker.healt = 3
        awakened("berserker", "whirlwind").action(game, undefined, berserker)
        expect(berserker.healt).toBe(5)
    })

    it("head shot is always a critical hit", () => {
        const shooter = piece(true), enemy = piece(false)
        const { game } = setup([[0, 0, shooter], [0, 4, enemy]])
        const before = enemy.healt
        const headShot = awakened("sharpshooter", "headShot")
        headShot.action(game, enemy, shooter)
        expect(before - enemy.healt).toBe((3 + (headShot.bonusDamage ?? 0)) * 2)
    })

    it("taunt also gives the caster resistance", () => {
        const guard = piece(true), enemy = piece(false)
        const { game } = setup([[2, 2, guard], [2, 3, enemy]])
        awakened("guard", "taunt").action(game, undefined, guard)
        expect(enemy.hasEffect("taunt")).toBe(true)
        expect(guard.effectAmount("resistanceUp")).toBe(tauntResistance)
    })

    it("inspire chord reaches every ally within 2 cells of the target", () => {
        const bard = piece(true), ally = piece(true), near = piece(true), far = piece(true), enemy = piece(false)
        const { game } = setup([[0, 0, bard], [2, 2, ally], [2, 4, near], [5, 5, far], [3, 2, enemy]])
        awakened("bard", "inspireChord").action(game, ally, bard)
        expect(ally.hasEffect("willpowerUp")).toBe(true)
        expect(near.hasEffect("willpowerUp")).toBe(true)
        expect(far.hasEffect("willpowerUp")).toBe(false)
        expect(enemy.hasEffect("willpowerUp")).toBe(false)
    })

    it("healing touch also gives the ally resistance", () => {
        const healer = piece(true), ally = piece(true)
        const { game } = setup([[0, 0, healer], [1, 0, ally]])
        awakened("healer", "healingTouch").action(game, ally, healer)
        expect(ally.effectAmount("resistanceUp")).toBe(secondWindResistance)
    })

    it("uppercut stuns for two turns", () => {
        const brawler = piece(true), enemy = piece(false)
        const { game } = setup([[0, 0, brawler], [1, 0, enemy]])
        awakened("brawler", "uppercut").action(game, enemy, brawler)
        expect(enemy.effects.find(effect => effect.kind === "stun")?.turns).toBe(knockoutTurns)
    })

    it("banish removes the helpful effects and banishes a defeated undead", () => {
        const exorcist = piece(true), enemy = piece(false), undead = piece(false)
        Object.assign(undead.config, { undead: true })
        const { game } = setup([[0, 0, exorcist], [2, 0, enemy], [0, 2, undead]])
        enemy.addEffect({ kind: "resistanceUp", amount: 2, turns: 2 }, false)
        enemy.addEffect({ kind: "slow", amount: 1, turns: 2 }, true)
        const banish = awakened("exorcist", "banish")
        banish.action(game, enemy, exorcist)
        expect(enemy.hasEffect("resistanceUp")).toBe(false)
        expect(enemy.hasEffect("slow")).toBe(true)
        undead.healt = 1
        banish.action(game, undead, exorcist)
        expect(undead.banished).toBe(true)
    })

    it("lance charge also stuns the enemies next to the target", () => {
        const knight = piece(true), enemy = piece(false), next = piece(false), far = piece(false)
        const { game } = setup([[0, 2, knight], [4, 2, enemy], [4, 3, next], [4, 5, far]])
        Object.assign(game.gameLogic.grid, { gridsize: 6, seeThrough: new Set() })
        awakened("knight", "lanceCharge").action(game, enemy, knight)
        expect(next.hasEffect("stun")).toBe(true)
        expect(far.hasEffect("stun")).toBe(false)
    })

    it("assassinate is always critical against a target at half its HP or less", () => {
        const assassin = piece(true), enemy = piece(false)
        const { game } = setup([[0, 0, assassin], [1, 0, enemy]])
        enemy.maxHealt = 100
        enemy.healt = 50
        const assassinate = awakened("assassin", "assassinate")
        assassinate.action(game, enemy, assassin)
        expect(50 - enemy.healt).toBe((3 + (assassinate.bonusDamage ?? 0)) * 2)
        enemy.healt = 100
        assassinate.action(game, enemy, assassin)
        expect(100 - enemy.healt).toBe(3 + (assassinate.bonusDamage ?? 0))
    })

    it("time slow also stuns the enemy at the center", () => {
        const sage = piece(true), enemy = piece(false), near = piece(false)
        const { game } = setup([[0, 0, sage], [3, 3, enemy], [3, 4, near]])
        awakened("sage", "timeSlow").action(game, enemy, sage)
        expect(enemy.hasEffect("stun")).toBe(true)
        expect(near.hasEffect("stun")).toBe(false)
        expect(near.hasEffect("slow")).toBe(true)
    })

    it("enchant also reaches the allies next to the target", () => {
        const scholar = piece(true), ally = piece(true), next = piece(true), far = piece(true)
        const { game } = setup([[0, 0, scholar], [2, 2, ally], [2, 3, next], [5, 5, far]])
        awakened("scholar", "enchant").action(game, ally, scholar)
        expect(ally.hasEffect("damageUp")).toBe(true)
        expect(next.hasEffect("damageUp")).toBe(true)
        expect(far.hasEffect("damageUp")).toBe(false)
    })

    it("poison splash also poisons the enemies next to the target", () => {
        const alchemist = piece(true), enemy = piece(false), next = piece(false), far = piece(false)
        const { game } = setup([[0, 0, alchemist], [2, 2, enemy], [3, 2, next], [5, 5, far]])
        awakened("alchemist", "poisonSplash").action(game, enemy, alchemist)
        expect(next.hasEffect("poison")).toBe(true)
        expect(far.hasEffect("poison")).toBe(false)
    })

    it("fleche leaves the duelist with riposte", () => {
        const duelist = piece(true), enemy = piece(false)
        const { game } = setup([[0, 2, duelist], [3, 2, enemy]])
        Object.assign(game.gameLogic.grid, { gridsize: 6, seeThrough: new Set() })
        awakened("duelist", "fleche").action(game, enemy, duelist)
        expect(duelist.hasEffect("riposte")).toBe(true)
    })

    it("bullet shower no longer hits allies", () => {
        const mercenary = piece(true), ally = piece(true), enemy = piece(false)
        const { game } = setup([[0, 0, mercenary], [3, 3, enemy], [3, 4, ally]])
        const before = ally.healt
        awakened("mercenary", "bulletShower").action(game, enemy, mercenary)
        expect(ally.healt).toBe(before)
        expect(enemy.healt).toBeLessThan(before)
    })

    it("warden hindrance roots for two turns", () => {
        const warden = piece(true), enemy = piece(false)
        const { game } = setup([[0, 0, warden], [1, 0, enemy]])
        awakened("warden", "wardenHindrance").action(game, enemy, warden)
        expect(enemy.effects.find(effect => effect.kind === "root")?.turns).toBe(hindranceTurns)
    })

    it("spell strike pulls the enemies within 2 cells next to the mageblade", () => {
        const mageblade = piece(true), enemy = piece(false), near = piece(false)
        const { game } = setup([[2, 2, mageblade], [3, 2, enemy], [2, 4, near]])
        Object.assign(game.gameLogic.grid, { gridsize: 6, seeThrough: new Set() })
        awakened("mageblade", "spellStrike").action(game, enemy, mageblade)
        const pos = game.gameLogic.grid.getPosition(near)!
        expect(pos.x === 2 && pos.y === 3).toBe(true)
    })

    it("war chant reaches every ally within 2 cells of the target", () => {
        const skald = piece(true), ally = piece(true), near = piece(true)
        const { game } = setup([[0, 0, skald], [2, 2, ally], [2, 4, near]])
        awakened("skald", "warChant").action(game, ally, skald)
        expect(near.hasEffect("willpowerUp")).toBe(true)
    })

    it("consecrate also heals the allies inside", () => {
        const paladin = piece(true), ally = piece(true)
        const { game } = setup([[2, 2, paladin], [2, 3, ally]])
        ally.healt -= 5
        const before = ally.healt
        awakened("paladin", "consecrate").action(game, undefined, paladin)
        expect(ally.healt).toBe(before + consecrateHealing)
    })

    it("battle order also reaches the allies next to the target", () => {
        const warlord = piece(true), ally = piece(true), next = piece(true)
        const { game } = setup([[0, 0, warlord], [2, 2, ally], [3, 2, next]])
        awakened("warlord", "battleOrder").action(game, ally, warlord)
        expect(next.hasEffect("damageUp")).toBe(true)
    })

    it("ground slam always stuns and pushes the enemies hit", () => {
        const juggernaut = piece(true), enemy = piece(false)
        const { game } = setup([[2, 2, juggernaut], [3, 2, enemy]])
        Object.assign(game.gameLogic.grid, { gridsize: 6, seeThrough: new Set() })
        awakened("juggernaut", "groundSlam").action(game, undefined, juggernaut)
        expect(enemy.hasEffect("stun")).toBe(true)
        const pos = game.gameLogic.grid.getPosition(enemy)!
        expect(pos.x === 4 && pos.y === 2).toBe(true)
    })

    it("multi shot also slows the enemies hit", () => {
        const ranger = piece(true), enemy = piece(false)
        const { game } = setup([[0, 0, ranger], [3, 3, enemy]])
        awakened("ranger", "multiShot").action(game, enemy, ranger)
        expect(enemy.hasEffect("slow")).toBe(true)
    })

    it("judgment is always critical against an enemy under a harmful effect", () => {
        const inquisitor = piece(true), enemy = piece(false)
        const { game } = setup([[0, 0, inquisitor], [2, 0, enemy]])
        enemy.maxHealt = 100
        enemy.healt = 100
        const judgment = awakened("inquisitor", "judgment")
        judgment.action(game, enemy, inquisitor)
        const normal = 100 - enemy.healt
        enemy.healt = 100
        enemy.addEffect({ kind: "slow", amount: 1, turns: 2 }, true)
        judgment.action(game, enemy, inquisitor)
        expect(100 - enemy.healt - normal).toBe(3 + (judgment.bonusDamage ?? 0))
    })

    it("net throw also pulls the target next to the gladiator", () => {
        const gladiator = piece(true), enemy = piece(false)
        const { game } = setup([[0, 2, gladiator], [3, 2, enemy]])
        Object.assign(game.gameLogic.grid, { gridsize: 6, seeThrough: new Set() })
        awakened("gladiator", "netThrow").action(game, enemy, gladiator)
        const pos = game.gameLogic.grid.getPosition(enemy)!
        expect(pos.x === 1 && pos.y === 2).toBe(true)
    })

    it("net throw pulls a diagonal target next to the gladiator", () => {
        const gladiator = piece(true), enemy = piece(false)
        const { game } = setup([[1, 1, gladiator], [3, 3, enemy]])
        Object.assign(game.gameLogic.grid, { gridsize: 6, seeThrough: new Set() })
        awakened("gladiator", "netThrow").action(game, enemy, gladiator)
        const pos = game.gameLogic.grid.getPosition(enemy)!
        expect(Math.abs(pos.x - 1) + Math.abs(pos.y - 1)).toBe(1)
    })

    it("terrify also reaches the enemies next to the target", () => {
        const beastmaster = piece(true), enemy = piece(false), next = piece(false)
        const { game } = setup([[0, 0, beastmaster], [2, 2, enemy], [2, 3, next]])
        awakened("beastmaster", "terrify").action(game, enemy, beastmaster)
        expect(next.hasEffect("willpowerDown")).toBe(true)
    })

    it("arcane burst also roots the enemies hit", () => {
        const spellblade = piece(true), enemy = piece(false)
        const { game } = setup([[0, 0, spellblade], [2, 0, enemy]])
        awakened("spellblade", "arcaneBurst").action(game, enemy, spellblade)
        expect(enemy.hasEffect("root")).toBe(true)
    })

    it("forge rune lasts until the end of the combat", () => {
        const runesmith = piece(true), ally = piece(true)
        const { game } = setup([[0, 0, runesmith], [1, 0, ally]])
        awakened("runesmith", "forgeRune").action(game, ally, runesmith)
        expect(ally.effects.find(effect => effect.kind === "damageUp")?.turns).toBe(lastingTurns)
    })
})

describe("ground slam", () => {
    it("hits the 8 cells around the juggernaut, diagonals included", () => {
        const juggernaut = piece(true), diagonal = piece(false), far = piece(false)
        const { game } = setup([[2, 2, juggernaut], [3, 3, diagonal], [4, 4, far]])
        const groundSlam = characterClasses.juggernaut.actions.find(action => action.name === "groundSlam")!
        expect(groundSlam.needsTarget).toBe(false)
        const before = diagonal.healt
        groundSlam.action(game, undefined, juggernaut)
        expect(diagonal.healt).toBeLessThan(before)
        expect(far.healt).toBe(far.maxHealt)
    })
})

describe("awakening conditions", () => {
    it("records, per skill, the enemies reached by one use, the healing and who landed the hit", () => {
        const mage = piece(true), first = piece(false), second = piece(false), ally = piece(true)
        const { game } = setup([[0, 0, mage], [3, 3, first], [3, 4, second], [2, 3, ally]])
        const fireball = awakened("elementalist", "fireball")
        mage.beginSkill("fireball")
        fireball.action(game, first, mage)
        expect(mage.skillRecord("fireball").mostAffected).toBe(2)
        expect(first.lastSkill).toBe("fireball")
        mage.beginSkill("fireball")
        fireball.action(game, second, mage)
        expect(mage.skillRecord("fireball").mostAffected).toBe(2)
        ally.healt = 1
        mage.beginSkill("divineHealing")
        awakened("cleric", "divineHealing").action(game, ally, mage)
        expect(mage.skillRecord("divineHealing").healing).toBe(4)
    })

    it("checks and describes a condition", () => {
        expect(conditionMet({ kills: 5 }, { kills: 5, mostAffected: 0, healing: 0 }, 1)).toBe(true)
        expect(conditionMet({ kills: 5 }, { kills: 4, mostAffected: 3, healing: 0 }, 9)).toBe(false)
        expect(conditionMet({ uses: 5 }, undefined, 5)).toBe(true)
        expect(conditionText({ kills: 5 })).toBe("defeat 5 enemies with it in one combat")
    })

    it("gives each signature skill a condition", () => {
        expect(characterClasses.elementalist.actions.find(action => action.name === "fireball")?.awakenWhen).toEqual({ kills: 5 })
        expect(characterClasses.bard.actions.find(action => action.name === "inspireChord")?.awakenWhen).toEqual({ uses: 5 })
        expect(characterClasses.healer.actions.find(action => action.name === "healingTouch")?.awakenWhen).toEqual({ healing: 25 })
    })
})
