import { AnimationAction, AnimationClip, AnimationMixer, LoopOnce, LoopRepeat, Mesh, MeshStandardMaterial, Object3D, Vector3 } from "three";
import { Action } from "./action";
import { AiBehavior } from "./aiBehavior";
import { DamageKind, damageReduction, deriveAttributes, Rarity, Stats } from "./stats";
import { Character } from "./character";
import { characterClasses, undeadBonus } from "./characterClass";
import { channelConcentration, equippedStats, ItemPower, itemPowers, lifeOnKillHeal, thornsShare } from "./items";
import { equippedActions } from "./skill";
import type { Drug } from "./drug";
import type { Grid } from "./grid";
import type { BondType } from "./bond";
import { lifeSaver } from "./reaction";
import { burnWeakness, defyDeath } from "./engraving";
import { bark, BarkMoment, barkNearDeath } from "./bark";
import { hasTrait, revealTrait, toleratedDamage, traitAttributes, traitResistance } from "./trait";
import { burnDamage, effectStatChanges, EffectKind, harmfulEffects, poisonDamage, StatusEffect } from "./effect";

const walkSpeed = 1.5
const walkAnimationSpeed = 2
const hitDelay = 0.5

export const concentrationBreakLoss = 2
export const concentrationBreakBaseChance = 0.5
export const concentrationBreakPerWillpower = 0.05
export const concentrationRoll = { next: () => Math.random() }
export const phylacteryEvent = { notify: (_lich: Piece) => {} }
export const concentrationBreakEvent = { notify: (_piece: Piece, _lost: number) => {} }

export function concentrationBreakChance(stats: Stats) {
    return Math.max(0, concentrationBreakBaseChance - stats.willpower * concentrationBreakPerWillpower)
}

export type Race = "goblin" | "bandit" | "undead"

export interface PieceConfig {
    obj: Object3D,
    name: string,
    offset: number,

    rarity: Rarity,
    characterClass?: string,
    actions ?: Action[],
    behavior ?: AiBehavior,
    animations ?: AnimationClip[],
    color ?: number,
    npc ?: boolean,
    champion ?: boolean,
    undead ?: boolean,
    race ?: Race,
    miniBoss ?: boolean,
    invulnerable ?: boolean,
    lich ?: boolean,
    phylactery ?: boolean,
    maxHealt ?: number,
    moveRange ?: number,
}

export interface SkillRecord {
    kills: number
    mostAffected: number
    healing: number
}

export class Piece {
    obj: Object3D

    offset: number
    to = new Vector3()
    
    movePoints: number
    actionPoints: number
    concentration: number
    maxConcentration: number
    usesConcentration: boolean
    cooldowns = new Map<Action, number>()
    usedThisTurn = new Set<Action>()
    skillUses: Record<string, number> = {}

    stats: Stats
    baseStats: Stats
    effects: StatusEffect[] = []
    maxHealt: number
    maxActionPoints: number
    moveRange: number
    actions: Action[]
    name: string
    inspiresAllies: boolean
    slaysUndead: boolean
    invulnerable: boolean

    kills = 0
    championKill = false
    powers: Set<ItemPower>
    banished = false
    lowestHealt = Infinity
    damageDealt = 0
    healingDone = 0
    lastAttacker: Piece | undefined
    lastSkill?: string
    activeSkill?: string
    skillRecords: Record<string, SkillRecord> = {}
    bonds: Record<string, number> = {}
    bondTypes: Record<string, BondType> = {}
    reacted = false
    emberSpent = false
    shardSpent = false
    hurt = false
    gesturePending = false
    gestureMade = false
    wastedAway = false
    scar?: string
    tookAlong?: string
    private affected = new Set<Piece>()
    drugUsed?: Drug
    grid?: Grid
    revealedTraits = new Set<string>()
    lastEnemy?: Piece
    attacked = false
    struck = false
    hasStruck = false
    doubt = 0
    doubtTested = false
    shaken = false
    foundResolve = false
    rolledCritical = false
    saidBarks = new Set<BarkMoment>()
    raceKills: Partial<Record<Race, number>> = {}
    rested = false
    moved = false
    turnsPlayed = 0
    bonusActionPoints = 0

    private currentHealt: number
    private mixer: AnimationMixer
    private currentAction: AnimationAction | undefined
    private path: Vector3[] = []
    private playingOnce = false
    private dead = false
    private waiting: (() => void)[] = []

