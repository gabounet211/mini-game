import { GLTFLoader } from "three/addons";
import asset from '../public/assets/assets.gltf?url';
import characterAsset from '../public/assets/roughCharacter.glb?url';
import mapAsset from '../public/assets/roughMap.glb?url';
import { Group } from "three";
import { Levels } from "./level";
import { basicAttack, effect, magicalAttack, physicalAttack } from "./action";
import { allHeroesDefeated, anyOf, keepAlive, pieceDefeated, reachCells, roundLimit, surviveRounds } from "./endCondition";
import { approachTarget, createBehavior, delayedInitiative, nearestFirstInitiative, nearestTarget, randomInitiative, sharedTarget, stayBehind, stayBehindAllies, weakestInRange } from "./aiBehavior";
import { Piece } from "./piece";
import { lichBehavior, tethered } from "./lich";

const goblinBehavior = createBehavior({
    chooseTarget: nearestTarget,
    chooseDestination: approachTarget,
    initiative: randomInitiative,
})

const goblinChiefBehavior = createBehavior({
    chooseTarget: weakestInRange,
    chooseDestination: stayBehindAllies,
    initiative: randomInitiative,
})

const banditBehavior = createBehavior({
    chooseTarget: nearestTarget,
    chooseDestination: approachTarget,
    initiative: nearestFirstInitiative,
})

const marcoBehavior = createBehavior({
    chooseTarget: nearestTarget,
    chooseDestination: approachTarget,
    initiative: delayedInitiative(1000),
})

const banditApprenticeBehavior = createBehavior({
    chooseTarget: nearestTarget,
    chooseDestination: stayBehind((ally: Piece) => ally.config.name === "Marco"),
    initiative: delayedInitiative(2000),
})

const zombieBehavior = createBehavior({
    chooseTarget: nearestTarget,
    chooseDestination: approachTarget,
    initiative: randomInitiative,
})

const undeadBehavior = createBehavior({
    chooseTarget: sharedTarget,
    chooseDestination: approachTarget,
    initiative: nearestFirstInitiative,
})

const elwenBehavior = lichBehavior(createBehavior({
    chooseTarget: weakestInRange,
    chooseDestination: stayBehindAllies,
    initiative: delayedInitiative(1000),
}))

const elwenChampionBehavior = lichBehavior(createBehavior({
    chooseTarget: weakestInRange,
    chooseDestination: tethered(stayBehindAllies),
    initiative: delayedInitiative(1000),
}))

const loader = new GLTFLoader();

export const gltf = await loader.loadAsync(asset)

const mapGltf = await loader.loadAsync(mapAsset)
const maps: Record<string, Group> = Object.fromEntries(mapGltf.scenes.map(scene => ['map' + scene.name.slice(3), scene]))

const characterGltf = await loader.loadAsync(characterAsset)
const characterModel = new Group()
characterGltf.scene.scale.setScalar(0.4)
characterGltf.scene.position.x = -0.12 * 0.4
characterModel.add(characterGltf.scene)

const heroModel = { obj: characterModel, offset: 0, animations: characterGltf.animations, color: 0x4f7fe0 }
const championModel = new Group()
const championScene = characterGltf.scene.clone()
championScene.scale.setScalar(0.5)
championScene.position.x = -0.12 * 0.5
championModel.add(championScene)

const goblinModel = { obj: characterModel, offset: 0, animations: characterGltf.animations, color: 0x7cc456 }
const banditModel = { obj: characterModel, offset: 0, animations: characterGltf.animations, color: 0xc0602a }
const banditLeaderModel = { obj: championModel, offset: 0, animations: characterGltf.animations, color: 0x8a2b1a }
const goblinAdultModel = { obj: characterModel, offset: 0, animations: characterGltf.animations, color: 0x4f8f35 }
const goblinChiefModel = { obj: championModel, offset: 0, animations: characterGltf.animations, color: 0x3d7a28 }
const goblinBruteModel = { obj: championModel, offset: 0, animations: characterGltf.animations, color: 0x4f8f35 }
const villagerModel = { obj: characterModel, offset: 0, animations: characterGltf.animations, color: 0xd8b27a }
const merchantModel = { obj: characterModel, offset: 0, animations: characterGltf.animations, color: 0x6a5acd }
const zombieModel = { obj: characterModel, offset: 0, animations: characterGltf.animations, color: 0x7a8b5e }
const skeletonModel = { obj: characterModel, offset: 0, animations: characterGltf.animations, color: 0xd9d2bf }
const elwenModel = { obj: championModel, offset: 0, animations: characterGltf.animations, color: 0x8e7cc3 }
const phylacteryModel = { obj: characterModel, offset: 0, animations: characterGltf.animations, color: 0x3b2a5c }
const forgottenKnightModel = { obj: characterModel, offset: 0, animations: characterGltf.animations, color: 0x5d6673 }

