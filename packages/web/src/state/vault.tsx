import {
	createContext,
	type ReactNode,
	type RefObject,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react"

import { api, connectEvents } from "../api/client.js"
import type { NotePayloadDTO, TreeNodeDTO } from "../api/types.js"
import { type KnownIndex, makeKnownIndex } from "../editor/wikilink-ranges.js"
import { formatNoteRoute } from "./router.js"

export interface NoteSummary {
	id: string
	title: string
}

export type ConnectionStatus = "connecting" | "live" | "offline"
export type SaveStatus = "idle" | "saving" | "saved" | "error"

interface VaultContextValue {
	status: ConnectionStatus
	saveStatus: SaveStatus
	tree: TreeNodeDTO[]
	summaries: NoteSummary[]
	known: KnownIndex
	current: NotePayloadDTO | null
	dirty: boolean
	stats: { noteCount: number; unresolvedLinks: number }
	openNote: (id: string) => Promise<void>
	createAndOpen: (id: string) => Promise<void>
	deleteCurrent: () => Promise<void>
	markSaving: () => void
	markSaved: () => void
	markSaveError: () => void
	setDirty: (dirty: boolean) => void
	flushSave: () => Promise<boolean>
	currentIdRef: RefObject<string | null>
	dirtyRef: RefObject<boolean>
	docSourceRef: RefObject<(() => string) | null>
}

const VaultContext = createContext<VaultContextValue | null>(null)

export function useVault(): VaultContextValue {
	const context = useContext(VaultContext)
	if (!context) throw new Error("useVault must be used inside VaultProvider")
	return context
}

function collectSummaries(nodes: TreeNodeDTO[], out: NoteSummary[] = []): NoteSummary[] {
	for (const node of nodes) {
		if (node.noteId) {
			out.push({
				id: node.noteId,
				title: node.name.replace(/\.md$/u, ""),
			})
		}
		if (node.children) collectSummaries(node.children, out)
	}
	return out
}

export function VaultProvider({ children }: { children: ReactNode }): ReactNode {
	const [status, setStatus] = useState<ConnectionStatus>("connecting")
	const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle")
	const [tree, setTree] = useState<TreeNodeDTO[]>([])
	const [summaries, setSummaries] = useState<NoteSummary[]>([])
	const [current, setCurrent] = useState<NotePayloadDTO | null>(null)
	const [dirty, setDirtyState] = useState(false)
	const [stats, setStats] = useState({ noteCount: 0, unresolvedLinks: 0 })

	const currentIdRef = useRef<string | null>(null)
	const dirtyRef = useRef(false)
	const docSourceRef = useRef<(() => string) | null>(null)
	const treeRefreshTimer = useRef<number | undefined>(undefined)

	const refreshTree = useCallback(async (): Promise<void> => {
		try {
			const treeResponse = await api.tree()
			setTree(treeResponse.tree)
			setSummaries(collectSummaries(treeResponse.tree))
			setStats(await api.stats())
		} catch {
			// transient — next delta retries via refresh scheduling
		}
	}, [])

	const scheduleTreeRefresh = useCallback((): void => {
		if (treeRefreshTimer.current !== undefined) return
		treeRefreshTimer.current = window.setTimeout(() => {
			treeRefreshTimer.current = undefined
			void refreshTree()
		}, 300)
	}, [refreshTree])

	const openNote = useCallback(async (id: string): Promise<void> => {
		try {
			const payload = await api.getNote(id)
			currentIdRef.current = payload.record.id
			dirtyRef.current = false
			setDirtyState(false)
			setCurrent(payload)
		} catch (error) {
			if (error instanceof Error && error.name === "ApiError") {
				currentIdRef.current = id
				setCurrent(null)
			}
		}
	}, [])

	const createAndOpen = useCallback(
		async (rawId: string): Promise<void> => {
			const id = rawId.endsWith(".md") ? rawId : `${rawId}.md`
			await api.createNote(id)
			window.location.hash = formatNoteRoute(id)
			await openNote(id)
			scheduleTreeRefresh()
		},
		[openNote, scheduleTreeRefresh],
	)

	const deleteCurrent = useCallback(async (): Promise<void> => {
		const id = currentIdRef.current
		if (!id) return
		await api.deleteNote(id)
		currentIdRef.current = null
		setCurrent(null)
		scheduleTreeRefresh()
	}, [scheduleTreeRefresh])

	const flushSave = useCallback(async (): Promise<boolean> => {
		const id = currentIdRef.current
		const readDoc = docSourceRef.current
		if (!id || !readDoc) return false
		const content = readDoc()
		setSaveStatus("saving")
		try {
			await api.saveNote(id, content)
			dirtyRef.current = false
			setDirtyState(false)
			setSaveStatus("saved")
			setCurrent((previous) =>
				previous && previous.record.id === id
					? { ...previous, record: { ...previous.record, body: content } }
					: previous,
			)
			return true
		} catch {
			setSaveStatus("error")
			return false
		}
	}, [])

	const applyEvent = useCallback(
		(event: {
			delta: { type: string; note?: { id: string; title: string }; id?: string }
		}): void => {
			if (event.delta.type === "upsert" && event.delta.note) {
				const note = event.delta.note
				setSummaries((previous) => {
					const others = previous.filter((summary) => summary.id !== note.id)
					return [...others, { id: note.id, title: note.title }]
				})
				if (currentIdRef.current === note.id && !dirtyRef.current) {
					void api
						.getNote(note.id)
						.then((payload) => setCurrent(payload))
						.catch(() => undefined)
				}
			} else if (event.delta.type === "remove" && event.delta.id) {
				const removedId = event.delta.id
				setSummaries((previous) => previous.filter((summary) => summary.id !== removedId))
				if (currentIdRef.current === removedId) {
					currentIdRef.current = null
					setCurrent(null)
				}
			}
			scheduleTreeRefresh()
		},
		[scheduleTreeRefresh],
	)

	useEffect(() => {
		void refreshTree()
		return connectEvents({
			onEvent: (event) => {
				if (event.type === "index-delta") applyEvent(event)
			},
			onStatus: setStatus,
		})
	}, [applyEvent, refreshTree])

	const known = useMemo(() => makeKnownIndex(summaries.map((summary) => summary.id)), [summaries])

	const value = useMemo<VaultContextValue>(
		() => ({
			status,
			saveStatus,
			tree,
			summaries,
			known,
			current,
			dirty,
			stats,
			openNote,
			createAndOpen,
			deleteCurrent,
			markSaving: () => setSaveStatus("saving"),
			markSaved: () => setSaveStatus("saved"),
			markSaveError: () => setSaveStatus("error"),
			setDirty: (next: boolean) => {
				dirtyRef.current = next
				setDirtyState(next)
			},
			flushSave,
			currentIdRef,
			dirtyRef,
			docSourceRef,
		}),
		[
			status,
			saveStatus,
			tree,
			summaries,
			known,
			current,
			dirty,
			stats,
			openNote,
			createAndOpen,
			deleteCurrent,
			flushSave,
		],
	)

	return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>
}