    constructor(public config: PieceConfig, public character: Character, public player = false) {
        this.obj = config.obj.clone();
        this.baseStats = equippedStats(character)
        this.powers = new Set(itemPowers(character))
        this.stats = { ...this.baseStats }
        const attributes = traitAttributes(deriveAttributes(this.stats), character)
        this.maxHealt = config.maxHealt ?? attributes.maxHealt
        this.maxActionPoints = attributes.maxActionPoints
        this.moveRange = config.moveRange ?? attributes.moveRange
        const characterClass = character.characterClass ? characterClasses[character.characterClass] : undefined
        this.actions = player && characterClass ? equippedActions(character) : characterClass?.actions ?? config.actions ?? []
        this.name = config.characterClass ? config.name : character.name ?? characterClass?.name ?? config.name
        this.inspiresAllies = !!characterClass?.inspiresAllies
        this.slaysUndead = !!characterClass?.slaysUndead
        this.invulnerable = !!config.invulnerable
        this.currentHealt = this.maxHealt
        this.bonusActionPoints = hasTrait(character, "earlyBird") ? 1 : 0
        this.actionPoints = this.maxActionPoints + this.bonusActionPoints
        this.movePoints = this.moveRange
        this.maxConcentration = attributes.maxConcentration
        this.concentration = this.maxConcentration
        this.usesConcentration = this.actions.some(action => action.concentration)
        this.doubt = player ? character.doubt ?? 0 : 0
        this.offset = config.offset;
        if (!player)
            this.obj.rotation.y = Math.PI

        this.obj.traverse(child => {
            if (config.color !== undefined && child instanceof Mesh) {
                child.material = new MeshStandardMaterial({ color: config.color })
            }
        })
        this.mixer = new AnimationMixer(this.obj)
        this.mixer.addEventListener('finished', event => {
            if (event.action !== this.currentAction)
                return
            this.playingOnce = false
            if (this.dead) {
                this.resolveWaiting()
                return
            }
            if (this.path.length)
                this.play('walk', walkAnimationSpeed)
            else
                this.play('idle')
            this.resolveWaiting()
        })
        this.play('idle')

    }

    get healt() {
        return this.currentHealt
    }

    set healt(value: number) {
        this.currentHealt = value
        this.lowestHealt = Math.min(this.lowestHealt, value)
    }

    play(name: string, timeScale = 1, once = false) {
        const clip = this.config.animations?.find(animation => animation.name.toLowerCase() === name)
        if (!clip)
            return
        const action = this.mixer.clipAction(clip)
        if (action === this.currentAction && !once)
            return
        if (action !== this.currentAction)
            this.currentAction?.fadeOut(0.2)
        action.setLoop(once ? LoopOnce : LoopRepeat, Infinity)
        action.clampWhenFinished = once
        action.reset().setEffectiveTimeScale(timeScale).fadeIn(0.2).play()
        this.currentAction = action
        this.playingOnce = once
    }

    attack(targetPosition: Vector3) {
        if (targetPosition.distanceTo(this.obj.position) > 0.01)
            this.obj.rotation.y = Math.atan2(targetPosition.x - this.obj.position.x, targetPosition.z - this.obj.position.z)
        this.play('attack', 1, true)
    }

    async die() {
        this.dead = true
        this.path = []
        await new Promise(resolve => setTimeout(resolve, hitDelay * 1000))
        this.play('death', 1, true)
        await this.wait()
    }

    wait() {
        if (!this.path.length && !this.playingOnce)
            return Promise.resolve()
        return new Promise<void>(resolve => this.waiting.push(resolve))
    }

    private resolveWaiting() {
        if (this.path.length || this.playingOnce)
            return
        for (const resolve of this.waiting.splice(0))
            resolve()
    }

    walk(path: Vector3[]) {
        this.path = path
        this.play('walk', walkAnimationSpeed)
    }

    update(delta: number) {
        this.mixer.update(delta)
        let distance = walkSpeed * delta
        while (this.path.length && distance > 0) {
            const next = this.path[0]
            const direction = next.clone().sub(this.obj.position)
            const length = direction.length()
            if (length > 0.0001)
                this.obj.rotation.y = Math.atan2(direction.x, direction.z)
            if (length <= distance) {
                this.obj.position.copy(next)
                this.path.shift()
                distance -= length
                if (!this.path.length && !this.playingOnce) {
                    this.play('idle')
                    this.resolveWaiting()
                }
            } else {
                this.obj.position.addScaledVector(direction, distance / length)
                distance = 0
            }
        }
    }

    hasEffect(kind: EffectKind) {
        return this.effects.some(effect => effect.kind === kind)
    }