export const levels = new Levels(maps, {
    hero: {
        name: "Hero",
        rarity: "common",
        ...heroModel,
        actions: [basicAttack],
    },
    goblinYoung: {
        name: "Young Goblin",
        rarity: "common",
        behavior: goblinBehavior,
        actions: [physicalAttack("goblinStab", 1, 1)],
        ...goblinModel,
    },
    goblinWarrior: {
        name: "Goblin Warrior",
        rarity: "rare",
        behavior: goblinBehavior,
        actions: [physicalAttack("goblinSlash", 1, 1)],
        ...goblinAdultModel,
    },
    goblinArcher: {
        name: "Goblin Archer",
        rarity: "rare",
        behavior: goblinBehavior,
        actions: [physicalAttack("goblinShot", 1, 4)],
        ...goblinAdultModel,
    },
    goblinBrute: {
        name: "Goblin Brute",
        rarity: "legendary",
        behavior: goblinBehavior,
        actions: [physicalAttack("bruteSmash", 2, 1, { cooldown: 2, bonusDamage: 2 }, effect("stun", 1)), physicalAttack("goblinSlash", 1, 1)],
        ...goblinBruteModel,
    },
    villager: {
        name: "Villager",
        rarity: "common",
        npc: true,
        actions: [],
        ...villagerModel,
    },
    merchant: {
        name: "Merchant",
        rarity: "common",
        npc: true,
        actions: [],
        ...merchantModel,
    },
    goblinChief: {
        name: "Goblin Chief",
        rarity: "legendary",
        behavior: goblinChiefBehavior,
        champion: true,
        actions: [magicalAttack("hexBolt", 2, 3), physicalAttack("staffStrike", 1, 3)],
        ...goblinChiefModel,
    },
    banditBrawler: {
        name: "Bandit Brawler",
        rarity: "rare",
        characterClass: "brawler",
        behavior: banditBehavior,
        ...banditModel,
    },
    banditMercenary: {
        name: "Bandit Mercenary",
        rarity: "rare",
        characterClass: "mercenary",
        behavior: banditBehavior,
        ...banditModel,
    },
    banditScout: {
        name: "Bandit Scout",
        rarity: "rare",
        characterClass: "scout",
        behavior: banditBehavior,
        ...banditModel,
    },
    banditApprentice: {
        name: "Bandit Apprentice",
        rarity: "rare",
        characterClass: "apprentice",
        behavior: banditApprenticeBehavior,
        ...banditModel,
    },
    banditBerserker: {
        name: "Loyal Berserker",
        rarity: "legendary",
        characterClass: "berserker",
        behavior: banditBehavior,
        ...banditLeaderModel,
    },
    marco: {
        name: "Marco",
        rarity: "legendary",
        characterClass: "warlord",
        behavior: marcoBehavior,
        champion: true,
        ...banditLeaderModel,
    },
    zombie: {
        name: "Zombie",
        rarity: "common",
        undead: true,
        moveRange: 2,
        behavior: zombieBehavior,
        actions: [physicalAttack("zombieClaw", 1, 1)],
        ...zombieModel,
    },
    skeleton: {
        name: "Skeleton",
        rarity: "rare",
        undead: true,
        behavior: undeadBehavior,
        actions: [physicalAttack("boneSlash", 1, 1)],
        ...skeletonModel,
    },
    skeletonArcher: {
        name: "Skeleton Archer",
        rarity: "rare",
        undead: true,
        behavior: undeadBehavior,
        actions: [physicalAttack("boneShot", 1, 4)],
        ...skeletonModel,
    },
    elwen: {
        name: "Elwen",
        rarity: "legendary",
        undead: true,
        invulnerable: true,
        lich: true,
        behavior: elwenBehavior,
        actions: [magicalAttack("witherBolt", 1, 4)],
        ...elwenModel,
    },
    elwenChampion: {
        name: "Elwen",
        rarity: "legendary",
        undead: true,
        invulnerable: true,
        lich: true,
        champion: true,
        behavior: elwenChampionBehavior,
        actions: [magicalAttack("witherBolt", 1, 4)],
        ...elwenModel,
    },
    phylactery: {
        name: "Phylactery",
        rarity: "common",
        phylactery: true,
        maxHealt: 30,
        actions: [],
        ...phylacteryModel,
    },
    forgottenKnight: {
        name: "Forgotten Knight",
        rarity: "legendary",
        characterClass: "knight",
        undead: true,
        behavior: undeadBehavior,
        ...forgottenKnightModel,
    },
})

