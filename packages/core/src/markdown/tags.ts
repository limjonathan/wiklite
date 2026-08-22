import type { NoteFrontmatter } from "../types.js"

const INLINE_TAG_PATTERN = /(^|[\s(])#([\p{L}\p{N}][\p{L}\p{N}_/-]*)/gu
const HEADING_LINE_PATTERN = /^ {0,3}#{1,6}\s/

function normalizeFrontmatterTags(value: unknown): readonly string[] {
	if (typeof value === "string") {
		return value
			.split(",")
			.map((tag) => tag.trim())
			.filter((tag) => tag !== "")
	}
	if (Array.isArray(value)) {
		return value
			.filter((tag): tag is string => typeof tag === "string" && tag.trim() !== "")
			.map((tag) => tag.trim())
	}
	return []
}

export function extractTags(maskedBody: string, frontmatter: NoteFrontmatter): readonly string[] {
	const tags = new Set<string>()
	for (const tag of normalizeFrontmatterTags(frontmatter.tags)) {
		tags.add(tag)
	}
	for (const line of maskedBody.split("\n")) {
		if (HEADING_LINE_PATTERN.test(line)) {
			continue
		}
		for (const match of line.matchAll(INLINE_TAG_PATTERN)) {
			if (match[2]) {
				tags.add(match[2])
			}
		}
	}
	return [...tags]
}
