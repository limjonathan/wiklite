import { describe, expect, it } from "vitest"
import { NotePathError } from "./errors.js"
import { joinNotePath, normalizeNotePath, splitNoteName } from "./path-utils.js"

describe("normalizeNotePath", () => {
	it("collapses duplicate separators and strips dot segments", () => {
		expect(normalizeNotePath("./notes//deep//ideas.md")).toBe("notes/deep/ideas.md")
		expect(normalizeNotePath("/rooted/note.md")).toBe("rooted/note.md")
	})

	it("converts windows separators", () => {
		expect(normalizeNotePath("folder\\sub\\note.md")).toBe("folder/sub/note.md")
	})

	it("preserves case sensitivity", () => {
		expect(normalizeNotePath("Ideas/NOTE.MD")).toBe("Ideas/NOTE.MD")
	})

	it.each(["", "   ", ".", "/", "./", "..", "a/../b.md", "/../escape.md"])(
		"rejects unsafe or empty path %j",
		(input) => {
			expect(() => normalizeNotePath(input)).toThrow(NotePathError)
		},
	)
})

describe("splitNoteName", () => {
	it("splits a nested note into dir, stem and ext", () => {
		expect(splitNoteName("projects/wiklite/plan.md")).toEqual({
			dir: "projects/wiklite",
			stem: "plan",
			ext: ".md",
		})
	})

	it("handles root-level notes without extension", () => {
		expect(splitNoteName("README")).toEqual({ dir: "", stem: "README", ext: "" })
	})

	it("keeps interior dots in the stem", () => {
		expect(splitNoteName("daily/2026-08-22.journal.md")).toEqual({
			dir: "daily",
			stem: "2026-08-22.journal",
			ext: ".md",
		})
	})

	it("propagates traversal rejection", () => {
		expect(() => splitNoteName("../evil.md")).toThrow(NotePathError)
	})
})

describe("joinNotePath", () => {
	it("joins dir and name", () => {
		expect(joinNotePath("projects", "plan.md")).toBe("projects/plan.md")
		expect(joinNotePath("", "plan.md")).toBe("plan.md")
	})

	it("rejects a name that escapes via traversal", () => {
		expect(() => joinNotePath("projects", "../evil.md")).toThrow(NotePathError)
	})
})