const startCells: [number, number][] = [[14, 2], [15, 2], [16, 2], [15, 1], [14, 1], [16, 1], [14, 0], [15, 0], [16, 0]]
const teamSize = 4
const championMusic = 'championMusic.mp3'
const miniBossMaterials = { mythril: 1 }
const championMaterials = { mythril: 2, gabounathium: 1 }

levels.createLevel("chapter1-1", {
    title: "Chapter 1 - 1: First Steps",
    chapter: "chapter1",
    recommendedLevel: 1,
    introduction: true,
    map: "map1",
    startCells: [[14, 4], [15, 4], [16, 4], [14, 5], [15, 5], [16, 5], [14, 6], [15, 6], [16, 6]],
    teamSize,
    entities: [
        [16, 27, "goblinYoung"],
        [15, 26, "goblinYoung"],
        [13, 26, "goblinYoung"],
    ]
})

levels.createLevel("chapter1-2", {
    title: "Chapter 1 - 2: Patrol",
    chapter: "chapter1",
    recommendedLevel: 1,
    introduction: true,
    map: "map2",
    startCells,
    teamSize,
    entities: [
        [13, 28, "goblinYoung"],
        [15, 28, "goblinYoung"],
        [17, 28, "goblinYoung"],
        [15, 29, "goblinWarrior"],
    ]
})

levels.createLevel("chapter1-3", {
    title: "Chapter 1 - 3: Ambush",
    chapter: "chapter1",
    recommendedLevel: 2,
    introduction: true,
    map: "map3",
    startCells: [[14, 14], [15, 14], [16, 14], [14, 15], [15, 15], [16, 15], [14, 16], [15, 16], [16, 16]],
    teamSize,
    victory: surviveRounds(5),
    entities: [
        [11, 18, "goblinYoung"],
        [10, 15, "goblinYoung"],
        [17, 19, "goblinYoung"],
        [19, 17, "goblinYoung"],
        [12, 11, "goblinYoung"],
        [14, 10, "goblinYoung"],
        [17, 10, "goblinYoung"],
        [14, 19, "goblinWarrior"],
        [19, 11, "goblinWarrior"],
    ]
})

levels.createLevel("chapter1-4", {
    title: "Chapter 1 - 4: Scouts",
    chapter: "chapter1",
    recommendedLevel: 2,
    introduction: true,
    map: "map4",
    startCells,
    teamSize,
    entities: [
        [13, 28, "goblinYoung"],
        [15, 28, "goblinYoung"],
        [17, 28, "goblinYoung"],
        [14, 29, "goblinWarrior"],
        [16, 29, "goblinArcher"],
    ]
})

levels.createLevel("chapter1-5", {
    title: "Chapter 1 - 5: The Brute (Mini-boss)",
    materials: miniBossMaterials,
    chapter: "chapter1",
    recommendedLevel: 3,
    introduction: true,
    music: championMusic,
    map: "map5",
    startCells: [[14, 1], [15, 1], [16, 1], [14, 2], [15, 2], [16, 2], [14, 3], [15, 3], [16, 3]],
    teamSize,
    defeat: anyOf(allHeroesDefeated, keepAlive("Villager", "the villager")),
    entities: [
        [15, 11, "villager", true],
        [15, 22, "goblinBrute"],
        [13, 20, "goblinYoung"],
        [17, 20, "goblinYoung"],
    ]
})

