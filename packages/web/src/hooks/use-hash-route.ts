import { useEffect, useState } from "react"

import { formatNoteRoute, GRAPH_ROUTE, parseHash, type Route } from "../state/router.js"

export function useHashRoute(): Route | null {
	const [route, setRoute] = useState<Route | null>(() => parseHash(window.location.hash))

	useEffect(() => {
		const onHashChange = (): void => {
			setRoute(parseHash(window.location.hash))
		}
		window.addEventListener("hashchange", onHashChange)
		return () => window.removeEventListener("hashchange", onHashChange)
	}, [])

	return route
}

export function navigateToNote(noteId: string): void {
	const next = formatNoteRoute(noteId)
	if (window.location.hash === next) {
		window.dispatchEvent(new HashChangeEvent("hashchange"))
	} else {
		window.location.hash = next
	}
}

export function navigateToGraph(): void {
	window.location.hash = GRAPH_ROUTE
}
