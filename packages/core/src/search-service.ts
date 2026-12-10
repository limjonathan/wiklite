import MiniSearch from "minisearch"
import type { NoteId, NoteRecord } from "./types.js"

interface EngineDocument {
	id: NoteId
	title: string
	headings: string
	body: string
	tags: string
}

export interface SearchHit {
	readonly id: NoteId
	readonly score: number
	readonly title: string
}

export interface SearchOptions {
	readonly limit?: number
}

function toDocument(record: NoteRecord): EngineDocument {
	return {
		id: record.id,
		title: record.title,
		headings: record.headings.join(" "),
		body: record.body,
		tags: record.tags.join(" "),
	}
}

export class SearchService {
	private readonly engine: MiniSearch<EngineDocument>
	private readonly knownIds = new Set<NoteId>()

	constructor() {
		this.engine = new MiniSearch<EngineDocument>({
			fields: ["title", "headings", "tags", "body"],
			storeFields: ["title"],
			extractField: (document, fieldName) =>
				String(document[fieldName as keyof EngineDocument] ?? ""),
			searchOptions: { prefix: true, fuzzy: 0.2, boost: { title: 3 } },
		})
	}

	rebuild(records: Iterable<NoteRecord>): void {
		this.engine.removeAll()
		this.knownIds.clear()
		for (const record of records) this.upsert(record)
	}

	upsert(record: NoteRecord): void {
		if (this.knownIds.has(record.id)) {
			this.engine.discard(record.id)
		}
		this.knownIds.add(record.id)
		this.engine.add(toDocument(record))
	}

	remove(id: NoteId): void {
		if (!this.knownIds.delete(id)) return
		this.engine.discard(id)
	}

	get documentCount(): number {
		return this.knownIds.size
	}

	search(query: string, options: SearchOptions = {}): readonly SearchHit[] {
		const trimmed = query.trim()
		if (trimmed === "") return []
		const limit = options.limit ?? 20
		return this.engine
			.search(trimmed)
			.slice(0, limit)
			.map((result) => ({
				id: result.id,
				score: result.score,
				title: typeof result.title === "string" ? result.title : result.id,
			}))
	}

	suggest(query: string, options: SearchOptions = {}): readonly string[] {
		const trimmed = query.trim()
		if (trimmed === "") return []
		const limit = options.limit ?? 8
		return this.engine
			.autoSuggest(trimmed)
			.slice(0, limit)
			.map((entry) => entry.suggestion)
	}
}
