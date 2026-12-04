import { describe, expect, it } from "vitest"
import { feedbackFields, feedbackParams, hasAnswer } from "./feedback"

describe("feedback", () => {
    it("sends ratings, comment and context to the form fields", () => {
        const params = feedbackParams(
            { ratings: { fun: 4, clarity: 2 }, comment: "  Too many goblins  " },
            { level: "Chapter 1 - 3: Ambush", result: "Defeat", rounds: 4, team: "Ana (Farmer, common, lv 2)" },
            "abc1234 web",
        )
        expect(params.get(feedbackFields.fun)).toBe("4")
        expect(params.get(feedbackFields.clarity)).toBe("2")
        expect(params.has(feedbackFields.difficulty)).toBe(false)
        expect(params.get(feedbackFields.comment)).toBe("Too many goblins")
        expect(params.get(feedbackFields.level)).toBe("Chapter 1 - 3: Ambush")
        expect(params.get(feedbackFields.result)).toBe("Defeat")
        expect(params.get(feedbackFields.rounds)).toBe("4")
        expect(params.get(feedbackFields.team)).toBe("Ana (Farmer, common, lv 2)")
        expect(params.get(feedbackFields.version)).toBe("abc1234 web")
    })

    it("leaves out what the lobby does not know", () => {
        const params = feedbackParams({ ratings: {}, comment: "Nice village" }, { level: "Lobby" }, "dev web")
        expect(params.get(feedbackFields.level)).toBe("Lobby")
        expect(params.has(feedbackFields.result)).toBe(false)
        expect(params.has(feedbackFields.rounds)).toBe(false)
        expect(params.has(feedbackFields.team)).toBe(false)
    })

    it("needs a rating or a comment before sending", () => {
        expect(hasAnswer({ ratings: {}, comment: "   " })).toBe(false)
        expect(hasAnswer({ ratings: { fun: 5 }, comment: "" })).toBe(true)
        expect(hasAnswer({ ratings: {}, comment: "ok" })).toBe(true)
    })
})
