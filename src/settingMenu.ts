import { VolumeKind } from "./audioManager"
import { clearSave } from "./save"
import { desktop } from "./desktop"
import { FeedbackContext, FeedbackForm } from "./feedback"

export interface VolumeControl {
    volumes: Record<VolumeKind, number>,
    setVolume(kind: VolumeKind, value: number): void,
}

export class SettingMenu {
    private button = document.createElement('button')
    private menu = document.createElement('div')
    private volumeSliders = new Map<VolumeKind, HTMLInputElement>()
    private listeners = new AbortController()
    private feedback: FeedbackForm

    constructor(private audio: () => VolumeControl, feedbackContext: () => FeedbackContext) {
        this.feedback = new FeedbackForm(feedbackContext)
        this.button.id = 'setting'
        this.button.textContent = 'Setting'
        this.button.addEventListener('click', () => this.setVisible(this.menu.style.display !== 'flex'))
        document.body.append(this.button)
        document.addEventListener('keydown', ev => {
            if (ev.key === 'Escape')
                this.setVisible(this.menu.style.display !== 'flex')
        }, { signal: this.listeners.signal })
        this.build()
    }

    remove() {
        this.listeners.abort()
        this.button.remove()
        this.menu.remove()
        this.feedback.remove()
    }

    openFeedback() {
        this.setVisible(false)
        this.feedback.open()
    }

    private build() {
        this.menu.id = 'settingMenu'

        const resumeButton = document.createElement('button')
        resumeButton.textContent = 'Resume'
        resumeButton.addEventListener('click', () => this.setVisible(false))
        this.menu.append(resumeButton)

        const volumes: [VolumeKind, string][] = [['main', 'Main volume'], ['sfx', 'SFX volume'], ['music', 'Music volume']]
        for (const [kind, name] of volumes) {
            const row = document.createElement('label')
            row.textContent = name
            const slider = document.createElement('input')
            slider.type = 'range'
            slider.min = '0'
            slider.max = '1'
            slider.step = '0.01'
            slider.addEventListener('input', () => this.audio().setVolume(kind, Number(slider.value)))
            this.volumeSliders.set(kind, slider)
            row.append(slider)
            this.menu.append(row)
        }

        const feedbackButton = document.createElement('button')
        feedbackButton.textContent = 'Feedback'
        feedbackButton.addEventListener('click', () => this.openFeedback())
        this.menu.append(feedbackButton)

        const resetButton = document.createElement('button')
        resetButton.textContent = 'Reset save'
        resetButton.addEventListener('click', () => {
            clearSave()
            location.reload()
        })
        this.menu.append(resetButton)

        const quitButton = document.createElement('button')
        quitButton.textContent = 'Quit Game'
        quitButton.disabled = !desktop
        quitButton.addEventListener('click', () => desktop?.quit())
        this.menu.append(quitButton)

        document.body.append(this.menu)
    }

    private setVisible(visible: boolean) {
        this.menu.style.display = visible ? 'flex' : 'none'
        if (!visible)
            return
        for (const [kind, slider] of this.volumeSliders)
            slider.value = String(this.audio().volumes[kind])
    }
}
