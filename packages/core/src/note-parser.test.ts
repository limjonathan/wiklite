import { describe, expect, it } from "vitest"
import { parseNote } from "./note-parser.js"

describe("parseNote", () => {
	it("builds a full NoteRecord with frontmatter stripped from body", () => {
		const content = [
			"---",
			"title: My Plan",
			"tags: [pkm, writing]",
			"---",
			"",
			"# Plan",
			"",
			"[[Next]]",
		].join("\n")
		const { record } = parseNote("plans/plan.md", content, 1234)
		expect(record.id).toBe("plans/plan.md")
		expect(record.title).toBe("My Plan")
		expect(record.frontmatter.tags).toEqual(["pkm", "writing"])
		expect(record.body).not.toContain("title: My Plan")
		expect(record.body).toContain("# Plan")
		expect(record.headings).toEqual(["Plan"])
		expect(record.mtimeMs).toBe(1234)
	})

	it("falls back to file stem for the title", () => {
		const { record } = parseNote("daily/2026-08-22.md", "just text")
		expect(record.title).toBe("2026-08-22")
	})

	it("collects frontmatter string tags and inline tags without duplicates", () => {
		const content = [
			"---",
			"tags: pkm, wiki",
			"---",
			"",
			"# Heading not a tag",
			"",
			"talking about #inline-tag and (#paren)",
		]
		const { record } = parseNote("a.md", content.join("\n"), 0)
		expect(record.tags).toContain("pkm")
		expect(record.tags).toContain("wiki")
		expect(record.tags).toContain("inline-tag")
		expect(record.tags).toContain("paren")
		expect(record.tags).not.toContain("Heading")
	})

	it("extracts links through the shared pipeline", () => {
		const { links } = parseNote("a.md", "[[B]] and [c](d.md)")
		expect(links.map((l) => l.kind)).toEqual(["wikilink", "markdown"])
	})

	it("ignores wikilinks inside fenced code when indexing", () => {
		const content = "```\n[[Ghost]]\n```\n[[Real]]"
		const { links } = parseNote("a.md", content, 0)
		expect(links.map((l) => l.target)).toEqual(["Real"])
	})

	it("rejects empty note ids via path validation", () => {
		expect(() => parseNote("", "x", 0)).toThrow()
		expect(() => parseNote("../evil.md", "x", 0)).toThrow()
	})
})
