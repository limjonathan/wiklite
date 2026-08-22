import { type ReactElement, useEffect, useState } from "react"

import { BacklinksRail } from "./components/BacklinksRail.js"
import { CommandPalette } from "./components/CommandPalette.js"
import { GraphPage } from "./components/GraphPage.js"
import { NotePage } from "./components/NotePage.js"
import { Sidebar } from "./components/Sidebar.js"
import { Topbar } from "./components/Topbar.js"
import { useHashRoute } from "./hooks/use-hash-route.js"
import { VaultProvider } from "./state/vault.js"

const THEME_STORAGE_KEY = "wiklite-theme"

function Shell(): ReactElement {
	const route = useHashRoute()
	const [paletteOpen, setPaletteOpen] = useState(false)
	const [treeFilter, setTreeFilter] = useState("")

	useEffect(() => {
		const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY) ?? "dark"
		document.documentElement.dataset.theme = savedTheme
	}, [])

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent): void => {
			if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
				event.preventDefault()
				setPaletteOpen((open) => !open)
			}
		}
		window.addEventListener("keydown", onKeyDown)
		return () => window.removeEventListener("keydown", onKeyDown)
	}, [])

	const toggleTheme = (): void => {
		const root = document.documentElement
		const next = root.dataset.theme === "light" ? "dark" : "light"
		root.dataset.theme = next
		window.localStorage.setItem(THEME_STORAGE_KEY, next)
	}

	return (
		<div className="app-shell">
			<Topbar onOpenPalette={() => setPaletteOpen(true)} onToggleTheme={toggleTheme} />
			<div className="app-body">
				<Sidebar onFilter={setTreeFilter} filter={treeFilter} />
				{route?.view === "graph" ? (
					<GraphPage />
				) : route?.view === "note" ? (
					<NotePage key={route.noteId} noteId={route.noteId} />
				) : (
					<main className="welcome">
						<h2>Welcome to your vault</h2>
						<p>
							Pick a note from the sidebar or press <kbd>Ctrl</kbd>+<kbd>K</kbd> to jump anywhere.
						</p>
					</main>
				)}
				{route?.view === "note" && <BacklinksRail />}
			</div>
			{paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
		</div>
	)
}

export function App(): ReactElement {
	return (
		<VaultProvider>
			<Shell />
		</VaultProvider>
	)
}
