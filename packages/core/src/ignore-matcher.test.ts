import { describe, expect, it } from "vitest"
import { createIgnoreMatcher } from "./ignore-matcher.js"

describe("createIgnoreMatcher", () => {
	it("blocks default-style directory globs", () => {
		const matches = createIgnoreMatcher([
			".git/**",
			".obsidian/**",
			"node_modules/**",
			".trash/**",
			".wiklite/**",
		])
		expect(matches(".git/config")).toBe(true)
		expect(matches(".obsidian/themes/dark.json")).toBe(true)
		expect(matches("node_modules/pkg/index.js")).toBe(true)
		expect(matches(".trash/old.md")).toBe(true)
	})

	it("keeps normal notes", () => {
		const matches = createIgnoreMatcher([".git/**"])
		expect(matches("notes/idea.md")).toBe(false)
		expect(matches("README.md")).toBe(false)
	})

	it("matches ancestor directories so walks can prune subtrees", () => {
		const matches = createIgnoreMatcher(["archive/**"])
		expect(matches("archive")).toBe(true)
		expect(matches("archive/2024/old.md")).toBe(true)
		expect(matches("archives/x.md")).toBe(false)
	})

	it("supports extra user patterns including exact files", () => {
		const matches = createIgnoreMatcher(["secret/**", "draft-note.md"])
		expect(matches("secret/plans.md")).toBe(true)
		expect(matches("draft-note.md")).toBe(true)
		expect(matches("notes/draft-note.md.bak")).toBe(false)
	})

	it("returns a never-match function for an empty pattern list", () => {
		const matches = createIgnoreMatcher([])
		expect(matches(".git/config")).toBe(false)
	})

	it("normalizes windows separators", () => {
		const matches = createIgnoreMatcher(["private/**"])
		expect(matches("private\\key.md")).toBe(true)
	})
})
