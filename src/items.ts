import type { Character, Equipment } from "./character"
import { statNames, Stats } from "./stats"

export type ItemSlot = keyof Equipment

export interface Item {
    name: string,
    slot: ItemSlot,
    bonuses: Partial<Stats>,
    advanced?: boolean,
    rare?: boolean,
    attack?: WeaponAttack,
}

export type WeaponType = "sword" | "bow" | "staff"

export interface WeaponAttack {
    type: WeaponType,
    name: string,
    kind: "physical" | "magical",
    range: number,
}

export const weaponAttacks: Record<WeaponType, Omit<WeaponAttack, "range">> = {
    sword: { type: "sword", name: "swordSlash", kind: "physical" },
    bow: { type: "bow", name: "bowShot", kind: "physical" },
    staff: { type: "staff", name: "staffBolt", kind: "magical" },
}

function weapon(type: WeaponType, range: number): WeaponAttack {
    return { ...weaponAttacks[type], range }
}

export const items: Record<string, Item> = {
    rustySword: { name: "Rusty Sword", slot: "weapon", bonuses: { strength: 2 }, attack: weapon("sword", 1) },
    huntingBow: { name: "Hunting Bow", slot: "weapon", bonuses: { dexterity: 2, perception: 1 }, attack: weapon("bow", 4) },
    oakStaff: { name: "Oak Staff", slot: "weapon", bonuses: { intelligence: 2 }, attack: weapon("staff", 3) },
    leatherArmor: { name: "Leather Armor", slot: "armor", bonuses: { resistance: 2 } },
    chainMail: { name: "Chain Mail", slot: "armor", bonuses: { resistance: 3, constitution: 1 } },
    apprenticeRobe: { name: "Apprentice Robe", slot: "armor", bonuses: { knowledge: 2, willpower: 1 } },
    ringOfVigor: { name: "Ring of Vigor", slot: "jewelry", bonuses: { constitution: 2 } },
    amuletOfFocus: { name: "Amulet of Focus", slot: "jewelry", bonuses: { willpower: 2 } },
    luckyCharm: { name: "Lucky Charm", slot: "jewelry", bonuses: { perception: 2 } },
    steelSword: { name: "Steel Sword", slot: "weapon", bonuses: { strength: 4 }, advanced: true, attack: weapon("sword", 1) },
    longbow: { name: "Longbow", slot: "weapon", bonuses: { dexterity: 3, perception: 2 }, advanced: true, attack: weapon("bow", 5) },
    runedStaff: { name: "Runed Staff", slot: "weapon", bonuses: { intelligence: 4, knowledge: 1 }, advanced: true, attack: weapon("staff", 4) },
    plateArmor: { name: "Plate Armor", slot: "armor", bonuses: { resistance: 5, constitution: 2 }, advanced: true },
    silverAmulet: { name: "Silver Amulet", slot: "jewelry", bonuses: { willpower: 3, knowledge: 1 }, advanced: true },
    mythrilStaff: { name: "Mythril Staff", slot: "weapon", bonuses: { intelligence: 3, knowledge: 2, willpower: 1 }, rare: true, attack: weapon("staff", 4) },
    mythrilRobe: { name: "Mythril Robe", slot: "armor", bonuses: { knowledge: 3, willpower: 2, resistance: 1 }, rare: true },
    gabounathiumRing: { name: "Gabounathium Ring", slot: "jewelry", bonuses: { willpower: 4 }, rare: true },
    gabounathiumBlade: { name: "Gabounathium Blade", slot: "weapon", bonuses: { strength: 3, willpower: 3 }, rare: true, attack: weapon("sword", 1) },
}

export const classChangeItems: Record<string, { name: string }> = {
    bloodTotem: { name: "Blood Totem" },
    elementalCore: { name: "Elemental Core" },
    holyRelic: { name: "Holy Relic" },
}

export const runeBonus = 1

export function parseItemKey(key: string) {
    const [item, rune] = key.split("#")
    const [base, level] = item.split("+")
    return { base, upgrade: Number(level ?? 0), rune: rune as keyof Stats | undefined }
}

export function upgradedKey(base: string, upgrade: number, rune?: keyof Stats) {
    return (upgrade ? base + "+" + upgrade : base) + (rune ? "#" + rune : "")
}

export function runeName(rune: keyof Stats) {
    return "Rune of " + rune.charAt(0).toUpperCase() + rune.slice(1)
}

export function getItem(key: string): Item | undefined {
    const { base, upgrade, rune } = parseItemKey(key)
    const item = items[base]
    if (!item || (rune && !statNames.includes(rune)))
        return undefined
    if (!upgrade && !rune)
        return item
    const bonuses: Partial<Stats> = Object.fromEntries(Object.entries(item.bonuses).map(([stat, value]) => [stat, value + upgrade]))
    if (rune)
        bonuses[rune] = (bonuses[rune] ?? 0) + runeBonus
    return { ...item, name: item.name + (upgrade ? " +" + upgrade : "") + (rune ? " · " + runeName(rune) : ""), bonuses }
}

export function itemName(key: string) {
    return getItem(key)?.name ?? classChangeItems[key]?.name ?? key
}

export const itemSlots: ItemSlot[] = ["weapon", "armor", "jewelry"]

export function equipmentBonuses(character: Character) {
    const bonuses = Object.fromEntries(statNames.map(name => [name, 0])) as unknown as Stats
    for (const slot of itemSlots) {
        const item = getItem(character.equipment[slot] ?? "")
        for (const [stat, value] of Object.entries(item?.bonuses ?? {}) as [keyof Stats, number][])
            bonuses[stat] += value
    }
    return bonuses
}

export function equippedStats(character: Character): Stats {
    const bonuses = equipmentBonuses(character)
    return Object.fromEntries(statNames.map(name => [name, character.stats[name] + bonuses[name]])) as unknown as Stats
}

export function randomItem(random = Math.random) {
    const keys = Object.keys(items).filter(key => !items[key].advanced && !items[key].rare)
    return keys[Math.floor(random() * keys.length)]
}
