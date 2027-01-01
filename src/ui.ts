import { fullName, nameWithClass } from "./heroName"
import { traitRows, traits } from "./trait"
import { personalityNames } from "./bark"
import { heavyDoubt, maxDoubt } from "./doubt"
import { Action, canUse, describeAction, spendAction } from "./action"
import { objectiveText } from "./endCondition"
import { Game } from "./game"
import { Piece } from "./piece"
import { characterClasses, undeadBonus } from "./characterClass"
import { willAuraSize, willDrain } from "./lich"
import { describeEffect } from "./effect"
import { itemName } from "./items"
import { SettingMenu } from "./settingMenu"
import { FeedbackContext } from "./feedback"
import { levels } from "./gltf"
import { storyAfter } from "./story"
import { gestureTarget, isMightyFoe, LastGesture } from "./lastGesture"



const barkDuration = 2200
const barkHeight = 1.1

export class Ui {

    private actionButtons = document.createElement('div')
    private endTurnButton = document.createElement('button')
    private partyCards = document.createElement('div')
    private cards = new Map<Piece, { element: HTMLDivElement, health: HTMLDivElement, bar: HTMLDivElement, doubt: HTMLDivElement, doubtBar: HTMLDivElement }>()
    private sheet = document.createElement('div')
    private sheetName = document.createElement('div')
    private sheetHealth = document.createElement('div')
    private sheetHealthBar = this.createBar()
    private sheetPoints = document.createElement('div')
    private sheetDetails = document.createElement('div')
    private inspected: Piece | undefined
    private endScreen = document.createElement('div')
    private turnBanner = document.createElement('div')
    private traitBanner = document.createElement('div')
    private traitReveals: string[] = []
    private barkBubble = document.createElement('div')
    private speaker?: { piece: Piece, rank: number, until: number }
    private objective = document.createElement('div')
    private actionButtonsByAction = new Map<Action, HTMLButtonElement>()
    private bannerTimeout: number | undefined
    private endScreenShown = false
    private setting: SettingMenu

    constructor(public game: Game) {
        this.partyCards.id = 'partyCards'
        document.body.append(this.partyCards)

        this.sheet.id = 'characterSheet'
        this.sheetDetails.className = 'sheetDetails'
        this.sheet.append(this.sheetName, this.sheetHealth, this.sheetHealthBar.element, this.sheetPoints, this.sheetDetails)
        document.body.append(this.sheet)

        this.setting = new SettingMenu(() => this.game.audio, () => this.feedbackContext())

        this.endTurnButton.id = 'endTurn'
        this.endTurnButton.textContent = 'End turn'
        this.endTurnButton.addEventListener('click', () => this.game.endTurn())
        document.body.append(this.endTurnButton)

        this.actionButtons.id = 'thoseAreTheAction'
        document.body.append(this.actionButtons)

        this.endScreen.id = 'endScreen'
        document.body.append(this.endScreen)

        this.turnBanner.id = 'turnBanner'
        this.traitBanner.id = 'traitBanner'
        this.barkBubble.id = 'barkBubble'
        document.body.append(this.turnBanner, this.traitBanner, this.barkBubble)

        this.objective.id = 'objective'
        document.body.append(this.objective)

    }

    update() {
        this.updateObjective()
        this.updateCards()
        this.updateSheet()
        this.updateEndScreen()
        this.updateBark()
    }

    private updateObjective() {
        const logic = this.game.gameLogic
        const limit = logic.victory.rounds ?? logic.defeat.rounds
        const round = logic.state === "Placement" ? '' : ' · Round ' + (limit ? Math.min(logic.round, limit) + '/' + limit : logic.round)
        const text = 'Objective: ' + objectiveText(logic.victory, logic.defeat) + round
        if (this.objective.textContent !== text)
            this.objective.textContent = text
    }

    private updateEndScreen() {
        const state = this.game.gameLogic.state
        if (this.endScreenShown || (state !== "Victory" && state !== "Defeat"))
            return
        this.endScreenShown = true
        const title = document.createElement('div')
        title.className = 'endTitle'
        title.textContent = state
        const reward = document.createElement('div')
        reward.className = 'endRewards'
        reward.append(...this.game.gameLogic.rewards.map(line => {
            const row = document.createElement('div')
            row.textContent = line
            return row
        }))
        const outro = storyAfter(this.game.gameLogic.levelKey, state === "Victory")
        const story = document.createElement('p')
        story.className = 'storyText'
        story.textContent = outro ?? ''
        const lobbyButton = document.createElement('button')
        lobbyButton.textContent = 'Back to lobby'
        lobbyButton.addEventListener('click', () => location.reload())
        const feedbackButton = document.createElement('button')
        feedbackButton.textContent = 'Give feedback'
        feedbackButton.addEventListener('click', () => this.setting.openFeedback())
        const buttons = document.createElement('div')
        buttons.className = 'endButtons'
        buttons.append(feedbackButton, lobbyButton)
        this.endScreen.append(title, ...(outro ? [story] : []), reward, buttons)
        setTimeout(() => this.endScreen.style.display = 'flex', 2500)
    }

