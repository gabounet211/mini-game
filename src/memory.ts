import type { Character } from "./character"
import { characterClasses, rarityTier } from "./characterClass"
import { Nation } from "./nation"

export interface MemoryUnlock {
    level?: number,
    classChanges?: number,
}

export const memoryUnlocks: MemoryUnlock[] = [{ level: 1 }, { level: 3 }, { level: 5 }, { classChanges: 1 }, { classChanges: 2 }]

interface ClassMemories {
    origin: Partial<Record<Nation, string>>,
    fragments: string[],
}

export const heroMemories: Record<string, ClassMemories> = {
    farmer: {
        origin: {
            soh: "I worked my father's fields in a barony of the Kingdom. Twice a year the baron's men rode by to count the sheaves, and twice a year we bowed to the lion banner and hoped the harvest had been enough.",
            alpheim: "Our farm sat at the edge of a sacred grove in Alpheim. We never cut its trees. My mother left the first bread of every harvest at its roots, for whichever god was listening.",
            empire: "In the Empire, the fields belong to whichever general holds the region this year. I farmed the same land under three of them. Only the color of the tax collectors' cloaks ever changed.",
            goldenCounts: "I grew grain for the merchant houses of the Golden Counts. A buyer set the price before the seed was even in the ground, and we learned to read contracts before we learned to read the sky.",
        },
        fragments: [
            "Dawn was the only clock I knew. Up before the light, water the animals, walk the rows. I can still tell rain is coming from the smell of the soil.",
            "One summer the river flooded and took half the field with it. My father did not curse. He picked up a shovel and said: the land gives back to those who stay.",
            "I used to drive wolves from the flock with nothing but a pitchfork and a loud voice. I thought that was courage. Now I know it was only the start of it.",
            "I still dream of the farm: the creak of the gate, the bread cooling on the sill. Whatever I fight for now, that is what it looks like.",
        ],
    },
    lumberjack: {
        origin: {
            soh: "I felled timber for the Kingdom's fortresses. Every beam of the great wall was once a tree, my foreman liked to say, and half of them came down by our axes.",
            alpheim: "In Alpheim you do not cut a tree without asking. Our camp sat in silence before each felling, and the elders chose which trunks the forest could spare.",
            empire: "The Empire always needs wood: for palisades, for siege towers, for the pyres after battle. Our camp followed the armies, and the armies never stopped moving.",
            goldenCounts: "I cut lumber for a trading house in the Golden Counts. Every log was branded with the house's mark before it reached the river, so no rival could claim it downstream.",
        },
        fragments: [
            "The sound of a good swing is different from a bad one. My first year, the old woodsmen laughed at mine. By the third, they stopped laughing and started listening.",
            "A tree once fell the wrong way and pinned my friend beneath it. Four of us lifted it. I have never felt that strong again, and I have never been more afraid.",
            "An axe is not a weapon, my master told me. It is patience with an edge. I did not understand him until I had to face something that was not a tree.",
            "When I close my eyes I smell resin and woodsmoke, and I hear the forest go quiet after the last tree falls. I carry that silence with me.",
        ],
    },
    hunter: {
        origin: {
            soh: "Hunting in the Kingdom's forests belongs to the nobles. I hunted for a baron's table, and learned early that a commoner caught with a deer of his own would lose a hand.",
            alpheim: "I learned to hunt with the elves of Alpheim, who thank the animal before the arrow flies. Take only what you need, they said, and the forest will keep feeding you.",
            empire: "In the Empire I hunted to feed my village after the soldiers had taken the grain. Some winters, my bow was all that stood between us and hunger.",
            goldenCounts: "I sold furs and meat in the markets of the Golden Counts. The beastfolk traders there knew the woods better than any of us, and paid well for honest pelts.",
        },
        fragments: [
            "Wind in your face, never at your back. Step on the roots, not the leaves. I learned more from failed hunts than from good ones.",
            "Once I tracked a wounded stag for three days. When I found it, wolves had found it first. I walked home empty-handed, but I knew every trail of that valley.",
            "A hunter waits. That is the whole of the craft. I waited hours in the cold for one clean shot, and I learned that most battles are won the same way.",
            "My father's bow still hangs above the hearth back home, unstrung. I always thought I would take it down one day. Maybe that day is still coming.",
        ],
    },
    miner: {
        origin: {
            soh: "I worked the iron mines in the mountains of the Kingdom. The ore went to the smiths, the smiths made armor, and the armor went to knights who never knew our names.",
            alpheim: "I dug alongside the dwarves of Alpheim. They sang to the stone before every new tunnel, and they never let a human apprentice go deeper than the third level.",
            empire: "The Empire's mines run day and night. I swung a pick beside prisoners of war and paid men alike, and down in the dark no one could tell which was which.",
            goldenCounts: "I mined for a merchant house of the Golden Counts. They paid by the cart, so we learned to tell good ore from rock by its weight in the hand.",
        },
        fragments: [
            "Underground, you learn to trust the creak of the beams and the taste of the air. A miner who stops listening does not come back up.",
            "One day the tunnel collapsed behind us. Six of us sat in the dark for two days, sharing one lamp and one flask, until we heard the picks on the other side.",
            "In the deep tunnels we sometimes found veins of strange metal that hummed in the hand. The foreman took them away without a word. I have wondered ever since what they were.",
            "I remember the first time I came up after a long shift and saw the sky. I promised myself I would never take it for granted. I still haven't.",
        ],
    },
    herbGatherer: {
        origin: {
            soh: "In my village in the Kingdom, the priest of Gymtar prayed for the sick, and I brewed what actually helped. We never argued about which of us did more.",
            alpheim: "Alpheim's woods are full of plants that heal and plants that kill, often growing side by side. My grandmother taught me both, and made me promise to use only one.",
            empire: "Villages of the Empire have no healers to spare; the armies take them all. So people came to me, with my baskets of roots and leaves, and I did what I could.",
            goldenCounts: "In the Golden Counts, the alchemists of the great houses buy the rare herbs. I sold them what I gathered, and kept the common ones for the village, who could not pay.",
        },
        fragments: [
            "Moss for wounds, willow bark for fever, nightshade for nothing at all. I can still recite the lists I learned as a child, one plant at a time.",
            "One winter a fever swept the village. I went from house to house for a week without sleeping. I saved many. I still remember the ones I didn't.",
            "A salve can heal, poison or numb; it depends only on the hand that mixes it. I learned that the day I saw what a stranger did with my recipes.",
            "Every spring I walked the same path into the hills to find the first flowers. If I ever see that path again, I will know I made it home.",
        ],
    },
    soldier: {
        origin: {
            soh: "I served in the march of the south, on the great wall. For years we watched the Empire's banners on the other side and met them only in skirmishes, but every night someone kept watch.",
            empire: "I enlisted in a general's army because it fed me. In the Empire, strength is respect, and a soldier who survives enough battles is worth more than a noble with none.",
        },
        fragments: [
            "Drills at dawn, drills at dusk. Shield up, step, strike, step. My sergeant said the body remembers what the mind forgets in battle. He was right.",
            "In my first real battle, the man beside me fell in the first minute. I held the line anyway, because the man on my other side was still standing.",
            "I was taught to follow orders. Somewhere along the way I started to understand why they were given, and that changed what kind of soldier I wanted to be.",
            "My old unit sang a marching song I can no longer remember the words to. Only the rhythm is left. I still keep step to it.",
        ],
    },
    apprentice: {
        origin: {
            alpheim: "I studied at one of the schools of Alpheim. The masters there believe magic is understanding: you must see the fire clearly in your mind before it will ever burn in your hand.",
            empire: "In the Empire, mages serve the generals. I was apprenticed to a battle mage who cared more about how fast I could throw a spark than about whether I understood it.",
        },
        fragments: [
            "My first spell was a light no bigger than a candle flame. It went out after a breath. I cried, then tried again for the rest of the night.",
            "I once tried a spell far beyond me. My master found me unconscious on the floor, my hands burned. He did not scold me; he only said: now you know where your limit is.",
            "Will and understanding, my master always said: one to push the magic, one to shape it. I finally feel both at once, and the world looks different.",
            "I left my notebooks behind, full of half-finished spells and doodles in the margins. Sometimes I wish I could tell that young student it was worth it.",
        ],
    },
    bard: {
        origin: {
            soh: "I sang the ballads of the great tournament in the taverns of the Kingdom. Knights paid well to hear their own names, and better to hear their rivals' forgotten.",
            alpheim: "In Alpheim I learned the old songs of the elves, which are less music than memory: each verse tells where a tribe came from and what it swore never to forget.",
            empire: "In the Empire, I marched with a general's army and sang the soldiers into battle. A good war song, I learned, is worth a dozen spears.",
            goldenCounts: "I played the markets and the merchants' feasts of the Golden Counts. Coin falls easily there for whoever can make a crowd stop and listen.",
        },
        fragments: [
            "I can still hear my first lute: cracked, out of tune, bought with a month of wages. I loved it more than any instrument since.",
            "Once a whole tavern sang my song back to me, a song I had written myself. I had to stop playing; I could not see the strings.",
            "A song can lift a heart or break it. I used to choose the one that paid. Now I choose the one that is needed.",
            "There is a melody I have never finished. I play its first notes when I am alone. Maybe it is waiting for an ending worth singing.",
        ],
    },
    scout: {
        origin: {
            soh: "I trained with the Kingdom's border scouts along the great wall, slipping out at night to count the campfires on the Empire's side and coming back before dawn.",
            alpheim: "In Alpheim I ran messages between the tribes of the confederation, through forests where a stranger could walk for days without finding a path.",
            empire: "The Empire's generals live and die by their scouts. I rode ahead of a marching army, and more than once I was the first to see the enemy, and the first they saw.",
            goldenCounts: "I scouted roads for the caravans of the Golden Counts and sold what I learned to whichever mercenary company paid best. Information, the merchants say, is the finest trade good.",
        },
        fragments: [
            "Move light, eat cold, never light a fire you don't need. I can still sleep anywhere, and wake at the snap of a twig.",
            "Once I came back from a mission to find the camp I had left burned. I had seen the enemy coming. I simply came back too late.",
            "A scout's job is to see and return. For years I thought that meant never getting involved. Now I know that what you see makes you responsible.",
            "I remember a hilltop at dawn where I could see three territories at once. I thought the world was enormous then. I still do.",
        ],
    },
    tracker: {
        origin: {
            soh: "I hunted in the Kingdom's forests until a duke's levy took me to track deserters and raiders. The prey changed; the trail did not.",
            alpheim: "In Alpheim I tracked beasts that wandered too close to the villages. The elves taught me that every creature leaves a story in the ground, if you know how to read it.",
            empire: "I was a hunter until a general's army came through and needed someone to follow the enemy. In the Empire, you do not refuse a general.",
            goldenCounts: "In the Golden Counts, merchant houses pay trackers to find stolen goods and the thieves who took them. I was good at it, and it paid better than hunting.",
        },
        fragments: [
            "Broken grass, a turned stone, a print half-filled with water. I learned to read a trail the way scholars read books: slowly, and twice.",
            "I once followed a trail for a week only to find it led back to my own camp. My quarry had been tracking me the whole time. I have never felt so small.",
            "I hunted to eat, then I tracked to serve. Now I follow trails that lead somewhere I choose.",
            "I still walk with my eyes on the ground. Somewhere behind me is the trail that led me here, and I have not forgotten where it started.",
        ],
    },
}