levels.createLevel("chapter1-6", {
    title: "Chapter 1 - 6: Into the Woods",
    chapter: "chapter1",
    recommendedLevel: 3,
    map: "map6",
    startCells,
    teamSize,
    victory: reachCells([[14, 22], [15, 22], [16, 22]]),
    entities: [
        [12, 10, "goblinYoung"],
        [18, 10, "goblinYoung"],
        [15, 16, "goblinYoung"],
        [13, 19, "goblinWarrior"],
        [16, 20, "goblinWarrior"],
        [15, 26, "goblinArcher"],
    ]
})

levels.createLevel("chapter1-7", {
    title: "Chapter 1 - 7: Village Defense",
    chapter: "chapter1",
    recommendedLevel: 4,
    map: "map7",
    startCells: [[14, 20], [15, 20], [16, 20], [14, 21], [15, 21], [16, 21], [14, 22], [15, 22], [16, 22]],
    teamSize,
    victory: surviveRounds(6),
    defeat: anyOf(allHeroesDefeated, keepAlive("Villager", "the villagers", 2)),
    entities: [
        [14, 18, "villager", true],
        [16, 18, "villager", true],
        [10, 10, "goblinYoung"],
        [13, 11, "goblinYoung"],
        [17, 11, "goblinYoung"],
        [20, 10, "goblinYoung"],
        [15, 13, "goblinYoung"],
        [12, 13, "goblinWarrior"],
        [18, 13, "goblinWarrior"],
        [15, 8, "goblinArcher"],
    ]
})

levels.createLevel("chapter1-8", {
    title: "Chapter 1 - 8: Camp Outskirts",
    chapter: "chapter1",
    recommendedLevel: 4,
    map: "map8",
    startCells,
    teamSize,
    entities: [
        [12, 27, "goblinYoung"],
        [15, 27, "goblinYoung"],
        [18, 27, "goblinYoung"],
        [13, 28, "goblinWarrior"],
        [17, 28, "goblinWarrior"],
        [15, 29, "goblinArcher"],
    ]
})

levels.createLevel("chapter1-9", {
    title: "Chapter 1 - 9: Raise the Alarm",
    chapter: "chapter1",
    recommendedLevel: 5,
    map: "map9",
    startCells,
    teamSize,
    defeat: anyOf(allHeroesDefeated, roundLimit(7)),
    entities: [
        [12, 18, "goblinYoung"],
        [15, 18, "goblinYoung"],
        [18, 18, "goblinYoung"],
        [15, 21, "goblinYoung"],
        [12, 22, "goblinWarrior"],
        [18, 22, "goblinWarrior"],
        [13, 26, "goblinArcher"],
        [17, 26, "goblinArcher"],
    ]
})

levels.createLevel("chapter1-10", {
    title: "Chapter 1 - 10: Goblin Chief (Champion)",
    chapter: "chapter1",
    recommendedLevel: 6,
    finale: true,
    materials: championMaterials,
    music: championMusic,
    map: "map10",
    startCells: [[14, 3], [15, 3], [16, 3], [14, 4], [15, 4], [16, 4], [14, 5], [15, 5], [16, 5]],
    teamSize,
    victory: pieceDefeated("Goblin Chief", "the Goblin Chief"),
    entities: [
        [15, 29, "goblinChief"],
        [13, 27, "goblinYoung"],
        [17, 27, "goblinYoung"],
        [12, 28, "goblinWarrior"],
        [18, 28, "goblinWarrior"],
        [13, 29, "goblinArcher"],
        [17, 29, "goblinArcher"],
    ]
})

levels.createLevel("chapter2-1", {
    title: "Chapter 2 - 1: Roadblock",
    chapter: "chapter2",
    recommendedLevel: 6,
    map: "map11",
    startCells,
    teamSize,
    entities: [
        [13, 28, "banditBrawler"],
        [17, 28, "banditBrawler"],
        [15, 29, "banditScout"],
    ]
})

levels.createLevel("chapter2-2", {
    title: "Chapter 2 - 2: Highway Robbery",
    chapter: "chapter2",
    recommendedLevel: 6,
    defeat: anyOf(allHeroesDefeated, keepAlive("Merchant", "the merchant")),
    map: "map12",
    startCells,
    teamSize,
    entities: [
        [15, 8, "merchant", true],
        [12, 13, "banditBrawler"],
        [18, 13, "banditBrawler"],
        [15, 17, "banditScout"],
        [10, 18, "banditScout"],
    ]
})