    effectAmount(kind: EffectKind) {
        return this.effects.filter(effect => effect.kind === kind).reduce((sum, effect) => sum + effect.amount, 0)
    }

    addEffect(effect: StatusEffect, hostile: boolean) {
        if (hostile && this.hasEffect("immune"))
            return false
        if (this.config.undead && effect.kind === "willpowerDown")
            return false
        if (hostile && effect.kind === "willpowerDown" && hasTrait(this.character, "stubborn")) {
            revealTrait(this, "stubborn")
            return false
        }
        const current = this.effects.find(other => other.kind === effect.kind)
        if (effect.kind === "poison" && current)
            effect = { ...effect, amount: Math.max(current.amount, effect.amount), turns: Math.max(current.turns, effect.turns) }
        const crash = current?.crash
        this.effects = this.effects.filter(other => other.kind !== effect.kind)
        this.effects.push(crash && !effect.crash ? { ...effect, crash } : effect)
        this.refreshStats()
        return true
    }

    dispelEffects() {
        this.effects = this.effects.filter(effect => harmfulEffects.includes(effect.kind))
        this.refreshStats()
    }

    cureEffects() {
        this.effects = this.effects.filter(effect => !harmfulEffects.includes(effect.kind))
        this.refreshStats()
    }

    refreshStats() {
        const changes = effectStatChanges(this.effects)
        this.stats = { ...this.baseStats }
        for (const [stat, value] of Object.entries(changes) as [keyof Stats, number][])
            this.stats[stat] = Math.max(0, this.stats[stat] + value)
        const attributes = deriveAttributes(this.stats)
        const gainedActionPoints = this.maxActionPoints === undefined || this.hasEffect("stun") ? 0 : Math.max(0, attributes.maxActionPoints - this.maxActionPoints)
        this.maxActionPoints = attributes.maxActionPoints
        if (this.actionPoints !== undefined)
            this.actionPoints = Math.min(this.maxActionPoints + this.bonusActionPoints, this.actionPoints + gainedActionPoints)
        this.maxConcentration = attributes.maxConcentration
        this.concentration = Math.min(this.concentration, this.maxConcentration)
    }

    startOwnTurn(concentrationRegen: number) {
        const stunned = this.hasEffect("stun")
        this.moved = false
        this.bonusActionPoints = this.turnsPlayed ? 0 : (hasTrait(this.character, "earlyBird") ? 1 : 0) + this.scoreToSettle()
        this.actionPoints = stunned ? 0 : this.maxActionPoints + this.bonusActionPoints
        this.movePoints = stunned || this.hasEffect("root") ? 0 : Math.max(0, this.moveRange - this.effectAmount("slow"))
        this.concentration = Math.min(this.maxConcentration, this.concentration + concentrationRegen)
        const burn = this.hasEffect("burn") ? toleratedDamage(this.character, burnDamage + burnWeakness(this.character)) : 0
        const poison = this.hasEffect("poison") ? toleratedDamage(this.character, poisonDamage * Math.max(1, this.effectAmount("poison"))) : 0
        if (burn > 0)
            this.takeDamage(burn, "magic", this.lastAttacker, false)
        if (poison > 0)
            this.takeDamage(poison, "pure", this.lastAttacker, false)
        this.wastedAway = this.healt <= 0
    }

    openBattle() {
        const extra = this.scoreToSettle()
        this.bonusActionPoints += extra
        this.actionPoints += extra
    }

    private scoreToSettle() {
        return hasTrait(this.character, "settledScore") && this.grid?.getPieces(!this.player).some(enemy => enemy.config.champion || enemy.config.miniBoss) ? 1 : 0
    }

    standAlone() {
        if (this.hasEffect("stun") || !this.isLastStanding())
            return
        this.bonusActionPoints++
        this.actionPoints++
    }

    private isLastStanding() {
        const isHero = (piece: Piece) => piece !== this && piece.player === this.player && !piece.config.npc
        return !!this.grid && hasTrait(this.character, "lastOneStanding")
            && this.grid.fallen.some(isHero)
            && !this.grid.getPieces(this.player).some(ally => isHero(ally) && (ally.healt > 0 || ally.gesturePending))
    }

    private shortenHarm() {
        const harm = this.effects.find(effect => harmfulEffects.includes(effect.kind))
        if (!harm)
            return
        harm.turns--
        this.effects = this.effects.filter(effect => effect.turns > 0)
        this.refreshStats()
    }

