import { EditorState } from "@codemirror/state"
import { EditorView } from "@codemirror/view"
import { type ReactElement, useEffect, useRef } from "react"

import { api } from "../api/client.js"
import type { NotePayloadDTO } from "../api/types.js"
import { assembleEditor, knownIndexField, setKnownIndex } from "../editor/setup-editor.js"
import { makeKnownIndex } from "../editor/wikilink-ranges.js"
import { formatNoteRoute } from "../state/router.js"
import { useVault } from "../state/vault.js"

const AUTOSAVE_DELAY_MS = 800

export function EditorPane({ payload }: { payload: NotePayloadDTO }): ReactElement {
	const vault = useVault()
	const hostRef = useRef<HTMLDivElement>(null)
	const viewRef = useRef<EditorView | null>(null)
	const autosaveTimer = useRef<number | undefined>(undefined)

	const clearAutosave = (): void => {
		if (autosaveTimer.current !== undefined) window.clearTimeout(autosaveTimer.current)
		autosaveTimer.current = undefined
	}

	const saveNow = async (): Promise<void> => {
		const view = viewRef.current
		if (!view) return
		vault.markSaving()
		try {
			await api.saveNote(payload.record.id, view.state.doc.toString())
			vault.setDirty(false)
			vault.markSaved()
		} catch {
			vault.markSaveError()
		}
	}

	const scheduleAutosave = (): void => {
		clearAutosave()
		autosaveTimer.current = window.setTimeout(() => {
			void saveNow()
		}, AUTOSAVE_DELAY_MS)
	}

	useEffect(() => {
		const host = hostRef.current
		if (!host) return

		const openTarget = (target: string): void => {
			const activeView = viewRef.current
			if (!activeView) return
			const resolvedId = activeView.state.field(knownIndexField).resolve(target)
			if (resolvedId !== null) {
				window.location.hash = formatNoteRoute(resolvedId)
			} else {
				void vault.createAndOpen(`${target}.md`)
			}
		}

		const view = new EditorView({
			parent: host,
			state: EditorState.create({
				doc: payload.record.body,
				extensions: assembleEditor({
					known: vault.known,
					onDirty: () => {
						vault.setDirty(true)
						scheduleAutosave()
					},
					onRequestSave: () => {
						void saveNow()
					},
					onOpenLink: openTarget,
				}),
			}),
		})
		viewRef.current = view

		return () => {
			clearAutosave()
			view.destroy()
			viewRef.current = null
		}
	}, [payload.record.id])

	useEffect(() => {
		const view = viewRef.current
		if (!view) return
		view.dispatch({
			effects: setKnownIndex.of(makeKnownIndex(vault.summaries.map((summary) => summary.id))),
		})
	}, [vault.summaries])

	return <div className="editor-host" ref={hostRef} />
}
