import { type ReactElement, useCallback, useEffect, useState } from "react"

import { formatNoteRoute } from "../state/router.js"
import { useVault } from "../state/vault.js"
import { EditorPane } from "./EditorPane.js"
import { PreviewPane } from "./PreviewPane.js"

const MODE_STORAGE_KEY = "wiklite-note-mode"

type NoteMode = "source" | "preview"

function initialMode(): NoteMode {
	return window.localStorage.getItem(MODE_STORAGE_KEY) === "preview" ? "preview" : "source"
}

export function NotePage({ noteId }: { noteId: string }): ReactElement {
	const vault = useVault()
	const payload = vault.current
	const isCurrent = payload?.record.id === noteId
	const [mode, setMode] = useState<NoteMode>(initialMode)

	useEffect(() => {
		if (!isCurrent) void vault.openNote(noteId)
	}, [isCurrent, noteId, vault])

	const switchMode = useCallback(
		async (next: NoteMode): Promise<void> => {
			if (next === mode) return
			if (next === "preview") await vault.flushSave()
			window.localStorage.setItem(MODE_STORAGE_KEY, next)
			setMode(next)
		},
		[mode, vault],
	)

	const openLinkTarget = useCallback(
		(target: string): void => {
			const resolved = vault.known.resolve(target)
			if (resolved !== null) {
				window.location.hash = formatNoteRoute(resolved)
			} else {
				void vault.createAndOpen(`${target}.md`)
			}
		},
		[vault],
	)

	return (
		<main className="note-page">
			<div className="note-header">
				<div className="note-title-row">
					<h1>{isCurrent ? payload.record.title : "loading…"}</h1>
					{isCurrent && (
						<div className="mode-switch" role="group" aria-label="view mode">
							<button
								type="button"
								className={mode === "source" ? "mode-btn active" : "mode-btn"}
								onClick={() => void switchMode("source")}
							>
								source
							</button>
							<button
								type="button"
								className={mode === "preview" ? "mode-btn active" : "mode-btn"}
								onClick={() => void switchMode("preview")}
							>
								preview
							</button>
						</div>
					)}
				</div>
				{isCurrent && payload.record.tags.length > 0 && (
					<div className="tag-row">
						{payload.record.tags.map((tag) => (
							<span key={tag} className="tag-chip">
								#{tag}
							</span>
						))}
					</div>
				)}
			</div>
			{isCurrent ? (
				mode === "preview" ? (
					<PreviewPane source={payload.record.body} onOpenLink={openLinkTarget} />
				) : (
					<EditorPane key={payload.record.id} payload={payload} />
				)
			) : (
				<p className="loading-hint">loading {noteId}…</p>
			)}
		</main>
	)
}
