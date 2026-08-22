import { describe, expect, it } from "vitest"
import { formatNoteRoute, parseHash } from "../state/router.js"
import { fuzzyFilter, fuzzyScore } from "./fuzzy.js"

describe("fuzzyScore", () => {
	it("ranks substring matches higher than scattered letters", () => {
		expect(fuzzyScore("note", "my note file")).toBeGreaterThan(fuzzyScore("note", "n_o_t_e_z"))
	})

	it("scores earlier matches better", () => {
		expect(fuzzyScore("abc", "abcdef")).toBeGreaterThan(fuzzyScore("abc", "zabcdef"))
	})

	it("returns 1 for blank queries and 0 for non-matches", () => {
		expect(fuzzyScore("", "anything")).toBe(1)
		expect(fuzzyScore("zzz", "apple")).toBe(0)
	})
})

describe("fuzzyFilter", () => {
	const items = [
		{ id: "daily/journal.md", title: "journal" },
		{ id: "projects/wiklite.md", title: "wiklite plan" },
	]

	it("matches on title or path and caps results", () => {
		expect(fuzzyFilter("wiklite", items).map((hit) => hit.item.id)).toEqual(["projects/wiklite.md"])
		expect(fuzzyFilter("journ", items)[0]?.item.id).toBe("daily/journal.md")
	})
})

describe("router", () => {
	it("parses note and graph routes from hashes", () => {
		expect(parseHash("#/note/daily%2Fjournal.md")).toEqual({
			view: "note",
			noteId: "daily/journal.md",
		})
		expect(parseHash("#/graph")).toEqual({ view: "graph" })
		expect(parseHash("#/")).toBeNull()
		expect(parseHash("#/unknown/x")).toBeNull()
	})

	it("formats routes with encoding", () => {
		expect(formatNoteRoute("daily/journal.md")).toBe("#/note/daily%2Fjournal.md")
	})
})
