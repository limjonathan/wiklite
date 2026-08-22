import {
	type BacklinkEntry,
	type GraphData,
	LinkIndex,
	type NoteId,
	type NoteRecord,
	normalizeNotePath,
	type ParsedNote,
	parseNote,
	type RawLink,
	type SearchHit,
	SearchService,
	type ServerEvent,
	scanVault,
	splitNoteName,
	type VaultConfig,
} from "@wiklite/core"
import type { WritableVaultFs } from "./node-vault-fs.js"

export interface TreeNode {
	name: string
	noteId?: NoteId
	children?: TreeNode[]
}

export interface NotePayload {
	record: NoteRecord
	links: readonly RawLink[]
	backlinks: readonly BacklinkEntry[]
}

export interface VaultStats {
	noteCount: number
	unresolvedLinks: number
}

const NOTE_TEMPLATE = (title: string): string => `# ${title}\n`

type Listener = (event: ServerEvent) => void

export class NoteConflictError extends Error {
	constructor(message: string) {
		super(message)
		this.name = "NoteConflictError"
	}
}

export class NoteNotFoundError extends Error {
	constructor(message: string) {
		super(message)
		this.name = "NoteNotFoundError"
	}
}

function normalizeNoteId(relativePath: string, mustBeMarkdown = true): NoteId {
	const normalized = normalizeNotePath(relativePath)
	if (mustBeMarkdown && !normalized.toLowerCase().endsWith(".md")) {
		return `${normalized}.md`
	}
	return normalized
}

export class VaultService {
	private readonly notes = new Map<NoteId, ParsedNote>()
	private readonly linkIndex = new LinkIndex()
	private readonly search = new SearchService()
	private readonly listeners = new Set<Listener>()

	constructor(
		private readonly fs: WritableVaultFs,
		private readonly config: VaultConfig,
	) {}

	subscribe(listener: Listener): () => void {
		this.listeners.add(listener)
		return () => {
			this.listeners.delete(listener)
		}
	}

	private publish(event: ServerEvent): void {
		for (const listener of this.listeners) {
			try {
				listener(event)
			} catch {
				this.listeners.delete(listener)
			}
		}
	}

	get noteCount(): number {
		return this.notes.size
	}

	async initialize(): Promise<void> {
		const result = await scanVault(this.fs, this.config)
		this.notes.clear()
		for (const [id, parsed] of result.notes) {
			this.notes.set(id, parsed)
		}
		this.linkIndex.rebuild(
			[...result.notes].map(([id, parsed]) => [id, parsed.record, parsed.links] as const),
		)
		this.search.rebuild([...this.notes.values()].map((parsed) => parsed.record))
	}

	async applyUpsert(relativePath: string): Promise<ServerEvent | null> {
		let id: NoteId
		try {
			id = normalizeNoteId(relativePath, false)
			if (!id.toLowerCase().endsWith(".md")) return null
		} catch {
			return null
		}
		const content = await this.fs.readFile(this.config.vaultPath, id)
		const mtimeMs = await this.safeMtimeMs(id)
		const parsed = parseNote(id, content, mtimeMs)
		const previous = this.notes.get(id)
		this.notes.set(id, parsed)
		this.linkIndex.upsertNote(parsed.record, parsed.links)
		this.search.upsert(parsed.record)
		const event: ServerEvent = {
			type: "index-delta",
			delta: { type: "upsert", note: parsed.record },
			links: parsed.links,
			removedLinkIds: previous ? previous.links.map((link) => link.id) : [],
		}
		this.publish(event)
		return event
	}

	applyRemoval(relativePath: string): ServerEvent | null {
		let id: NoteId
		try {
			id = normalizeNotePath(relativePath)
		} catch {
			return null
		}
		const previous = this.notes.get(id)
		if (!previous) return null
		this.notes.delete(id)
		this.linkIndex.removeNote(id)
		this.search.remove(id)
		const event: ServerEvent = {
			type: "index-delta",
			delta: { type: "remove", id },
			links: [],
			removedLinkIds: previous.links.map((link) => link.id),
		}
		this.publish(event)
		return event
	}

	async saveNote(noteId: string, content: string): Promise<ServerEvent> {
		const id = normalizeNoteId(noteId)
		if (!this.notes.has(id)) throw new NoteNotFoundError(`note not found: ${id}`)
		await this.fs.writeFile(this.config.vaultPath, id, content)
		const event = await this.applyUpsert(id)
		if (!event) throw new Error("save produced no delta")
		return event
	}

	async createNote(noteId: string, content?: string): Promise<ServerEvent> {
		const id = normalizeNoteId(noteId)
		if (this.notes.has(id)) throw new NoteConflictError(`note already exists: ${id}`)
		const title = splitNoteName(id).stem
		await this.fs.writeFile(this.config.vaultPath, id, content ?? NOTE_TEMPLATE(title))
		const event = await this.applyUpsert(id)
		if (!event) throw new Error("create produced no delta")
		return event
	}

	async deleteNote(noteId: string): Promise<ServerEvent> {
		const id = normalizeNoteId(noteId)
		if (!this.notes.has(id)) throw new NoteNotFoundError(`note not found: ${id}`)
		await this.fs.deleteFile(this.config.vaultPath, id)
		const event = this.applyRemoval(id)
		if (!event) throw new Error("delete produced no delta")
		return event
	}

	getNote(noteId: string): NotePayload | null {
		const id = normalizeNoteId(noteId)
		const parsed = this.notes.get(id)
		if (!parsed) return null
		return {
			record: parsed.record,
			links: parsed.links,
			backlinks: this.linkIndex.backlinks(id),
		}
	}

	tree(): readonly TreeNode[] {
		const rootChildren: TreeNode[] = []
		const dirNodes = new Map<string, TreeNode>()
		for (const id of [...this.notes.keys()].sort()) {
			const segments = id.split("/")
			let bucket = rootChildren
			let accumulated = ""
			for (let depth = 0; depth < segments.length; depth++) {
				const segment = segments[depth]
				if (!segment) continue
				accumulated = accumulated === "" ? segment : `${accumulated}/${segment}`
				const isLeaf = depth === segments.length - 1
				if (isLeaf) {
					bucket.push({ name: segment, noteId: id })
					break
				}
				let dirNode = dirNodes.get(accumulated)
				if (!dirNode) {
					dirNode = { name: segment, children: [] }
					dirNodes.set(accumulated, dirNode)
					bucket.push(dirNode)
				}
				bucket = dirNode.children ?? []
			}
		}
		return sortTree(rootChildren)
	}

	graph(): GraphData {
		return this.linkIndex.graph()
	}

	searchNotes(query: string, limit = 20): readonly SearchHit[] {
		return this.search.search(query, { limit })
	}

	suggestQueries(query: string, limit = 8): readonly string[] {
		return this.search.suggest(query, { limit })
	}

	stats(): VaultStats {
		return {
			noteCount: this.noteCount,
			unresolvedLinks: this.linkIndex.unresolvedLinks().length,
		}
	}

	private async safeMtimeMs(id: NoteId): Promise<number> {
		try {
			return await this.fs.getMtimeMs(this.config.vaultPath, id)
		} catch {
			return Date.now()
		}
	}
}

function sortTree(nodes: TreeNode[]): TreeNode[] {
	const sorted = [...nodes].sort((a, b) => {
		const aDir = a.children ? 0 : 1
		const bDir = b.children ? 0 : 1
		if (aDir !== bDir) return aDir - bDir
		return a.name.localeCompare(b.name)
	})
	for (const node of sorted) {
		if (node.children) node.children = sortTree(node.children)
	}
	return sorted
}