export function isMemoryUnlocked(level: number, classChanges: number, unlock: MemoryUnlock) {
    return level >= (unlock.level ?? 0) && classChanges >= (unlock.classChanges ?? 0)
}

export function unlockedMemoryCount(character: Character) {
    return memoryUnlocks.filter(unlock => isMemoryUnlocked(character.level, character.classChanges.length, unlock)).length
}

export function memoryTexts(origin: string | undefined, nation: Nation | undefined) {
    const memories = origin ? heroMemories[origin] : undefined
    if (!memories)
        return []
    const first = (nation && memories.origin[nation]) ?? Object.values(memories.origin)[0]!
    return [first, ...memories.fragments]
}

export function memoryUnlockText(unlock: MemoryUnlock) {
    if (unlock.classChanges)
        return unlock.classChanges === 1 ? 'Unlocks with the first class change' : 'Unlocks with the second class change'
    return 'Unlocks at level ' + unlock.level
}

export function findOrigin(character: Character) {
    if (character.origin)
        return character.origin
    const tier = rarityTier[character.rarity]
    const isStarting = (key: string | undefined) => !!key && characterClasses[key]?.starting && characterClasses[key].tier === tier
    if (!character.classChanges.length && isStarting(character.characterClass))
        return character.characterClass
    return Object.values(character.skills ?? {}).map(skill => skill.from).find(isStarting)
}
