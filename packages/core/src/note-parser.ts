import matter from "gray-matter"
import { NoteParseError } from "./errors.js"
import { extractHeadings } from "./markdown/headings.js"
import { maskCodeBlocks } from "./markdown/mask.js"
import { extractTags } from "./markdown/tags.js"
import { extractLinks } from "./markdown/wikilinks.js"
import { splitNoteName } from "./path-utils.js"
import type { NoteFrontmatter, NoteId, NoteRecord, RawLink } from "./types.js"

export interface ParsedNote {
	readonly record: NoteRecord
	readonly links: readonly RawLink[]
}

function sanitizeFrontmatter(data: unknown): NoteFrontmatter {
	if (data === null || typeof data !== "object" || Array.isArray(data)) {
		return {}
	}
	return { ...(data as Record<string, unknown>) }
}

export function parseNote(id: NoteId, content: string, mtimeMs: number): ParsedNote {
	let body = content
	let frontmatter: NoteFrontmatter = {}
	try {
		const parsed = matter(content)
		body = parsed.content
		frontmatter = sanitizeFrontmatter(parsed.data)
	} catch (error) {
		throw new NoteParseError(`failed to parse frontmatter of "${id}"`, { cause: error })
	}

	const masked = maskCodeBlocks(body)
	const stem = splitNoteName(id).stem
	const rawTitle = frontmatter.title
	const title = typeof rawTitle === "string" && rawTitle.trim() !== "" ? rawTitle.trim() : stem

	return {
		record: {
			id,
			title,
			body,
			frontmatter,
			headings: extractHeadings(masked),
			tags: extractTags(masked, frontmatter),
			mtimeMs,
		},
		links: extractLinks(id, masked),
	}
}
