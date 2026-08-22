import { describe, expect, it } from "vitest"
import { maskCodeBlocks } from "./mask.js"

describe("maskCodeBlocks", () => {
	it("masks fenced code while preserving length and newlines", () => {
		const source = ["before", "```js", "[[Hidden]]", "```", "after"].join("\n")
		const masked = maskCodeBlocks(source)
		expect(masked.length).toBe(source.length)
		expect(masked.split("\n")).toHaveLength(5)
		expect(masked).not.toContain("[[Hidden]]")
		expect(masked).toContain("before")
		expect(masked).toContain("after")
	})

	it("supports tilde fences", () => {
		const masked = maskCodeBlocks("~~~\n[[X]]\n~~~\n[[Y]]")
		expect(masked).not.toContain("[[X]]")
		expect(masked).toContain("[[Y]]")
	})

	it("masks inline code spans only", () => {
		const masked = maskCodeBlocks("keep `[[No]]` here")
		expect(masked).not.toContain("[[No]]")
		expect(masked).toContain("keep ")
	})

	it("leaves ordinary text untouched", () => {
		const text = "# Title\n\nSome [[Link]] and #tag."
		expect(maskCodeBlocks(text)).toBe(text)
	})

	it("masks an unterminated fence to the end", () => {
		const masked = maskCodeBlocks("ok\n```\n[[Gone]]")
		expect(masked).not.toContain("Gone")
	})
})
