import { describe, expect, it } from "vitest"
import { chapterStories, levelStories, storyAfter, storyBefore } from "./story"

describe("story", () => {
    it("opens a chapter with its introduction, then the level", () => {
        const panels = storyBefore("chapter1-1", "chapter1", "Chapter 1 - 1: First Steps")
        expect(panels.map(panel => panel.title)).toEqual([chapterStories.chapter1.title, "Chapter 1 - 1: First Steps"])
        expect(panels[1].text).toBe(levelStories["chapter1-1"].intro)
    })

    it("shows only the level introduction later in the chapter", () => {
        expect(storyBefore("chapter1-10", "chapter1", "Goblin Chief")).toHaveLength(1)
    })

    it("shows nothing for a level without story", () => {
        expect(storyBefore("chapter9-1", "chapter9", "Unknown")).toEqual([])
    })

    it("tells the ending only after a victory", () => {
        expect(storyAfter("chapter1-10", true)).toBe(levelStories["chapter1-10"].outro)
        expect(storyAfter("chapter1-10", false)).toBeUndefined()
    })

    it("has an introduction and an ending for each level of chapters 1 to 3", () => {
        for (let chapter = 1; chapter <= 3; chapter++) {
            expect(chapterStories["chapter" + chapter]).toBeTruthy()
            for (let level = 1; level <= 10; level++) {
                expect(levelStories["chapter" + chapter + "-" + level]?.intro).toBeTruthy()
                expect(levelStories["chapter" + chapter + "-" + level]?.outro).toBeTruthy()
            }
        }
    })
})
