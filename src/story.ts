export interface StoryPanel {
    title: string,
    text: string,
}

export const chapterStories: Record<string, StoryPanel> = {
    chapter1: {
        title: "Chapter 1: The Goblin Raids",
        text: "Smoke rises over the border farms. A goblin tribe has come up out of the Wasteland and raids the villages at the edge of the forest. The elders have lit the old summoning circle and called a new company to stand between the raiders and their homes.",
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
        intro: "The goblin camp is close. Clear its outer posts so the company can reach it.",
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