levels.createLevel("chapter2-3", {
    title: "Chapter 2 - 3: Toll Road",
    chapter: "chapter2",
    recommendedLevel: 6,
    map: "map13",
    startCells: [[14, 2], [15, 2], [16, 2], [14, 3], [15, 3], [16, 3], [14, 4], [15, 4], [16, 4]],
    teamSize,
    entities: [
        [13, 28, "banditBrawler"],
        [17, 28, "banditBrawler"],
        [15, 28, "banditMercenary"],
        [15, 29, "banditScout"],
    ]
})

levels.createLevel("chapter2-4", {
    title: "Chapter 2 - 4: Plains Ambush",
    chapter: "chapter2",
    recommendedLevel: 7,
    victory: surviveRounds(5),
    map: "map14",
    startCells,
    teamSize,
    entities: [
        [10, 1, "banditScout"],
        [18, 2, "banditScout"],
        [15, 7, "banditScout"],
        [11, 5, "banditMercenary"],
        [18, 5, "banditMercenary"],
        [15, 9, "banditBrawler"],
    ]
})

levels.createLevel("chapter2-5", {
    title: "Chapter 2 - 5: The Loyal Berserker (Mini-boss)",
    materials: miniBossMaterials,
    chapter: "chapter2",
    recommendedLevel: 7,
    music: championMusic,
    victory: pieceDefeated("Loyal Berserker", "the Loyal Berserker"),
    defeat: anyOf(allHeroesDefeated, roundLimit(6)),
    map: "map15",
    startCells: [[14, 3], [15, 3], [16, 3], [14, 4], [15, 4], [16, 4], [14, 5], [15, 5], [16, 5]],
    teamSize,
    entities: [
        [15, 27, "banditBerserker"],
        [12, 28, "banditBrawler"],
        [18, 28, "banditBrawler"],
        [15, 28, "banditMercenary"],
        [13, 29, "banditScout"],
        [17, 29, "banditScout"],
    ]
})

levels.createLevel("chapter2-6", {
    title: "Chapter 2 - 6: Bandit Camp",
    chapter: "chapter2",
    recommendedLevel: 7,
    map: "map16",
    startCells,
    teamSize,
    entities: [
        [12, 28, "banditBrawler"],
        [18, 28, "banditBrawler"],
        [14, 28, "banditMercenary"],
        [16, 28, "banditMercenary"],
        [15, 29, "banditScout"],
    ]
})

levels.createLevel("chapter2-7", {
    title: "Chapter 2 - 7: The Cages",
    chapter: "chapter2",
    recommendedLevel: 7,
    victory: reachCells([[14, 25], [15, 25], [16, 25]]),
    map: "map17",
    startCells,
    teamSize,
    entities: [
        [13, 20, "banditBrawler"],
        [17, 20, "banditBrawler"],
        [15, 17, "banditMercenary"],
        [12, 26, "banditScout"],
        [18, 26, "banditScout"],
    ]
})

levels.createLevel("chapter2-8", {
    title: "Chapter 2 - 8: Burning Village",
    chapter: "chapter2",
    recommendedLevel: 8,
    victory: surviveRounds(6),
    defeat: anyOf(allHeroesDefeated, keepAlive("Villager", "the villagers", 2)),
    map: "map18",
    startCells: [[14, 21], [15, 21], [16, 21], [14, 22], [15, 22], [16, 22], [14, 23], [15, 23], [16, 23]],
    teamSize,
    entities: [
        [14, 18, "villager", true],
        [16, 18, "villager", true],
        [10, 10, "banditBrawler"],
        [20, 10, "banditBrawler"],
        [13, 11, "banditScout"],
        [17, 11, "banditScout"],
        [12, 13, "banditMercenary"],
        [18, 13, "banditMercenary"],
        [15, 12, "banditScout"],
    ]
})

