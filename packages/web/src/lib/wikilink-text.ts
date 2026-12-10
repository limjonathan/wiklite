export type WikilinkSegment =
	| { kind: "text"; value: string }
	| { kind: "link"; target: string; label: string }

const WIKILINK_PATTERN = /!?\[\[([^\][\n]+?)\]\]/g

export function splitWikilinkText(input: string): readonly WikilinkSegment[] {
	const segments: WikilinkSegment[] = []
	let cursor = 0

	for (const match of input.matchAll(WIKILINK_PATTERN)) {
		const index = match.index ?? 0
		const inner = match[1] ?? ""
		const pipeIndex = inner.indexOf("|")
		const targetPart = pipeIndex >= 0 ? inner.slice(0, pipeIndex) : inner
		const hashIndex = targetPart.indexOf("#")
		const target = (hashIndex >= 0 ? targetPart.slice(0, hashIndex) : targetPart).trim()
		if (target === "") continue

		const alias = pipeIndex >= 0 ? inner.slice(pipeIndex + 1).trim() : ""
		const heading = hashIndex >= 0 ? targetPart.slice(hashIndex + 1).trim() : ""
		const label = alias !== "" ? alias : heading !== "" ? `${target} › ${heading}` : target

		if (index > cursor) {
			segments.push({ kind: "text", value: input.slice(cursor, index) })
		}
		segments.push({ kind: "link", target, label })
		cursor = index + match[0].length
	}

	if (cursor < input.length) {
		segments.push({ kind: "text", value: input.slice(cursor) })
	}
	return segments
}

export function containsWikilink(input: string): boolean {
	return splitWikilinkText(input).some((segment) => segment.kind === "link")
}
