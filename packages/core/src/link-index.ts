import { normalizeNotePath } from "./path-utils.js"
import type {
	BacklinkEntry,
	GraphData,
	GraphEdge,
	GraphNode,
	LinkIndexSnapshot,
	LinkResolution,
	NoteId,
	NoteRecord,
	RawLink,
} from "./types.js"

const SNIPPET_MAX_LENGTH = 160

function stripExtension(path: string): string {
	const dotIndex = path.lastIndexOf(".")
	const slashIndex = path.lastIndexOf("/")
	return dotIndex > slashIndex ? path.slice(0, dotIndex) : path
}

function lastPathSegment(path: string): string {
	const slashIndex = path.lastIndexOf("/")
	return slashIndex >= 0 ? path.slice(slashIndex + 1) : path
}

function snippetFromBody(body: string, line: number): string {
	const sourceLine = body.split("\n")[line - 1] ?? ""
	return sourceLine.trim().slice(0, SNIPPET_MAX_LENGTH)
}

const UNRESOLVED: LinkResolution = { kind: "unresolved" }

export interface ResolutionTables {
	readonly backward: ReadonlyMap<NoteId, readonly BacklinkEntry[]>
	readonly unresolvedLinks: readonly RawLink[]
	readonly byPathLower: ReadonlyMap<string, NoteId>
	readonly byBaseLower: ReadonlyMap<string, NoteId>
}

function resolveAgainst(
	target: string,
	hasNote: (id: NoteId) => boolean,
	tables: Pick<ResolutionTables, "byPathLower" | "byBaseLower">,
): LinkResolution {
	const trimmed = target.trim()
	if (trimmed === "") return UNRESOLVED
	let normalized: string
	try {
		normalized = normalizeNotePath(trimmed)
	} catch {
		return UNRESOLVED
	}
	const withExtension = normalized.toLowerCase().endsWith(".md") ? normalized : `${normalized}.md`
	if (hasNote(normalized)) return { kind: "resolved", targetId: normalized }
	if (hasNote(withExtension)) return { kind: "resolved", targetId: withExtension }
	const pathMatch = tables.byPathLower.get(withExtension.toLowerCase())
	if (pathMatch !== undefined) return { kind: "resolved", targetId: pathMatch }
	const baseKey = stripExtension(lastPathSegment(withExtension)).toLowerCase()
	const baseMatch = tables.byBaseLower.get(baseKey)
	return baseMatch !== undefined ? { kind: "resolved", targetId: baseMatch } : UNRESOLVED
}

export class LinkIndex {
	private readonly notesById = new Map<NoteId, NoteRecord>()
	private readonly rawForward = new Map<NoteId, readonly RawLink[]>()
	private tables: ResolutionTables | null = null

	rebuild(entries: Iterable<readonly [NoteId, NoteRecord, readonly RawLink[]]>): void {
		this.notesById.clear()
		this.rawForward.clear()
		for (const [id, record, links] of entries) {
			this.notesById.set(id, record)
			this.rawForward.set(id, links)
		}
		this.tables = null
	}

	upsertNote(record: NoteRecord, links: readonly RawLink[]): void {
		this.notesById.set(record.id, record)
		this.rawForward.set(record.id, links)
		this.tables = null
	}

	removeNote(id: NoteId): void {
		if (!this.notesById.delete(id)) return
		this.rawForward.delete(id)
		this.tables = null
	}

	get noteCount(): number {
		return this.notesById.size
	}

	hasNote(id: NoteId): boolean {
		return this.notesById.has(id)
	}

	note(id: NoteId): NoteRecord | undefined {
		return this.notesById.get(id)
	}

	allNotes(): readonly NoteRecord[] {
		return [...this.notesById.values()]
	}

	forwardLinks(id: NoteId): readonly RawLink[] {
		return this.rawForward.get(id) ?? []
	}

	backlinks(id: NoteId): readonly BacklinkEntry[] {
		return this.ensureTables().backward.get(id) ?? []
	}

	unresolvedLinks(): readonly RawLink[] {
		return this.ensureTables().unresolvedLinks
	}

	resolveTarget(target: string): LinkResolution {
		return resolveAgainst(target, (id) => this.notesById.has(id), this.ensureTables())
	}

	snapshot(): LinkIndexSnapshot {
		const tables = this.ensureTables()
		return { forward: new Map(this.rawForward), backward: new Map(tables.backward) }
	}

	graph(): GraphData {
		const tables = this.ensureTables()
		const nodes: GraphNode[] = []
		for (const record of this.notesById.values()) {
			const slashIndex = record.id.lastIndexOf("/")
			nodes.push({
				id: record.id,
				title: record.title,
				folder: slashIndex >= 0 ? record.id.slice(0, slashIndex) : "",
				tags: record.tags,
			})
		}
		const seen = new Set<string>()
		const edges: GraphEdge[] = []
		for (const [sourceId, links] of this.rawForward) {
			for (const link of links) {
				const resolution = resolveAgainst(link.target, (id) => this.notesById.has(id), tables)
				if (resolution.kind !== "resolved" || resolution.targetId === sourceId) continue
				const edgeKey = `${sourceId}\u0000${resolution.targetId}`
				if (seen.has(edgeKey)) continue
				seen.add(edgeKey)
				edges.push({ sourceId, targetId: resolution.targetId })
			}
		}
		return { nodes, edges }
	}

	private ensureTables(): ResolutionTables {
		if (this.tables !== null) return this.tables
		const byPathLower = new Map<string, NoteId>()
		const baseCandidates = new Map<string, NoteId[]>()
		for (const id of this.notesById.keys()) {
			byPathLower.set(id.toLowerCase(), id)
			const baseKey = stripExtension(lastPathSegment(id)).toLowerCase()
			const existing = baseCandidates.get(baseKey)
			if (existing) existing.push(id)
			else baseCandidates.set(baseKey, [id])
		}
		const byBaseLower = new Map<string, NoteId>()
		for (const [baseKey, candidates] of baseCandidates) {
			const sorted = [...candidates].sort((a, b) => a.length - b.length || a.localeCompare(b))
			const winner = sorted[0]
			if (winner !== undefined) byBaseLower.set(baseKey, winner)
		}
		const tables: Pick<ResolutionTables, "byPathLower" | "byBaseLower"> = {
			byPathLower,
			byBaseLower,
		}
		const backward = new Map<NoteId, BacklinkEntry[]>()
		const unresolvedLinks: RawLink[] = []
		for (const [sourceId, links] of this.rawForward) {
			const sourceRecord = this.notesById.get(sourceId)
			for (const link of links) {
				const resolution = resolveAgainst(link.target, (id) => this.notesById.has(id), tables)
				if (resolution.kind === "resolved") {
					const entry: BacklinkEntry = {
						sourceId,
						linkId: link.id,
						snippet: snippetFromBody(sourceRecord?.body ?? "", link.span.line),
					}
					const list = backward.get(resolution.targetId)
					if (list) list.push(entry)
					else backward.set(resolution.targetId, [entry])
				} else {
					unresolvedLinks.push(link)
				}
			}
		}
		this.tables = { backward, unresolvedLinks, byPathLower, byBaseLower }
		return this.tables
	}
}