    private feedbackContext(): FeedbackContext {
        const logic = this.game.gameLogic
        const result = logic.state === "Victory" || logic.state === "Defeat" ? logic.state : logic.state === "Placement" ? "Placement" : "In progress"
        const team = logic.heroes.map(hero => hero.name + " (" + (hero.character.characterClass ?? hero.character.entity) + ", " + hero.character.rarity + ", lv " + hero.character.level + ")").join("; ")
        return { level: levels.getLevel(logic.levelKey).title, result, rounds: logic.round, team }
    }

    showSheet(piece: Piece | undefined) {
        this.inspected = piece
        this.sheet.style.display = piece ? 'flex' : 'none'
        if (!piece)
            return
        this.sheetName.textContent = this.pieceTitle(piece, fullName(piece.character)) + ' (' + piece.character.rarity + ')'
        this.sheetDetails.replaceChildren(
            this.createSection('Attributes', [...(piece.effects.length ? [['Effects', piece.effects.map(describeEffect).join(', ')] as [string, string]] : []), ['Level', piece.character.level], ['Talent', piece.character.talent ? this.formatName(piece.character.talent) : '-'], ...(piece.character.personality ? [['Personality', personalityNames[piece.character.personality]] as [string, string]] : []), ['Ms', piece.movePoints + ' / ' + piece.moveRange]]),
            ...(piece.player && piece.character.traits ? [this.createSection('Traits', traitRows(piece.character, piece.revealedTraits), 'sheetActions')] : []),
            this.createSection('Stats', Object.entries(piece.stats).map(([name, value]) => [this.formatName(name), value]), 'sheetGrid'),
            this.createSection('Equipment', [['Weapon', (piece.character.equipment.weapon ? itemName(piece.character.equipment.weapon) : '-')], ['Armor', (piece.character.equipment.armor ? itemName(piece.character.equipment.armor) : '-')], ['Jewelry', (piece.character.equipment.jewelry ? itemName(piece.character.equipment.jewelry) : '-')]]),
            this.createSection('Actions', [...(piece.inspiresAllies ? [['Inspire allies', '+1 damage'] as [string, string]] : []), ...(piece.slaysUndead ? [['Slays undead', '+' + undeadBonus + ' damage'] as [string, string]] : []), ...(piece.config.undead ? [['Undead', 'no doubt: ignores willpower loss'] as [string, string]] : []), ...(piece.invulnerable ? [['Undying', 'cannot lose HP'] as [string, string]] : []), ...(piece.config.phylactery ? [['Phylactery', 'the lich cannot lose HP while it stands'] as [string, string]] : []), ...(piece.config.lich ? [['Lich', 'raises the fallen dead, willpower -' + willDrain + ' to heroes within ' + willAuraSize + ' cells'] as [string, string]] : []), ...piece.actions.map(action => [this.formatName(action.name), describeAction(action)] as [string, string])], 'sheetActions'),
        )
    }

    private createSection(title: string, rows: [string, string | number][], layout?: string) {
        const section = document.createElement('div')
        section.className = 'sheetSection' + (layout ? ' ' + layout : '')
        const heading = document.createElement('div')
        heading.className = 'sheetTitle'
        heading.textContent = title
        section.append(heading)
        for (const [label, value] of rows) {
            const row = document.createElement('div')
            row.className = 'sheetRow'
            const name = document.createElement('span')
            name.textContent = label
            const content = document.createElement('span')
            content.textContent = String(value)
            row.append(name, content)
            section.append(row)
        }
        return section
    }

    private updateSheet() {
        const piece = this.inspected
        if (!piece)
            return
        if (piece.healt <= 0) {
            this.showSheet(undefined)
            return
        }
        this.setText(this.sheetHealth, 'HP: ' + Math.max(0, piece.healt) + '/' + piece.maxHealt)
        this.setBar(this.sheetHealthBar.fill, piece.healt, piece.maxHealt)
        this.setText(this.sheetPoints, this.pointsText(piece))
    }

