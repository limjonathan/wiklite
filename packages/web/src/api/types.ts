export interface SpanDTO {
	line: number
	column: number
	offset: number
}

export interface RawLinkDTO {
	id: string
	sourceId: string
	raw: string
	target: string
	alias?: string
	heading?: string
	kind: "wikilink" | "embed" | "markdown"
	span: SpanDTO
}

export interface BacklinkEntryDTO {
	sourceId: string
	linkId: string
	snippet: string
}

export interface NoteRecordDTO {
	id: string
	title: string
	body: string
	frontmatter: Record<string, unknown>
	headings: string[]
	tags: string[]
	mtimeMs: number
}

export interface NotePayloadDTO {
	record: NoteRecordDTO
	links: RawLinkDTO[]
	backlinks: BacklinkEntryDTO[]
}

export interface TreeNodeDTO {
	name: string
	noteId?: string
	children?: TreeNodeDTO[]
}

export interface SearchHitDTO {
	id: string
	score: number
	title: string
}

export interface GraphNodeDTO {
	id: string
	title: string
	folder: string
	tags: string[]
}

export interface GraphEdgeDTO {
	sourceId: string
	targetId: string
}

export interface GraphDataDTO {
	nodes: GraphNodeDTO[]
	edges: GraphEdgeDTO[]
}

export interface VaultStatsDTO {
	noteCount: number
	unresolvedLinks: number
}

export type IndexDeltaDTO = { type: "upsert"; note: NoteRecordDTO } | { type: "remove"; id: string }

export type ServerEventDTO =
	| {
			type: "index-delta"
			delta: IndexDeltaDTO
			links: RawLinkDTO[]
			removedLinkIds: string[]
	  }
	| { type: "vault-error"; message: string }
