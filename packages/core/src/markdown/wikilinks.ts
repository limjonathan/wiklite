import type { NoteId, RawLink } from "../types.js"
import { createLineLocator } from "./locator.js"

const WIKILINK_PATTERN = /(!?)\[\[([^\[\]\n]+?)\]\]/g
const MARKDOWN_LINK_PATTERN = /\[([^\]\n]*)\]\(([^()\s]+\.md(?:#[^)\s]*)?)\)/g

export interface WikilinkParts {
	readonly target: string
	readonly alias?: string
	readonly heading?: string
}

export function splitWikilinkTarget(inner: string): WikilinkParts {
	const pipeIndex = inner.indexOf("|")
	const targetPart = pipeIndex >= 0 ? inner.slice(0, pipeIndex) : inner
	const aliasPart = pipeIndex >= 0 ? inner.slice(pipeIndex + 1).trim() : ""
	const hashIndex = targetPart.indexOf("#")
	const target = (hashIndex >= 0 ? targetPart.slice(0, hashIndex) : targetPart).trim()
	const headingPart = hashIndex >= 0 ? targetPart.slice(hashIndex + 1).trim() : ""
	return {
		target,
		alias: aliasPart !== "" ? aliasPart : undefined,
		heading: headingPart !== "" ? headingPart : undefined,
	}
}

const URI_SCHEME_PATTERN = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i

function isInternalMarkdownTarget(target: string): boolean {
	if (URI_SCHEME_PATTERN.test(target)) {
		return false
	}
	return target.endsWith(".md") || target.includes(".md#")
}

function nonEmpty(value: string | undefined): string | undefined {
	return value !== undefined && value.trim() !== "" ? value.trim() : undefined
}

export function extractLinks(sourceId: NoteId, maskedBody: string): readonly RawLink[] {
	const locate = createLineLocator(maskedBody)
	const links: RawLink[] = []

	for (const match of maskedBody.matchAll(WIKILINK_PATTERN)) {
		const embed = match[1] === "!"
		const parts = splitWikilinkTarget(match[2] ?? "")
		const offset = match.index ?? 0
		links.push({
			id: `${sourceId}:${offset}`,
			sourceId,
			raw: match[0],
			target: parts.target,
			alias: nonEmpty(parts.alias),
			heading: nonEmpty(parts.heading),
			kind: embed ? "embed" : "wikilink",
			span: locate(offset),
		})
	}

	for (const match of maskedBody.matchAll(MARKDOWN_LINK_PATTERN)) {
		const url = match[2]
		if (!url || !isInternalMarkdownTarget(url)) {
			continue
		}
		const precedingChar =
			match.index !== undefined && match.index > 0 ? maskedBody.charAt(match.index - 1) : ""
		if (precedingChar === "!") {
			continue
		}
		const offset = match.index ?? 0
		const text = nonEmpty(match[1])
		const hashIndex = url.indexOf("#")
		links.push({
			id: `${sourceId}:${offset}`,
			sourceId,
			raw: match[0],
			target: hashIndex >= 0 ? url.slice(0, hashIndex) : url,
			alias: text,
			heading: hashIndex >= 0 ? nonEmpty(url.slice(hashIndex + 1)) : undefined,
			kind: "markdown",
			span: locate(offset),
		})
	}

	return links.sort((a, b) => a.span.offset - b.span.offset)
}