levels.createLevel("chapter2-9", {
    title: "Chapter 2 - 9: Marco's Lieutenants",
    chapter: "chapter2",
    recommendedLevel: 8,
    defeat: anyOf(allHeroesDefeated, roundLimit(7)),
    map: "map19",
    startCells,
    teamSize,
    entities: [
        [12, 18, "banditBrawler"],
        [18, 18, "banditBrawler"],
        [15, 18, "banditMercenary"],
        [15, 21, "banditMercenary"],
        [12, 22, "banditScout"],
        [18, 22, "banditScout"],
        [15, 26, "banditApprentice"],
    ]
})

levels.createLevel("chapter2-10", {
    title: "Chapter 2 - 10: Marco (Champion)",
    chapter: "chapter2",
    recommendedLevel: 8,
    finale: true,
    materials: championMaterials,
    music: championMusic,
    victory: pieceDefeated("Marco"),
    map: "map20",
    startCells: [[14, 27], [15, 27], [16, 27], [14, 28], [15, 28], [16, 28], [14, 29], [15, 29], [16, 29]],
    teamSize,
    entities: [
        [19, 4, "marco"],
        [11, 4, "banditBrawler"],
        [11, 6, "banditBrawler"],
        [17, 4, "banditMercenary"],
        [19, 6, "banditMercenary"],
        [10, 5, "banditApprentice"],
        [18, 5, "banditApprentice"],
    ]
})

levels.createLevel("chapter3-1", {
    title: "Chapter 3 - 1: The Signs",
    chapter: "chapter3",
    recommendedLevel: 9,
    map: "map21",
    startCells: [[14, 20], [15, 20], [16, 20], [14, 21], [15, 21], [16, 21], [14, 22], [15, 22], [16, 22]],
    teamSize,
    entities: [
        [15, 9, "zombie"],
        [9, 10, "zombie"],
        [21, 10, "zombie"],
        [15, 13, "zombie"],
        [12, 14, "zombie"],
        [18, 14, "zombie"],
    ]
})

levels.createLevel("chapter3-2", {
    title: "Chapter 3 - 2: Fresh Dead",
    chapter: "chapter3",
    recommendedLevel: 9,
    map: "map22",
    startCells: [[14, 25], [15, 25], [16, 25], [14, 26], [15, 26], [16, 26], [14, 27], [15, 27], [16, 27]],
    teamSize,
    entities: [
        [15, 4, "zombie"],
        [17, 6, "zombie"],
        [13, 8, "zombie"],
        [15, 11, "zombie"],
        [12, 13, "zombie"],
        [18, 13, "zombie"],
        [20, 15, "zombie"],
        [10, 16, "zombie"],
    ]
})

levels.createLevel("chapter3-3", {
    title: "Chapter 3 - 3: Old Bones",
    chapter: "chapter3",
    recommendedLevel: 9,
    map: "map23",
    startCells: [[14, 23], [15, 23], [16, 23], [14, 24], [15, 24], [16, 24], [14, 25], [15, 25], [16, 25]],
    teamSize,
    entities: [
        [12, 12, "zombie"],
        [18, 12, "zombie"],
        [9, 13, "zombie"],
        [21, 13, "zombie"],
        [13, 9, "skeleton"],
        [17, 9, "skeleton"],
        [15, 10, "skeleton"],
    ]
})

levels.createLevel("chapter3-4", {
    title: "Chapter 3 - 4: The Ossuary",
    chapter: "chapter3",
    recommendedLevel: 10,
    map: "map24",
    startCells: [[14, 23], [15, 23], [16, 23], [14, 24], [15, 24], [16, 24], [14, 25], [15, 25], [16, 25]],
    teamSize,
    entities: [
        [15, 11, "skeleton"],
        [12, 15, "skeleton"],
        [15, 15, "skeleton"],
        [18, 15, "skeleton"],
        [15, 6, "skeletonArcher"],
        [6, 13, "skeletonArcher"],
        [24, 13, "skeletonArcher"],
    ]
})

levels.createLevel("chapter3-5", {
    title: "Chapter 3 - 5: Elwen (Mini-boss)",
    chapter: "chapter3",
    recommendedLevel: 10,
    materials: miniBossMaterials,
    music: championMusic,
    victory: surviveRounds(5),
    map: "map25",
    startCells: [[14, 14], [15, 14], [16, 14], [14, 15], [15, 15], [16, 15], [14, 16], [15, 16], [16, 16]],
    teamSize,
    entities: [
        [15, 8, "elwen"],
        [13, 10, "zombie"],
        [17, 10, "zombie"],
        [10, 15, "zombie"],
        [20, 15, "zombie"],
        [14, 20, "zombie"],
        [16, 20, "zombie"],
        [19, 11, "skeleton"],
        [11, 19, "skeleton"],
    ]
})

