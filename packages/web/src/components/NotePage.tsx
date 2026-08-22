import { type ReactElement, useEffect } from "react"

import { useVault } from "../state/vault.js"
import { EditorPane } from "./EditorPane.js"

export function NotePage({ noteId }: { noteId: string }): ReactElement {
	const vault = useVault()
	const payload = vault.current
	const isCurrent = payload?.record.id === noteId

	useEffect(() => {
		if (!isCurrent) void vault.openNote(noteId)
	}, [isCurrent, noteId, vault])

	return (
		<main className="note-page">
			<div className="note-header">
				<h1>{isCurrent ? payload.record.title : "loading…"}</h1>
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
				<EditorPane key={payload.record.id} payload={payload} />
			) : (
				<p className="loading-hint">loading {noteId}…</p>
			)}
		</main>
	)
}
