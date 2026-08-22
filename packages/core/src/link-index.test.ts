import { describe, expect, it } from "vitest"
import { LinkIndex } from "./link-index.js"
import { parseNote } from "./note-parser.js"

function note(id: string, content: string) {
	return parseNote(id, content, 0)
}

function entry(
	id: string,
	content: string,
): readonly [string, ReturnType<typeof parseNote>["record"], readonly unknown[]] {
	const parsed = note(id, content)
	return [id, parsed.record, parsed.links]
}

describe("LinkIndex — resolution", () => {
	const index = new LinkIndex()
	index.rebuild([entry("docs/guide.md", "the guide"), entry("daily/2026.md", "journal")])

	it("resolves exact path with implicit .md extension", () => {
		expect(index.resolveTarget("docs/guide")).toEqual({
			kind: "resolved",
			targetId: "docs/guide.md",
		})
		expect(index.resolveTarget("daily/2026.md")).toEqual({
			kind: "resolved",
			targetId: "daily/2026.md",
		})
	})

	it("falls back to unique basename match", () => {
		expect(index.resolveTarget("guide")).toEqual({ kind: "resolved", targetId: "docs/guide.md" })
	})

	it("picks the shortest path deterministically on ambiguous basenames", () => {
		const ambiguous = new LinkIndex()
		ambiguous.rebuild([entry("a/b/plan.md", "1"), entry("plan.md", "2"), entry("zz/plan.md", "3")])
		expect(ambiguous.resolveTarget("plan")).toEqual({ kind: "resolved", targetId: "plan.md" })
	})

	it("resolves case-insensitively when exact case misses", () => {
		expect(index.resolveTarget("DOCS/GUIDE.MD")).toEqual({
			kind: "resolved",
			targetId: "docs/guide.md",
		})
	})

	it("returns unresolved for missing or invalid targets", () => {
		expect(index.resolveTarget("ghost")).toEqual({ kind: "unresolved" })
		expect(index.resolveTarget("")).toEqual({ kind: "unresolved" })
		expect(index.resolveTarget("../escape")).toEqual({ kind: "unresolved" })
	})
})

describe("LinkIndex — backlinks and deltas", () => {
	it("computes backlinks with snippets from the source body", () => {
		const index = new LinkIndex()
		index.upsertNote(
			note("a.md", "intro line\nsee [[b]] today").record,
			note("a.md", "intro line\nsee [[b]] today").links,
		)
		index.upsertNote(note("b.md", "target").record, [])
		const entries = index.backlinks("b.md")
		expect(entries).toHaveLength(1)
		expect(entries[0]?.sourceId).toBe("a.md")
		expect(entries[0]?.snippet).toBe("see [[b]] today")
	})

	it("tracks unresolved links as notes appear and disappear", () => {
		const index = new LinkIndex()
		const parsed = note("a.md", "linking to [[missing]]")
		index.upsertNote(parsed.record, parsed.links)
		expect(index.unresolvedLinks()).toHaveLength(1)

		index.upsertNote(note("missing.md", "now exists").record, [])
		expect(index.unresolvedLinks()).toHaveLength(0)
		expect(index.backlinks("missing.md").map((e) => e.sourceId)).toEqual(["a.md"])

		index.removeNote("missing.md")
		expect(index.backlinks("missing.md")).toHaveLength(0)
		expect(index.unresolvedLinks()).toHaveLength(1)
	})

	it("drops stale backlinks when a source note changes via upsert", () => {
		const index = new LinkIndex()
		const before = note("src.md", "[[target]] old")
		index.upsertNote(before.record, before.links)
		index.upsertNote(note("target.md", "").record, [])
		expect(index.backlinks("target.md")).toHaveLength(1)

		const after = note("src.md", "no links now")
		index.upsertNote(after.record, after.links)
		expect(index.backlinks("target.md")).toHaveLength(0)
	})

	it("keeps snapshots isolated from later mutations", () => {
		const index = new LinkIndex()
		const first = note("x.md", "[[y]]")
		index.upsertNote(first.record, first.links)
		index.upsertNote(note("y.md", "").record, [])
		const snap = index.snapshot()
		expect(snap.backward.get("y.md")).toHaveLength(1)

		const extra = note("z.md", "[[y]] again")
		index.upsertNote(extra.record, extra.links)
		expect([...(snap.backward.get("y.md") ?? [])]).toHaveLength(1)
		expect(index.backlinks("y.md")).toHaveLength(2)
	})
})

describe("LinkIndex — graph data", () => {
	it("emits deduplicated resolved edges and skips self-links", () => {
		const index = new LinkIndex()
		const hub = note("hub.md", "[[ spoke ]] [[spoke|alias]] [[hub]]")
		index.upsertNote(hub.record, hub.links)
		index.upsertNote(
			note("spoke.md", "back [[Hub]]").record,
			note("spoke.md", "back [[Hub]]").links,
		)

		const graph = index.graph()
		expect(graph.nodes.map((n) => n.id).sort()).toEqual(["hub.md", "spoke.md"])
		expect(graph.edges).toContainEqual({ sourceId: "spoke.md", targetId: "hub.md" })
		const hubEdges = graph.edges.filter((e) => e.sourceId === "hub.md")
		expect(hubEdges).toEqual([{ sourceId: "hub.md", targetId: "spoke.md" }])
	})
})
