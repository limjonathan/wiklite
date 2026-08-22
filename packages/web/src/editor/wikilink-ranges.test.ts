import { describe, expect, it } from "vitest"

import { findWikilinks, makeKnownIndex } from "./wikilink-ranges.js"

describe("makeKnownIndex", () => {
	const known = makeKnownIndex(["docs/guide.md", "welcome.md", "Ideas/Big.md"])

	it("resolves implicit extensions and basenames", () => {
		expect(known.resolve("docs/guide")).toBe("docs/guide.md")
		expect(known.resolve("guide")).toBe("docs/guide.md")
		expect(known.resolve("WELCOME.MD")).toBe("welcome.md")
		expect(known.resolve("big")).toBe("Ideas/Big.md")
	})

	it("returns null for unknown targets", () => {
		expect(known.resolve("ghost")).toBeNull()
		expect(known.resolve("")).toBeNull()
	})
})

describe("findWikilinks", () => {
	const known = makeKnownIndex(["b.md", "folder/c.md"])

	it("locates links with spans and resolution flags", () => {
		const text = "see [[b]] and [[folder/c|aliased]] plus [[missing]]"
		const links = findWikilinks(text, known)
		expect(links).toHaveLength(3)
		expect(links[0]).toMatchObject({ from: 4, to: 9, target: "b", resolved: true })
		expect(links[1]).toMatchObject({ target: "folder/c", resolved: true })
		expect(links[2]).toMatchObject({ target: "missing", resolved: false })
	})

	it("splits heading anchors into target + heading", () => {
		const [link] = findWikilinks("[[b#Section]]", known)
		expect(link?.target).toBe("b")
		expect(link?.heading).toBe("Section")
	})

	it("ignores escaped-style content outside brackets", () => {
		expect(findWikilinks("no [[ ]] empty here", known)).toHaveLength(0)
	})
})