    private pointsText(piece: Piece) {
        return 'AP: ' + piece.actionPoints + '/' + piece.maxActionPoints + (piece.usesConcentration ? ' · Concentration: ' + piece.concentration + '/' + piece.maxConcentration : '')
    }

    private setText(element: HTMLElement, text: string) {
        if (element.textContent !== text)
            element.textContent = text
    }

    private updateCards() {
        const pieces = this.game.gameLogic.grid.getPieces(true)
        for (const [piece, card] of this.cards) {
            if (!pieces.includes(piece)) {
                card.element.remove()
                this.cards.delete(piece)
            }
        }
        for (const piece of pieces) {
            if (!this.cards.has(piece))
                this.cards.set(piece, this.createCard(piece))
        }
        for (const [piece, card] of this.cards) {
            card.element.classList.toggle('selected', piece === this.game.selector.selected)
            this.setText(card.health, 'HP: ' + Math.max(0, piece.healt) + '/' + piece.maxHealt)
            this.setBar(card.bar, piece.healt, piece.maxHealt)
            this.setText(card.doubt, 'Doubt: ' + piece.doubt + '/' + maxDoubt)
            this.setBar(card.doubtBar, piece.doubt, maxDoubt)
            card.doubt.classList.toggle('heavyDoubt', piece.doubt >= heavyDoubt)
        }
    }

    private pieceTitle(piece: Piece, name = piece.character.name) {
        const characterClass = piece.character.characterClass
        return name && characterClass ? nameWithClass(name, characterClasses[characterClass].name) : piece.name
    }

    private createCard(piece: Piece) {
        const element = document.createElement('div')
        element.className = 'partyCard'
        element.addEventListener('click', () => this.game.selector.selectPiece(piece))
        const name = document.createElement('div')
        name.textContent = this.pieceTitle(piece)
        const health = document.createElement('div')
        const bar = this.createBar()
        const doubt = document.createElement('div')
        doubt.className = 'doubtText'
        const doubtBar = this.createBar()
        doubtBar.fill.classList.add('doubtFill')
        element.append(name, bar.element, health)
        if (!piece.config.npc)
            element.append(doubtBar.element, doubt)
        this.partyCards.append(element)
        return { element, health, bar: bar.fill, doubt, doubtBar: doubtBar.fill }
    }

    private createBar() {
        const element = document.createElement('div')
        element.className = 'bar'
        const fill = document.createElement('div')
        fill.className = 'barFill'
        element.append(fill)
        return { element, fill }
    }

    private setBar(fill: HTMLElement, value: number, max: number) {
        const width = Math.max(0, Math.min(100, value / max * 100)) + '%'
        if (fill.style.width !== width)
            fill.style.width = width
    }

    private formatName(name: string) {
        const words = name.replace(/([A-Z])/g, ' $1').trim()
        return words.charAt(0).toUpperCase() + words.slice(1)
    }

    setEndTurnLabel(text: string) {
        this.endTurnButton.textContent = text
    }

    showBanner(text: string) {
        this.turnBanner.textContent = text
        this.turnBanner.classList.remove('visible')
        void this.turnBanner.offsetWidth
        this.turnBanner.classList.add('visible')
        clearTimeout(this.bannerTimeout)
        this.bannerTimeout = window.setTimeout(() => this.turnBanner.classList.remove('visible'), 1500)
    }

    showBark(piece: Piece, text: string, rank: number) {
        if (this.speaker && this.speaker.piece.healt > 0 && performance.now() < this.speaker.until && rank <= this.speaker.rank)
            return false
        this.speaker = { piece, rank, until: performance.now() + barkDuration }
        this.barkBubble.textContent = text
        return true
    }

    private updateBark() {
        if (this.speaker && (this.speaker.piece.healt <= 0 || performance.now() >= this.speaker.until))
            this.speaker = undefined
        const point = this.speaker?.piece.obj.position.clone().setY(barkHeight).project(this.game.camera)
        const visible = !!point && point.z < 1 && Math.abs(point.x) < 1 && Math.abs(point.y) < 1
        this.barkBubble.classList.toggle('visible', visible)
        if (!point || !visible)
            return
        const half = this.barkBubble.offsetWidth / 2
        this.barkBubble.style.left = Math.max(half, Math.min(window.innerWidth - half, (point.x + 1) / 2 * window.innerWidth)) + 'px'
        this.barkBubble.style.top = (1 - point.y) / 2 * window.innerHeight + 'px'
    }

