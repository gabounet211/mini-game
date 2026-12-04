export const feedbackFormUrl = "https://docs.google.com/forms/d/e/1FAIpQLSfdMQSA7rZtiwSf8sqTZr4XprsUverdam7Okdr8ZacFQzfRiw/formResponse"

export const feedbackFields = {
    fun: "entry.592175298",
    difficulty: "entry.829712102",
    clarity: "entry.1405081425",
    comment: "entry.1259434148",
    level: "entry.1385861074",
    result: "entry.405178659",
    rounds: "entry.1875334901",
    team: "entry.1378158978",
    version: "entry.1583323291",
}

export type Rating = "fun" | "difficulty" | "clarity"

export interface FeedbackContext {
    level: string,
    result?: string,
    rounds?: number,
    team?: string,
}

export interface FeedbackAnswers {
    ratings: Partial<Record<Rating, number>>,
    comment: string,
}

export function gameVersion() {
    const desktop = (window as unknown as { desktop?: unknown }).desktop
    return __APP_VERSION__ + (desktop ? " desktop" : " web")
}

export function feedbackParams(answers: FeedbackAnswers, context: FeedbackContext, version = gameVersion()) {
    const params = new URLSearchParams()
    for (const [rating, value] of Object.entries(answers.ratings))
        params.append(feedbackFields[rating as Rating], String(value))
    if (answers.comment.trim())
        params.append(feedbackFields.comment, answers.comment.trim())
    params.append(feedbackFields.level, context.level)
    if (context.result)
        params.append(feedbackFields.result, context.result)
    if (context.rounds !== undefined)
        params.append(feedbackFields.rounds, String(context.rounds))
    if (context.team)
        params.append(feedbackFields.team, context.team)
    params.append(feedbackFields.version, version)
    return params
}

export function hasAnswer(answers: FeedbackAnswers) {
    return Object.keys(answers.ratings).length > 0 || answers.comment.trim() !== ""
}

export async function sendFeedback(answers: FeedbackAnswers, context: FeedbackContext) {
    try {
        await fetch(feedbackFormUrl, { method: "POST", mode: "no-cors", body: feedbackParams(answers, context) })
        return true
    } catch {
        return false
    }
}

const ratingLabels: [Rating, string][] = [["fun", "Fun"], ["difficulty", "Difficulty"], ["clarity", "Did you understand what to do?"]]

export class FeedbackForm {
    private panel = document.createElement('div')

    constructor(private context: () => FeedbackContext) {
        this.panel.id = 'feedbackForm'
        document.body.append(this.panel)
    }

    remove() {
        this.panel.remove()
    }

    open() {
        const answers: FeedbackAnswers = { ratings: {}, comment: "" }
        let sending = false
        const title = document.createElement('div')
        title.className = 'feedbackTitle'
        title.textContent = 'Feedback'

        const rows = ratingLabels.map(([rating, label]) => {
            const row = document.createElement('div')
            row.className = 'feedbackRating'
            const name = document.createElement('span')
            name.textContent = label
            const buttons = document.createElement('div')
            for (let value = 1; value <= 5; value++) {
                const button = document.createElement('button')
                button.textContent = String(value)
                button.addEventListener('click', () => {
                    answers.ratings[rating] = value
                    for (const other of buttons.children)
                        other.classList.toggle('selectedRating', other === button)
                    update()
                })
                buttons.append(button)
            }
            row.append(name, buttons)
            return row
        })

        const comment = document.createElement('textarea')
        comment.placeholder = 'What worked, what did not?'
        comment.rows = 5
        comment.addEventListener('input', () => {
            answers.comment = comment.value
            update()
        })
        comment.addEventListener('keydown', ev => ev.stopPropagation())

        const status = document.createElement('div')
        status.className = 'feedbackStatus'

        const sendButton = document.createElement('button')
        sendButton.textContent = 'Send'
        sendButton.addEventListener('click', async () => {
            sending = true
            update()
            status.textContent = 'Sending...'
            if (await sendFeedback(answers, this.context())) {
                status.textContent = 'Thank you!'
                setTimeout(() => this.close(), 1200)
            } else {
                status.textContent = 'Could not send. Check your connection.'
                sending = false
                update()
            }
        })

        const cancelButton = document.createElement('button')
        cancelButton.textContent = 'Cancel'
        cancelButton.addEventListener('click', () => this.close())

        const buttons = document.createElement('div')
        buttons.className = 'feedbackButtons'
        buttons.append(cancelButton, sendButton)

        const update = () => sendButton.disabled = sending || !hasAnswer(answers)
        update()

        this.panel.replaceChildren(title, ...rows, comment, status, buttons)
        this.panel.style.display = 'flex'
    }

    close() {
        this.panel.style.display = 'none'
    }
}
