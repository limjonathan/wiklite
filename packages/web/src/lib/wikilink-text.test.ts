import { describe, expect, it } from "vitest"

import { containsWikilink, splitWikilinkText } from "./wikilink-text.js"

describe("splitWikilinkText", () => {
	it("returns a single text segment when there is no link", () => {
		expect(splitWikilinkText("plain prose")).toEqual([{ kind: "text", value: "plain prose" }])
	})

	it("splits surrounding text from a wikilink", () => {
		expect(splitWikilinkText("see [[Target]] now")).toEqual([
			{ kind: "text", value: "see " },
			{ kind: "link", target: "Target", label: "Target" },
			{ kind: "text", value: " now" },
		])
	})

	it("uses the alias as the label", () => {
		const segments = splitWikilinkText("[[note|friendly name]]")
		expect(segments).toEqual([{ kind: "link", target: "note", label: "friendly name" }])
	})

	it("renders heading anchors in the default label", () => {
		const segments = splitWikilinkText("[[Book#Chapter 2]]")
		expect(segments[0]).toEqual({ kind: "link", target: "Book", label: "Book › Chapter 2" })
	})

	it("prefers alias over heading when both present", () => {
		const segments = splitWikilinkText("[[Book#Ch2|second]]")
		expect(segments[0]).toEqual({ kind: "link", target: "Book", label: "second" })
	})

	it("treats embeds as links with their target", () => {
		const segments = splitWikilinkText("![[diagram.png]]")
		expect(segments).toEqual([{ kind: "link", target: "diagram.png", label: "diagram.png" }])
	})

	it("keeps whitespace-only targets as literal text", () => {
		expect(splitWikilinkText("a [[ ]] b")).toEqual([{ kind: "text", value: "a [[ ]] b" }])
	})

	it("handles several links in one string", () => {
		const segments = splitWikilinkText("[[a]] and [[b]]")
		expect(segments.filter((segment) => segment.kind === "link")).toHaveLength(2)
	})

	it("does not lose text when a blank link precedes a real one", () => {
		const segments = splitWikilinkText("x [[ ]] [[real]]")
		const links = segments.filter((segment) => segment.kind === "link")
		expect(links).toEqual([{ kind: "link", target: "real", label: "real" }])
		expect(segments.map((segment) => (segment.kind === "text" ? segment.value : "")).join("")).toBe(
			"x [[ ]] ",
		)
	})
})

describe("containsWikilink", () => {
	it("detects links and ignores blank targets", () => {
		expect(containsWikilink("[[yes]]")).toBe(true)
		expect(containsWikilink("[[ ]]")).toBe(false)
		expect(containsWikilink("nothing")).toBe(false)
	})
})