levels.createLevel("chapter3-6", {
    title: "Chapter 3 - 6: Pursuit",
    chapter: "chapter3",
    recommendedLevel: 10,
    victory: reachCells([[16, 1], [17, 1], [18, 1]]),
    map: "map26",
    startCells: [[14, 25], [15, 25], [16, 25], [14, 26], [15, 26], [16, 26], [14, 27], [15, 27], [16, 27]],
    teamSize,
    entities: [
        [16, 8, "skeleton"],
        [13, 10, "skeleton"],
        [14, 14, "skeleton"],
        [16, 14, "skeleton"],
        [15, 19, "skeleton"],
        [17, 4, "skeletonArcher"],
    ]
})

levels.createLevel("chapter3-7", {
    title: "Chapter 3 - 7: Forgotten Knights",
    chapter: "chapter3",
    recommendedLevel: 11,
    map: "map27",
    startCells: [[14, 23], [15, 23], [16, 23], [14, 24], [15, 24], [16, 24], [14, 25], [15, 25], [16, 25]],
    teamSize,
    entities: [
        [13, 10, "forgottenKnight"],
        [17, 10, "forgottenKnight"],
        [11, 10, "skeleton"],
        [19, 10, "skeleton"],
        [15, 7, "skeletonArcher"],
    ]
})

levels.createLevel("chapter3-8", {
    title: "Chapter 3 - 8: The Old Guard",
    chapter: "chapter3",
    recommendedLevel: 11,
    map: "map28",
    startCells: [[14, 24], [15, 24], [16, 24], [14, 25], [15, 25], [16, 25], [14, 26], [15, 26], [16, 26]],
    teamSize,
    entities: [
        [5, 9, "forgottenKnight"],
        [14, 9, "forgottenKnight"],
        [16, 9, "forgottenKnight"],
        [25, 9, "forgottenKnight"],
        [15, 5, "skeletonArcher"],
        [13, 7, "skeletonArcher"],
        [17, 7, "skeletonArcher"],
    ]
})

levels.createLevel("chapter3-9", {
    title: "Chapter 3 - 9: Toward the Phylactery",
    chapter: "chapter3",
    recommendedLevel: 11,
    map: "map29",
    startCells: [[14, 25], [15, 25], [16, 25], [14, 26], [15, 26], [16, 26], [14, 27], [15, 27], [16, 27]],
    teamSize,
    entities: [
        [13, 10, "forgottenKnight"],
        [17, 10, "forgottenKnight"],
        [15, 9, "skeleton"],
        [9, 14, "skeleton"],
        [21, 14, "skeleton"],
        [8, 6, "skeletonArcher"],
        [22, 6, "skeletonArcher"],
    ]
})

levels.createLevel("chapter3-10", {
    title: "Chapter 3 - 10: Elwen's Phylactery (Champion)",
    chapter: "chapter3",
    recommendedLevel: 12,
    finale: true,
    materials: championMaterials,
    music: championMusic,
    victory: pieceDefeated("Elwen"),
    map: "map30",
    startCells: [[14, 24], [15, 24], [16, 24], [14, 25], [15, 25], [16, 25], [14, 26], [15, 26], [16, 26]],
    teamSize,
    entities: [
        [15, 5, "elwenChampion"],
        [15, 4, "phylactery"],
        [13, 8, "forgottenKnight"],
        [17, 8, "forgottenKnight"],
        [8, 7, "skeletonArcher"],
        [22, 7, "skeletonArcher"],
    ]
})

const mapAssets = import.meta.glob<string>('../public/assets/map*.glb', { query: '?url', import: 'default', eager: true })

export async function loadLevelMap(levelKey: string) {
    const map = levels.getLevel(levelKey).map
    if (maps[map])
        return
    const mapGltf = await loader.loadAsync(mapAssets[`../public/assets/${map}.glb`])
    maps[map] = mapGltf.scene
}
