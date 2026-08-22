export type Route = { view: "note"; noteId: string } | { view: "graph" }

export function parseHash(hash: string): Route | null {
	const raw = hash.replace(/^#\/?/, "")
	if (raw === "") return null
	if (raw === "graph") return { view: "graph" }
	if (raw.startsWith("note/")) {
		const encoded = raw.slice("note/".length)
		if (encoded === "") return null
		try {
			return { view: "note", noteId: decodeURIComponent(encoded) }
		} catch {
			return null
		}
	}
	return null
}

export function formatNoteRoute(noteId: string): string {
	return `#/note/${encodeURIComponent(noteId)}`
}

export const GRAPH_ROUTE = "#/graph"
