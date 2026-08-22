import { describe, expect, it } from "vitest"
import { maskCodeBlocks } from "./mask.js"
import { extractLinks } from "./wikilinks.js"

describe("extractLinks — wikilinks", () => {
	it("parses a simple wikilink with span", () => {
		const links = extractLinks("a.md", "See [[Target]] now")
		expect(links).toHaveLength(1)
		const link = links[0]
		if (!link) throw new Error("missing link")
		expect(link.target).toBe("Target")
		expect(link.kind).toBe("wikilink")
		expect(link.alias).toBeUndefined()
		expect(link.heading).toBeUndefined()
		expect(link.span).toEqual({ line: 1, column: 5, offset: 4 })
		expect(link.id).toBe("a.md:4")
	})

	it.each([
		["[[Note|Alias]]", "Note", "Alias"],
		["[[folder/note.md]]", "folder/note.md"],
		["[[Note#Section]]", "Note", undefined],
	])("splits target/alias/heading for %s", (input, target, alias) => {
		const link = extractLinks("x.md", input)[0]
		if (!link) throw new Error("missing link")
		expect(link.target).toBe(target)
		expect(link.alias).toBe(alias)
	})

	it("supports heading plus alias combined", () => {
		const link = extractLinks("x.md", "[[Book#Ch.2|second chapter]]")[0]
		if (!link) throw new Error("missing link")
		expect(link.target).toBe("Book")
		expect(link.heading).toBe("Ch.2")
		expect(link.alias).toBe("second chapter")
	})

	it("classifies embeds", () => {
		const link = extractLinks("x.md", "![[diagram.png]]")[0]
		if (!link) throw new Error("missing link")
		expect(link.kind).toBe("embed")
	})

	it("finds multiple links with ascending offsets", () => {
		const links = extractLinks("x.md", "[[A]] and [[B]]")
		expect(links.map((l) => l.target)).toEqual(["A", "B"])
		expect(links[0]?.span.offset ?? -1).toBeLessThan(links[1]?.span.offset ?? 0)
	})

	it("reports line numbers across multiline bodies", () => {
		const body = "first\n\nsecond [[Deep/Link]]"
		const link = extractLinks("x.md", body)[0]
		expect(link?.span.line).toBe(3)
	})
})

describe("extractLinks — markdown links", () => {
	it("captures internal .md links", () => {
		const link = extractLinks("x.md", "[read me](docs/intro.md)")[0]
		if (!link) throw new Error("missing link")
		expect(link.kind).toBe("markdown")
		expect(link.target).toBe("docs/intro.md")
		expect(link.alias).toBe("read me")
	})

	it("ignores external urls and images", () => {
		const body = "[site](https://example.com/a.md) ![pic](img.md.png)"
		expect(extractLinks("x.md", body)).toHaveLength(0)
	})

	it("ignores image-wrapped md links", () => {
		expect(extractLinks("x.md", "![alt](note.md)")).toHaveLength(0)
	})
})

describe("extractLinks — masking integration", () => {
	it("ignores links inside code fences and inline code", () => {
		const body = ["```", "[[Fenced]]", "```", "`[[Inlined]]`", "[[Real]]"].join("\n")
		const links = extractLinks("x.md", maskCodeBlocks(body))
		expect(links).toHaveLength(1)
		expect(links[0]?.target).toBe("Real")
	})
})
