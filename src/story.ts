export interface StoryPanel {
    title: string,
    text: string,
}

export const chapterStories: Record<string, StoryPanel> = {
    chapter1: {
        title: "Chapter 1: The Goblin Raids",
        text: "Smoke rose over the border farms. A goblin tribe had come up out of the Wasteland to raid the villages at the edge of the forest, and the villagers had no one to stand between the raiders and their homes. Relive the raids as they unfolded.",
    },
    chapter2: {
        title: "Chapter 2: Marco's Bandits",
        text: "Marco had been a general of the Empire until another general, Matteo, broke him. He fled to the plains where the peninsula road meets the three great powers, and gathered anyone who would follow: routed soldiers, mercenaries in search of coin, men with nowhere else to go. He meant to build an army strong enough to take back his place. The plains paid the price.",
    },
    chapter3: {
        title: "Chapter 3: The Lich's Incursion",
        text: "In the north-west duchy, at the foot of the Great Summit, the dead began to rise. Elwen had once been a healer of the Kingdom; a voice she took for Gymtar's was Teraton's, and an artifact from the Wasteland drank her heart away. Reinforcements from the capital were weeks away. Relive the incursion as it unfolded.",
    },
}

export const levelStories: Record<string, { intro?: string, outro?: string }> = {
    "chapter1-1": {
        intro: "Young goblins were seen near the well road. Drive them off before they grow bold.",
        outro: "The goblins scatter into the trees. They were scouts, not thieves: someone sent them.",
    },
    "chapter1-2": {
        intro: "The road to the mill must stay open. Walk it, and clear anything waiting along it.",
        outro: "Among the fallen lies an older goblin, better armed than the rest. The tribe is not only young ones.",
    },
    "chapter1-3": {
        intro: "Your patrol was expected. Goblins pour out of the brush on every side. Hold together until they lose their nerve.",
        outro: "The goblins pull back as suddenly as they came. Someone among them knows how to plan an ambush.",
    },
    "chapter1-4": {
        intro: "Goblin scouts are mapping the farms. Catch them before they bring what they learned back to their camp.",
        outro: "One scout carried a crude map of the valley, the village circled in charcoal.",
    },
    "chapter1-5": {
        intro: "A brute of a goblin drives the raiders on, and a villager is trapped between his band and you. Bring the villager home.",
        outro: "The brute falls. The villager says the goblins spoke of a chief who sees through fire and smoke.",
    },
    "chapter1-6": {
        intro: "The trail leads into the forest. Push through to the far clearing and see where the raiders come from.",
        outro: "From the clearing, campfires glow deep in the woods. The tribe has settled in.",
    },
    "chapter1-7": {
        intro: "While you were in the woods, the tribe struck the village itself. Hold the square and keep the villagers alive until the raid breaks.",
        outro: "The village stands, barely. The elders no longer talk of driving the goblins off. They talk of ending them.",
    },
    "chapter1-8": {
        intro: "The goblin camp is close. Clear its outer posts to open the way in.",
        outro: "Beyond the posts, a drum starts beating. The camp knows you are coming.",
    },
    "chapter1-9": {
        intro: "A runner is about to warn the whole tribe. Break through before the camp can gather.",
        outro: "The camp falls into disarray. Only the chief's tent remains, lit by a strange green fire.",
    },
    "chapter1-10": {
        intro: "The goblin chief is no warrior: he is a mage, and the tribe follows his fire. End him, and the raids end with him.",
        outro: "The chief falls and his fire dies with him. The tribe breaks apart and flees back south. For the first time in weeks, the border farms sleep in peace.",
    },
    "chapter2-1": {
        intro: "Bandits have blocked the plains road with carts and spears. Clear the road.",
        outro: "The bandits wore pieces of old Imperial armor. These were soldiers once.",
    },
    "chapter2-2": {
        intro: "A merchant's wagon is under attack on the highway. Keep the merchant alive.",
        outro: "The merchant says the bandits answer to a man called Marco, and that they grow bolder every week.",
    },
    "chapter2-3": {
        intro: "Marco's men now charge a toll on the road for the right to live. Break the toll post.",
        outro: "The toll post held a ledger: every coin goes back to Marco's camp, to pay for weapons and men.",
    },
    "chapter2-4": {
        intro: "Bandits rise from the tall grass on every side. Hold out until they break.",
        outro: "This ambush was planned like a battle, not a robbery. Marco still thinks like a general.",
    },
    "chapter2-5": {
        intro: "A berserker who never left Marco's side leads the next raid. Bring him down before he tears through the line.",
        outro: "With his last breath, the berserker swears Marco will march on the Empire again.",
    },
    "chapter2-6": {
        intro: "The trail leads to a bandit camp in the plains. Clear it.",
        outro: "The camp held more than loot: cages, and the sound of prisoners further on.",
    },
    "chapter2-7": {
        intro: "Captured villagers are being moved to be sold or pressed into service. Reach the cages before they are gone.",
        outro: "The freed prisoners say Marco takes anyone who can hold a spear, willing or not.",
    },
    "chapter2-8": {
        intro: "Marco answers by setting a village on fire. Hold the village and keep its people alive.",
        outro: "The village is ash, but its people live. Marco's lieutenants are gathering for a last stand.",
    },
    "chapter2-9": {
        intro: "Marco's lieutenants hold the road to his tent. Break them quickly, before Marco can rally the rest.",
        outro: "Only Marco's personal guard remains: two apprentices of the Empire who chose exile with him.",
    },
    "chapter2-10": {
        intro: "Marco fights in the front line, as a general of the Empire always did. His apprentices stay behind him. End his war here.",
        outro: "Marco falls without ever seeing the Empire again. Without him, his army melts back into the plains.",
    },
    "chapter3-1": {
        intro: "The village graveyard has been turned over, and the freshly buried walk again. Put them back to rest.",
        outro: "The dead did not rise by themselves. Something gave them a will that was not their own.",
    },
    "chapter3-2": {
        intro: "More fresh dead wander out of the villages, slow and without order. Stop them before they reach the living.",
        outro: "Survivors speak of a woman in healer's robes, walking among the dead as if tending the sick.",
    },
    "chapter3-3": {
        intro: "Among the zombies, older bones have begun to rise. Clear them out.",
        outro: "The older the dead, the better they obey. The skeletons move as one.",
    },
    "chapter3-4": {
        intro: "The old ossuary has emptied. Its skeletons march under a single will. Break them.",
        outro: "The bones carried old Kingdom marks. Elwen is raising the duchy's own history against it.",
    },
    "chapter3-5": {
        intro: "Elwen herself comes forward. No weapon wounds her, and the dead she raises never stay down. Survive until she withdraws.",
        outro: "Elwen does not fall; she withdraws. But she does not retreat toward her army. She turns back toward the hospice where she once healed the sick.",
    },
    "chapter3-6": {
        intro: "Follow Elwen's trail before it goes cold. Her skeletons stand in formation to slow you down. Reach the far side.",
        outro: "Her trail leads to the old hospice. Whatever keeps her alive was left where her healing began.",
    },
    "chapter3-7": {
        intro: "Knights of the Kingdom's founding rise from their tombs, their heraldry centuries old. They obey without a will of their own.",
        outro: "These were the duchy's first defenders. Elwen has made them her own.",
    },
    "chapter3-8": {
        intro: "More forgotten knights block the road to the hospice. Break the old guard.",
        outro: "Beyond the knights, the hospice is in sight. Its windows glow with a light that is not fire.",
    },
    "chapter3-9": {
        intro: "The last of Elwen's dead stand between you and the hospice. Clear the way to the phylactery.",
        outro: "Inside the hospice lies the artifact: her heart, her doubts, her remorse, everything she gave up to live without them.",
    },
    "chapter3-10": {
        intro: "Elwen stands before her phylactery. While it holds, she cannot die, and she will not stray far from it. Hold her back and destroy it.",
        outro: "The phylactery shatters, and Elwen is only a woman again for a moment, before she is nothing at all. The dead of the duchy lie still.",
    },
}

export function storyBefore(levelKey: string, chapter: string, title: string): StoryPanel[] {
    const panels: StoryPanel[] = []
    const chapterStory = chapterStories[chapter]
    if (chapterStory && levelKey === chapter + "-1")
        panels.push(chapterStory)
    const intro = levelStories[levelKey]?.intro
    if (intro)
        panels.push({ title, text: intro })
    return panels
}

export function storyAfter(levelKey: string, victory: boolean) {
    return victory ? levelStories[levelKey]?.outro : undefined
}

export function showStory(panels: StoryPanel[]) {
    if (!panels.length)
        return
    const overlay = document.createElement('div')
    overlay.id = 'storyPanel'
    let index = 0
    const show = () => {
        const panel = panels[index]
        const title = document.createElement('div')
        title.className = 'storyTitle'
        title.textContent = panel.title
        const text = document.createElement('p')
        text.className = 'storyText'
        text.textContent = panel.text
        const button = document.createElement('button')
        button.textContent = index < panels.length - 1 ? 'Next' : 'Continue'
        button.addEventListener('click', () => {
            index++
            if (index < panels.length)
                show()
            else
                overlay.remove()
        })
        overlay.replaceChildren(title, text, button)
    }
    show()
    document.body.append(overlay)
}
