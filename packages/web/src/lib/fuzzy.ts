export interface FuzzyCandidate {
	id: string
	title: string
	keywords?: string
}

export interface ScoredHit<T extends FuzzyCandidate> {
	item: T
	score: number
}

export function fuzzyScore(query: string, text: string): number {
	if (query === "") return 1
	const haystack = text.toLowerCase()
	const needle = query.toLowerCase()
	const direct = haystack.indexOf(needle)
	if (direct >= 0) return 1000 - direct - (haystack.length - needle.length) * 0.5

	let score = 0
	let cursor = 0
	for (const char of needle) {
		const found = haystack.indexOf(char, cursor)
		if (found < 0) return 0
		score += cursor === found ? 3 : 1
		cursor = found + 1
	}
	return score
}

export function fuzzyFilter<T extends FuzzyCandidate>(
	query: string,
	items: readonly T[],
	limit = 12,
): readonly ScoredHit<T>[] {
	return items
		.map((item) => ({
			item,
			score: Math.max(
				fuzzyScore(query, item.title),
				fuzzyScore(query, item.id) * 0.9,
				item.keywords ? fuzzyScore(query, item.keywords) * 0.6 : 0,
			),
		}))
		.filter((hit) => hit.score > 0)
		.sort((a, b) => b.score - a.score)
		.slice(0, limit)
}
