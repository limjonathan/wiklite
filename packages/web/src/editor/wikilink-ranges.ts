export interface WikilinkRange {
	from: number
	to: number
	target: string
	heading?: string
	resolved: boolean
}

const WIKILINK_PATTERN = /\[\[([^\][\n]+?)\]\]/g

export interface KnownIndex {
	has(target: string): boolean
	resolve(target: string): string | null
	ids(): readonly string[]
}

export function makeKnownIndex(ids: readonly string[]): KnownIndex {
	const byPathLower = new Map<string, string>()
	const byBaseLower = new Map<string, string>()
	for (const id of ids) {
		byPathLower.set(id.toLowerCase(), id)
		const slashIndex = id.lastIndexOf("/")
		let base = slashIndex >= 0 ? id.slice(slashIndex + 1) : id
		const dotIndex = base.lastIndexOf(".")
		if (dotIndex > 0) base = base.slice(0, dotIndex)
		if (!byBaseLower.has(base.toLowerCase())) {
			byBaseLower.set(base.toLowerCase(), id)
		}
	}
	function stripExtension(path: string): string {
		const dotIndex = path.lastIndexOf(".")
		const slashIndex = path.lastIndexOf("/")
		return dotIndex > slashIndex ? path.slice(0, dotIndex) : path
	}
	function lastSegment(path: string): string {
		const slashIndex = path.lastIndexOf("/")
		return slashIndex >= 0 ? path.slice(slashIndex + 1) : path
	}
	function normalizeCandidate(target: string): string | null {
		const trimmed = target.trim()
		if (trimmed === "") return null
		const normalized = trimmed.replace(/^\.?\//, "").replaceAll("\\", "/")
		return normalized.toLowerCase().endsWith(".md") ? normalized : `${normalized}.md`
	}
	return {
		resolve(target: string): string | null {
			const normalized = normalizeCandidate(target)
			if (!normalized) return null
			const direct = byPathLower.get(normalized.toLowerCase())
			if (direct) return direct
			const baseKey = stripExtension(lastSegment(normalized)).toLowerCase()
			return byBaseLower.get(baseKey) ?? null
		},
		has(target: string): boolean {
			return this.resolve(target) !== null
		},
		ids: () => [...byPathLower.values()],
	}
}

export function findWikilinks(text: string, known: KnownIndex): readonly WikilinkRange[] {
	const ranges: WikilinkRange[] = []
	for (const match of text.matchAll(WIKILINK_PATTERN)) {
		const inner = match[1]
		if (!inner || match.index === undefined) continue
		const pipeIndex = inner.indexOf("|")
		const targetPart = pipeIndex >= 0 ? inner.slice(0, pipeIndex) : inner
		const hashIndex = targetPart.indexOf("#")
		const target = (hashIndex >= 0 ? targetPart.slice(0, hashIndex) : targetPart).trim()
		if (target === "") continue
		const heading = hashIndex >= 0 ? targetPart.slice(hashIndex + 1) : undefined
		ranges.push({
			from: match.index,
			to: match.index + match[0].length,
			target,
			heading: heading && heading.trim() !== "" ? heading.trim() : undefined,
			resolved: known.has(target),
		})
	}
	return ranges
}

export function splitWikilinkInput(input: string): { target: string; alias?: string } {
	const pipeIndex = input.indexOf("|")
	if (pipeIndex < 0) return { target: input }
	return { target: input.slice(0, pipeIndex), alias: input.slice(pipeIndex + 1) }
}
