export type NoteId = string

export interface SourceSpan {
	readonly line: number
	readonly column: number
	readonly offset: number
}

export type LinkKind = "wikilink" | "embed" | "markdown"

export interface RawLink {
	readonly id: string
	readonly sourceId: NoteId
	readonly raw: string
	readonly target: string
	readonly alias?: string
	readonly heading?: string
	readonly kind: LinkKind
	readonly span: SourceSpan
}

export type NoteFrontmatter = Readonly<Record<string, unknown>>

export interface NoteRecord {
	readonly id: NoteId
	readonly title: string
	readonly body: string
	readonly frontmatter: NoteFrontmatter
	readonly headings: readonly string[]
	readonly tags: readonly string[]
	readonly mtimeMs: number
}

export type LinkResolution =
	| { readonly kind: "resolved"; readonly targetId: NoteId }
	| { readonly kind: "unresolved" }

export interface BacklinkEntry {
	readonly sourceId: NoteId
	readonly linkId: string
	readonly snippet: string
}

export interface LinkIndexSnapshot {
	readonly forward: ReadonlyMap<NoteId, readonly RawLink[]>
	readonly backward: ReadonlyMap<NoteId, readonly BacklinkEntry[]>
}

export interface SearchDocument {
	readonly id: NoteId
	readonly title: string
	readonly headings: readonly string[]
	readonly body: string
}

export type IndexDelta =
	| { readonly type: "upsert"; readonly note: NoteRecord }
	| { readonly type: "remove"; readonly id: NoteId }

export type ServerEvent =
	| {
			readonly type: "index-delta"
			readonly delta: IndexDelta
			readonly links: readonly RawLink[]
			readonly removedLinkIds: readonly string[]
	  }
	| { readonly type: "vault-error"; readonly message: string }

export interface GraphNode {
	readonly id: NoteId
	readonly title: string
	readonly folder: string
	readonly tags: readonly string[]
}

export interface GraphEdge {
	readonly sourceId: NoteId
	readonly targetId: NoteId
}

export interface GraphData {
	readonly nodes: readonly GraphNode[]
	readonly edges: readonly GraphEdge[]
}