    announceTrait(piece: Piece, key: string) {
        this.announce(piece.name + ' ' + traits[key].phrase + '!')
        if (this.inspected === piece)
            this.showSheet(piece)
    }

    announce(text: string) {
        this.traitReveals.push(text)
        if (this.traitReveals.length === 1)
            this.showNextTrait()
    }

    private showNextTrait() {
        this.traitBanner.classList.toggle('visible', !!this.traitReveals.length)
        if (!this.traitReveals.length)
            return
        this.traitBanner.textContent = this.traitReveals[0]
        setTimeout(() => {
            this.traitReveals.shift()
            this.showNextTrait()
        }, 2200)
    }

    setActionsVisible(visible: boolean) {
        this.actionButtons.style.display = visible ? 'flex' : 'none'
    }

    askLastGesture(piece: Piece, alone: boolean) {
        return new Promise<LastGesture>(resolve => {
            const target = gestureTarget(piece)
            const text = (className: string, content: string) => {
                const element = document.createElement('p')
                element.className = className
                element.textContent = content
                return element
            }
            const overlay = document.createElement('div')
            overlay.id = 'gestureOverlay'
            const panel = document.createElement('div')
            panel.className = 'scenePanel'
            const option = (gesture: LastGesture, label: string, detail: string, enabled: boolean) => {
                const button = document.createElement('button')
                button.className = 'sceneChoice'
                button.disabled = !enabled
                button.append(text('sceneLabel', label), text('heroDetails', detail))
                button.addEventListener('click', () => {
                    overlay.remove()
                    resolve(gesture)
                })
                return button
            }
            panel.append(
                text('storyTitle', 'Last gesture'),
                text('storyText', piece.name + ' is about to fall. Once in a life, a hero can refuse to go quietly.'),
                option("holdOn", 'Hold on', 'Stays up with 1 HP, free of harmful effects, but keeps a permanent scar', true),
                option("takeAlong", target ? 'Take ' + target.name + ' along' : 'Take the enemy along', !target
                    ? 'No enemy can be taken along'
                    : (isMightyFoe(target) ? 'Falls for good, but deals ' + piece.maxHealt + ' damage to ' + target.name : 'Falls for good, but ' + target.name + ' falls too') + (alone ? '. No one else is standing: the combat will be lost' : ''), !!target),
            )
            overlay.append(panel)
            document.body.append(overlay)
        })
    }

    setTargeting(action: Action | undefined) {
        for (const [buttonAction, button] of this.actionButtonsByAction)
            button.classList.toggle('selectedAction', buttonAction === action)
        document.body.classList.toggle('targeting', !!action)
    }

    setActions(actions: Action[]) {
        this.actionButtons.innerHTML = ''
        this.actionButtonsByAction.clear()
        const piece = this.game.selector.selected
        if (!piece)
            return

        const status = document.createElement('div')
        status.className = 'actionStatus'
        const health = document.createElement('div')
        health.textContent = 'HP: ' + Math.max(0, piece.healt) + '/' + piece.maxHealt
        const bar = this.createBar()
        this.setBar(bar.fill, piece.healt, piece.maxHealt)
        const points = document.createElement('div')
        points.textContent = this.pointsText(piece)
        status.append(health, bar.element, points)
        this.actionButtons.append(status)

        for (let index = 0; index < actions.length; index++) {
            const element = actions[index];

            const attackBouton = document.createElement('button');
            const cooldown = piece.cooldowns.get(element)
            const actionName = document.createElement('span')
            actionName.textContent = this.formatName(element.name)
            const actionCost = document.createElement('span')
            actionCost.className = 'actionCost'
            actionCost.textContent = element.cost + ' AP' + (element.concentration ? ' · ' + element.concentration + ' C' : '') + (cooldown ? ' · ' + cooldown + 't' : '')
            attackBouton.append(actionName, actionCost)
            attackBouton.title = describeAction(element)
            attackBouton.disabled = !canUse(piece, element)
            this.actionButtons.append(attackBouton);
            this.actionButtonsByAction.set(element, attackBouton)
            attackBouton.addEventListener('click', () =>{
                if (this.game.busy || !canUse(piece, element))
                    return
                if (element.needsTarget) {
                    this.game.selector.startTargeting(element)
                    return
                }
                piece.beginSkill(element.name)
                element.action(this.game, undefined, piece)
                spendAction(piece, element)
                this.game.gameLogic.grid.removeDead()
                this.game.settleLastGestures()
                if (piece.healt <= 0)
                    this.game.selector.unselect()
                else
                    this.setActions(piece.actions)
            }
            )
        }
    }
}

