import DOMPurify from "dompurify"
import { marked } from "marked"

export function renderMarkdown(source: string): string {
	const html = marked.parse(source, { async: false, gfm: true, breaks: false })
	return DOMPurify.sanitize(html, {
		USE_PROFILES: { html: true },
		FORBID_TAGS: ["style", "form", "input", "button"],
		FORBID_ATTR: ["style", "onerror", "onload"],
	})
}
