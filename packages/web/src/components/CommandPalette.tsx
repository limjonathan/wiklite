import { type ReactElement, useEffect, useMemo, useRef, useState } from "react"
import { navigateToGraph, navigateToNote } from "../hooks/use-hash-route.js"
import { fuzzyFilter } from "../lib/fuzzy.js"
import { GRAPH_ROUTE } from "../state/router.js"
import { useVault } from "../state/vault.js"

interface PaletteEntry {
	id: string
	title: string
	run: () => void
	hint?: string
}

export function CommandPalette({ onClose }: { onClose: () => void }): ReactElement {
	const vault = useVault()
	const [query, setQuery] = useState("")
	const [selected, setSelected] = useState(0)
	const inputRef = useRef<HTMLInputElement>(null)

	useEffect(() => {
		inputRef.current?.focus()
	}, [])

	const entries = useMemo<PaletteEntry[]>(() => {
		const commands: PaletteEntry[] = [
			{
				id: "cmd:new-note",
				title: "New note…",
				run: () => {
					const stamp = new Date().toISOString().slice(0, 16).replaceAll(":", "-")
					void vault.createAndOpen(`untitled-${stamp}.md`)
				},
				hint: "command",
			},
			{ id: "cmd:graph", title: "Open graph view", run: navigateToGraph, hint: "command" },
			{
				id: "cmd:theme",
				title: "Toggle theme",
				run: () => {
					const root = document.documentElement
					root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light"
				},
				hint: "command",
			},
		]
		const noteEntries: PaletteEntry[] = vault.summaries.map((summary) => ({
			id: summary.id,
			title: summary.title,
			hint: summary.id,
			run: () => navigateToNote(summary.id),
		}))
		const filteredCommands = fuzzyFilter(query, commands, 3)
		const filteredNotes = fuzzyFilter(query, noteEntries, 12)
		return [...filteredCommands.map((hit) => hit.item), ...filteredNotes.map((hit) => hit.item)]
	}, [query, vault.summaries, vault])

	useEffect(() => {
		setSelected(0)
	}, [query])

	const execute = (entry: PaletteEntry | undefined): void => {
		if (!entry) return
		entry.run()
		onClose()
	}

	const onKeyDown = (event: React.KeyboardEvent): void => {
		if (event.key === "Escape") {
			onClose()
			return
		}
		if (event.key === "ArrowDown") {
			event.preventDefault()
			setSelected((index) => Math.min(index + 1, entries.length - 1))
			return
		}
		if (event.key === "ArrowUp") {
			event.preventDefault()
			setSelected((index) => Math.max(index - 1, 0))
			return
		}
		if (event.key === "Enter") {
			event.preventDefault()
			execute(entries[selected])
		}
	}

	return (
		<div className="palette-backdrop" onMouseDown={onClose} role="presentation">
			<div className="palette" role="dialog" onMouseDown={(e) => e.stopPropagation()}>
				<input
					ref={inputRef}
					className="palette-input"
					placeholder="jump to note or run a command…"
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					onKeyDown={onKeyDown}
				/>
				<ul className="palette-list">
					{entries.map((entry, index) => (
						<li key={entry.id}>
							<button
								type="button"
								className={`palette-item${index === selected ? " selected" : ""}`}
								onMouseEnter={() => setSelected(index)}
								onClick={() => execute(entry)}
							>
								<span>{entry.title}</span>
								<span className="palette-hint">{entry.hint ?? ""}</span>
							</button>
						</li>
					))}
					{entries.length === 0 && <li className="palette-empty">no matches</li>}
				</ul>
				{query.trim() !== "" && (
					<button
						type="button"
						className="palette-create"
						onClick={() => {
							const slug = query
								.trim()
								.toLowerCase()
								.replaceAll(/[^a-z0-9/_-]+/gu, "-")
								.replace(/^-+|-+$/g, "")
							void vault.createAndOpen(`${slug || "untitled"}.md`)
							onClose()
						}}
					>
						create “{query.trim()}” as new note
					</button>
				)}
			</div>
		</div>
	)
}

export const paletteRouteHint = GRAPH_ROUTE
