import { Rarity } from "./stats"

export const summonBuildUp: Record<Rarity, number> = {
    common: 1200,
    uncommon: 1400,
    rare: 1700,
    legendary: 2600,
}

export const summonFlipDelay = 700

export function playSummon(rarity: Rarity, color: string, name: string, details: string): Promise<void> {
    return new Promise(resolve => {
        const overlay = document.createElement('div')
        overlay.id = 'summonOverlay'
        overlay.style.setProperty('--summon-color', color)

        const stage = document.createElement('div')
        stage.className = 'summonStage'
        const circle = document.createElement('div')
        circle.className = 'summonRings'
        for (let ring = 0; ring < 3; ring++) {
            const element = document.createElement('div')
            element.className = 'summonRing summonRing' + ring
            circle.append(element)
        }
        const light = document.createElement('div')
        light.className = 'summonLight'
        stage.append(circle, light)

        const card = document.createElement('div')
        card.className = 'summonCard'
        const back = document.createElement('div')
        back.className = 'summonCardBack'
        const front = document.createElement('div')
        front.className = 'summonCardFront'
        const rarityLine = document.createElement('div')
        rarityLine.className = 'summonRarity'
        rarityLine.textContent = rarity
        const nameLine = document.createElement('div')
        nameLine.className = 'summonName'
        nameLine.textContent = name
        const detailsLine = document.createElement('div')
        detailsLine.className = 'heroDetails'
        detailsLine.textContent = details
        front.append(rarityLine, nameLine, detailsLine)
        card.append(back, front)

        const hint = document.createElement('div')
        hint.className = 'summonHint heroDetails'
        hint.textContent = 'Click to continue'

        overlay.append(stage, card, hint)
        document.body.append(overlay)

        const timers: number[] = []
        let revealed = false
        const reveal = () => {
            if (revealed)
                return
            revealed = true
            timers.forEach(clearTimeout)
            overlay.classList.add('summonReveal', 'summon-' + rarity)
            timers.push(window.setTimeout(() => overlay.classList.add('summonFlipped'), summonFlipDelay))
        }
        const close = () => {
            timers.forEach(clearTimeout)
            overlay.remove()
            resolve()
        }

        requestAnimationFrame(() => overlay.classList.add('summonCharging'))
        timers.push(window.setTimeout(reveal, summonBuildUp[rarity]))
        overlay.addEventListener('click', () => {
            if (!revealed)
                reveal()
            else if (overlay.classList.contains('summonFlipped'))
                close()
            else
                overlay.classList.add('summonFlipped')
        })
    })
}
