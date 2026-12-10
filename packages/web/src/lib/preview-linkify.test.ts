// @vitest-environment jsdom
import { describe, expect, it } from "vitest"

import { renderMarkdown } from "./markdown.js"
import { linkifyTextNodes } from "./preview-linkify.js"

function mount(html: string): HTMLElement {
	const host = document.createElement("div")
	host.innerHTML = html
	document.body.append(host)
	return host
}

describe("renderMarkdown", () => {
	it("renders headings, lists, tables and code", () => {
		const html = renderMarkdown(
			"# Title\n\n- one\n- two\n\n| a | b |\n| - | - |\n| 1 | 2 |\n\n```ts\nconst x = 1\n```",
		)
		expect(html).toContain("<h1")
		expect(html).toContain("<ul")
		expect(html).toContain("<table")
		expect(html).toContain("<code")
	})

	it("strips script tags and event handlers", () => {
		const html = renderMarkdown("hi\n\n<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>")
		expect(html).not.toContain("<script")
		expect(html).not.toContain("onerror")
		expect(html).not.toContain("alert(1)</script>")
	})

	it("strips javascript: urls", () => {
		const html = renderMarkdown("[click](javascript:alert(1))")
		expect(html.toLowerCase()).not.toContain("javascript:")
	})

	it("leaves wikilink text intact for the linkifier", () => {
		const html = renderMarkdown("see [[Target]] here")
		expect(html).toContain("[[Target]]")
	})
})

describe("linkifyTextNodes", () => {
	it("converts wikilinks into anchors with target data", () => {
		const host = mount("<p>see [[Target]] and [[Other|alias]] now</p>")
		const created = linkifyTextNodes(host)

		expect(created).toBe(2)
		const anchors = [...host.querySelectorAll("a.preview-wikilink")]
		expect(anchors.map((a) => a.getAttribute("data-target"))).toEqual(["Target", "Other"])
		expect(anchors.map((a) => a.textContent)).toEqual(["Target", "alias"])
		expect(host.textContent).toBe("see Target and alias now")
	})

	it("skips code blocks and inline code", () => {
		const host = mount("<pre><code>[[InFence]]</code></pre><p>ok [[Real]]</p>")
		linkifyTextNodes(host)

		const anchors = [...host.querySelectorAll("a.preview-wikilink")]
		expect(anchors).toHaveLength(1)
		expect(anchors[0]?.getAttribute("data-target")).toBe("Real")
		expect(host.querySelector("code")?.textContent).toBe("[[InFence]]")
	})

	it("does not double-link text already inside an anchor", () => {
		const host = mount('<p><a href="#">[[Inner]]</a></p>')
		expect(linkifyTextNodes(host)).toBe(0)
	})

	it("returns 0 when there is nothing to link", () => {
		const host = mount("<p>plain prose</p>")
		expect(linkifyTextNodes(host)).toBe(0)
	})

	it("works on sanitized markdown output end to end", () => {
		const host = mount(renderMarkdown("# Title\n\nLink to [[Target]]\n\n```\n[[Ignored]]\n```"))
		linkifyTextNodes(host)

		const anchors = [...host.querySelectorAll("a.preview-wikilink")]
		expect(anchors).toHaveLength(1)
		expect(anchors[0]?.textContent).toBe("Target")
	})
})