    endOwnTurn() {
        this.turnsPlayed++
        this.shaken = false
        this.rested = !this.attacked
        this.attacked = false
        this.struck = false
        this.emberSpent = false
        this.bonusActionPoints = 0
        for (const [action, turns] of this.cooldowns) {
            if (!this.usedThisTurn.has(action))
                this.cooldowns.set(action, Math.max(0, turns - 1))
        }
        this.usedThisTurn.clear()
        for (const effect of this.effects) {
            if (effect.fresh)
                effect.fresh = false
            else
                effect.turns--
        }
        const crashes = this.effects.filter(effect => effect.turns <= 0 && effect.crash).map(effect => effect.crash!)
        this.effects = this.effects.filter(effect => effect.turns > 0)
        this.refreshStats()
        for (const crash of crashes)
            this.addEffect({ ...crash }, false)
    }

    heal(amount: number, healer?: Piece) {
        const before = this.healt
        if (amount > 1 && hasTrait(this.character, "stubborn")) {
            amount--
            if (before < this.maxHealt)
                revealTrait(this, "stubborn")
        }
        this.healt = Math.min(this.maxHealt, this.healt + amount)
        if (healer)
            healer.healingDone += Math.max(0, this.healt - before)
        if (healer?.activeSkill)
            healer.skillRecord(healer.activeSkill).healing += Math.max(0, this.healt - before)
        if (hasTrait(healer?.character, "mender"))
            this.shortenHarm()
        if (healer && healer !== this && this.healt > before)
            bark(this, "healed")
    }

    takeDamage(amount: number, kind: DamageKind, attacker?: Piece, direct = true) {
        const protector = direct ? this.effects.find(effect => effect.kind === "protected")?.source : undefined
        if (protector && protector !== this && protector.healt > 0) {
            protector.takeDamage(amount, kind, attacker, false)
            protector.breakConcentration(attacker)
            return
        }
        if (this.invulnerable)
            return
        if (direct && this.config.undead && attacker?.slaysUndead)
            amount += undeadBonus
        this.lastAttacker = attacker
        if (direct && attacker && attacker.player !== this.player)
            this.lastEnemy = attacker
        if (direct) {
            this.lastSkill = attacker?.activeSkill
            attacker?.noteAffected(this)
        }
        const stats = kind === "physical" ? { ...this.stats, resistance: this.stats.resistance + traitResistance(this) } : this.stats
        let damage = Math.max(1, amount - damageReduction(stats, kind))
        const saver = direct && attacker && attacker.player !== this.player && this.healt > 0 && damage >= this.healt ? lifeSaver(this, amount, kind) : undefined
        if (saver) {
            saver.takeDamage(amount, kind, attacker, false)
            saver.breakConcentration(attacker)
            return
        }
        if (this.healt > 0 && damage >= this.healt && defyDeath(this))
            damage = this.healt - 1
        if (attacker && attacker.player !== this.player)
            attacker.damageDealt += Math.min(damage, Math.max(0, this.healt))
        this.healt -= damage
        this.hurt ||= damage > 0
        barkNearDeath(this)
        if (direct)
            this.breakConcentration(attacker)
        if (direct && attacker && attacker.player !== this.player && attacker.healt > 0 && this.powers.has("thorns"))
            attacker.takeDamage(Math.max(1, Math.round(damage * thornsShare)), "pure", this, false)
    }

    onKill() {
        if (this.healt <= 0)
            return
        if (this.powers.has("lifeOnKill"))
            this.heal(lifeOnKillHeal)
        if (this.powers.has("channel"))
            this.concentration = Math.min(this.maxConcentration, this.concentration + channelConcentration)
    }

    beginSkill(name: string) {
        this.activeSkill = name
        this.affected.clear()
    }

    skillRecord(name: string) {
        return this.skillRecords[name] ??= { kills: 0, mostAffected: 0, healing: 0 }
    }

    noteAffected(target: Piece) {
        if (!this.activeSkill || target.player === this.player)
            return
        this.affected.add(target)
        const record = this.skillRecord(this.activeSkill)
        record.mostAffected = Math.max(record.mostAffected, this.affected.size)
    }

    breakConcentration(attacker?: Piece) {
        if (!this.usesConcentration || !attacker || attacker.player === this.player || this.healt <= 0)
            return
        if (this.concentration <= 0 || concentrationRoll.next() >= concentrationBreakChance(this.stats))
            return
        if (hasTrait(this.character, "coolHead")) {
            revealTrait(this, "coolHead")
            return
        }
        const lost = Math.min(this.concentration, concentrationBreakLoss)
        this.concentration -= lost
        concentrationBreakEvent.notify(this, lost)
    }
}
