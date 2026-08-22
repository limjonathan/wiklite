import type {
	GraphDataDTO,
	NotePayloadDTO,
	SearchHitDTO,
	ServerEventDTO,
	TreeNodeDTO,
	VaultStatsDTO,
} from "./types.js"

export class ApiError extends Error {
	constructor(
		message: string,
		readonly status: number,
	) {
		super(message)
		this.name = "ApiError"
	}
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
	let response: Response
	try {
		response = await fetch(url, init)
	} catch (error) {
		throw new ApiError(`network error: ${String(error)}`, 0)
	}
	if (!response.ok) {
		let detail = response.statusText
		try {
			const body = (await response.json()) as { error?: string }
			if (typeof body.error === "string") detail = body.error
		} catch {
			// non-json error body — keep statusText
		}
		throw new ApiError(detail, response.status)
	}
	return (await response.json()) as T
}

const jsonInit = (method: string, body: unknown): RequestInit => ({
	method,
	headers: { "content-type": "application/json" },
	body: JSON.stringify(body),
})

export const api = {
	health: () => request<{ ok: boolean }>("/api/health"),
	stats: () => request<VaultStatsDTO>("/api/stats"),
	tree: () => request<{ tree: TreeNodeDTO[] }>("/api/tree"),
	getNote: (id: string) => request<NotePayloadDTO>(`/api/note?id=${encodeURIComponent(id)}`),
	saveNote: (id: string, content: string) =>
		request<ServerEventDTO>(`/api/note?id=${encodeURIComponent(id)}`, jsonInit("PUT", { content })),
	createNote: (id: string, content?: string) =>
		request<ServerEventDTO>("/api/note", jsonInit("POST", { id, content })),
	deleteNote: (id: string) =>
		request<ServerEventDTO>(`/api/note?id=${encodeURIComponent(id)}`, {
			method: "DELETE",
		}),
	search: (q: string, limit = 20) =>
		request<{ hits: SearchHitDTO[] }>(`/api/search?q=${encodeURIComponent(q)}&limit=${limit}`),
	suggest: (q: string) =>
		request<{ suggestions: string[] }>(`/api/suggest?q=${encodeURIComponent(q)}`),
	backlinks: (id: string) =>
		request<{ backlinks: NotePayloadDTO["backlinks"] }>(
			`/api/backlinks?id=${encodeURIComponent(id)}`,
		),
	graph: () => request<GraphDataDTO>("/api/graph"),
}

export function connectEvents(handlers: {
	onEvent: (event: ServerEventDTO) => void
	onStatus: (status: "connecting" | "live" | "offline") => void
}): () => void {
	let socket: WebSocket | null = null
	let closedByUser = false
	let retryDelayMs = 500

	const open = (): void => {
		handlers.onStatus("connecting")
		const protocol = window.location.protocol === "https:" ? "wss" : "ws"
		socket = new WebSocket(`${protocol}://${window.location.host}/ws`)
		socket.onopen = () => {
			retryDelayMs = 500
			handlers.onStatus("live")
		}
		socket.onmessage = (messageEvent) => {
			try {
				const event = JSON.parse(String(messageEvent.data)) as ServerEventDTO
				if (event.type === "index-delta") handlers.onEvent(event)
			} catch {
				// malformed frame — ignore
			}
		}
		socket.onclose = () => {
			handlers.onStatus("offline")
			if (!closedByUser) {
				window.setTimeout(open, retryDelayMs)
				retryDelayMs = Math.min(retryDelayMs * 2, 8000)
			}
		}
		socket.onerror = () => socket?.close()
	}

	open()
	return () => {
		closedByUser = true
		socket?.close()
	}
}
