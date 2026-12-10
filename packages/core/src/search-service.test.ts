import { describe, expect, it } from "vitest"
import { parseNote } from "./note-parser.js"
import { SearchService } from "./search-service.js"

function record(id: string, content: string) {
	return parseNote(id, content, 0).record
}

describe("SearchService", () => {
	it("finds notes by title with boosting", () => {
		const service = new SearchService()
		service.rebuild([
			record("a.md", "# Markdown Guide\n\nbody text about rust"),
			record("b.md", "rust mentions markdown once"),
			record("c.md", "unrelated entirely"),
		])
		const hits = service.search("markdown")
		expect(hits[0]?.id).toBe("a.md")
		expect(hits.map((h) => h.id)).toContain("b.md")
		expect(hits.some((h) => h.id === "c.md")).toBe(false)
	})

	it("matches typos through fuzzy search", () => {
		const service = new SearchService()
		service.rebuild([record("g.md", "graph visualization internals")])
		expect(service.search("graf vizualization")).toHaveLength(1)
	})

	it("supports prefix matching", () => {
		const service = new SearchService()
		service.rebuild([record("p.md", "planning retrospective notes")])
		expect(service.search("plan")).toHaveLength(1)
	})

	it("returns empty for blank queries", () => {
		const service = new SearchService()
		service.rebuild([record("x.md", "content")])
		expect(service.search("   ")).toEqual([])
	})

	it("applies upsert deltas replacing indexed content", () => {
		const service = new SearchService()
		const original = record("n.md", "quantum entanglement basics")
		service.upsert(original)
		expect(service.search("entanglement")).toHaveLength(1)

		const revised = record("n.md", "classical mechanics basics")
		service.upsert(revised)
		expect(service.documentCount).toBe(1)
		expect(service.search("entanglement")).toHaveLength(0)
		expect(service.search("mechanics").map((h) => h.id)).toEqual(["n.md"])
	})

	it("removes documents on delete delta", () => {
		const service = new SearchService()
		const doc = record("gone.md", "searchable words")
		service.upsert(doc)
		service.remove("gone.md")
		service.remove("never-existed.md")
		expect(service.documentCount).toBe(0)
		expect(service.search("words")).toHaveLength(0)
	})

	it("indexes headings as searchable content", () => {
		const service = new SearchService()
		service.rebuild([record("h.md", "# Deployment Runbook\n\nnothing else")])
		expect(service.search("runbook").map((h) => h.id)).toEqual(["h.md"])
	})

	it("suggests completions for the command palette", () => {
		const service = new SearchService()
		service.rebuild([
			record("one.md", "meeting notes template"),
			record("two.md", "meeting agenda draft"),
		])
		const suggestions = service.suggest("me")
		expect(suggestions.length).toBeGreaterThan(0)
	})

	it("indexes frontmatter and inline tags", () => {
		const service = new SearchService()
		service.rebuild([
			record("tagged.md", "---\ntags: [pkm, zettelkasten]\n---\n\nbody about gardening"),
			record("inline.md", "mentions #devops somewhere"),
			record("plain.md", "nothing here"),
		])
		expect(service.search("pkm").map((hit) => hit.id)).toEqual(["tagged.md"])
		expect(service.search("zettelkasten").map((hit) => hit.id)).toEqual(["tagged.md"])
		expect(service.search("devops").map((hit) => hit.id)).toEqual(["inline.md"])
		expect(service.search("gardening").map((hit) => hit.id)).toEqual(["tagged.md"])
	})
})
