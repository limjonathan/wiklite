import * as nodeFs from "node:fs"
import * as path from "node:path"
import { fileURLToPath } from "node:url"

import fastifyStatic from "@fastify/static"
import websocket from "@fastify/websocket"
import { NotePathError, type ServerEvent, type VaultConfig } from "@wiklite/core"
import Fastify, { type FastifyInstance } from "fastify"
import { z } from "zod"
import { registerHostGuard, registerSecurityHeaders } from "./security.js"
import { NoteConflictError, NoteNotFoundError, VaultService } from "./vault-service.js"

const MAX_CONTENT_LENGTH = 2_000_000
const MAX_NOTE_ID_LENGTH = 512
const noteIdSchema = z.string().min(1).max(MAX_NOTE_ID_LENGTH)
const saveBodySchema = z.object({ content: z.string().max(MAX_CONTENT_LENGTH) })
const createBodySchema = z.object({
	id: noteIdSchema,
	content: z.string().max(MAX_CONTENT_LENGTH).optional(),
})

interface SocketLike {
	send: (payload: string) => unknown
	on: (event: string, listener: () => void) => unknown
}

function unwrapSocket(connection: unknown): SocketLike {
	const candidate = connection as { socket?: SocketLike }
	if (candidate && typeof candidate === "object" && candidate.socket) {
		return candidate.socket
	}
	return connection as SocketLike
}

function defaultWebDistDir(): string {
	const here = path.dirname(fileURLToPath(import.meta.url))
	const candidates = [path.resolve(here, "web"), path.resolve(here, "..", "..", "web", "dist")]
	for (const candidate of candidates) {
		if (nodeFs.existsSync(candidate)) return candidate
	}
	return candidates[0] as string
}

export interface HttpServerOptions {
	service: VaultService
	config: VaultConfig
	webDistDir?: string | null
}

export async function buildServer(options: HttpServerOptions): Promise<FastifyInstance> {
	const app = Fastify({
		logger: process.env.WIKLITE_LOG === "1",
		bodyLimit: MAX_CONTENT_LENGTH + 100_000,
	})

	registerSecurityHeaders(app)
	registerHostGuard(app)

	app.setErrorHandler((error, request, reply) => {
		if (error instanceof NoteNotFoundError) return reply.status(404).send({ error: error.message })
		if (error instanceof NoteConflictError) return reply.status(409).send({ error: error.message })
		if (error instanceof NotePathError) return reply.status(400).send({ error: error.message })
		const statusCode = (error as { statusCode?: number }).statusCode
		if (typeof statusCode === "number" && statusCode >= 400 && statusCode < 500) {
			return reply.status(statusCode).send({ error: "invalid request" })
		}
		request.log.error(error)
		return reply.status(500).send({ error: "internal server error" })
	})

	await app.register(websocket)
	registerRoutes(app, options)

	const webDistDir = options.webDistDir === undefined ? defaultWebDistDir() : options.webDistDir
	if (webDistDir !== null && nodeFs.existsSync(webDistDir)) {
		await app.register(fastifyStatic, {
			root: path.resolve(webDistDir),
			setHeaders: (reply, pathname) => {
				if (pathname.endsWith(".html")) {
					reply.header("Cache-Control", "no-cache")
				}
			},
		})
	}

	return app
}

export function registerRoutes(app: FastifyInstance, options: HttpServerOptions): void {
	const { service } = options

	app.get("/api/health", async () => ({ ok: true }))

	app.get("/api/stats", async () => service.stats())

	app.get("/api/tree", async () => ({ tree: service.tree() }))

	app.get("/api/note", async (request) => {
		const query = parseQuery(request.query, z.object({ id: noteIdSchema }))
		const payload = service.getNote(query.id)
		if (!payload) throw new NoteNotFoundError(`note not found: ${query.id}`)
		return payload
	})

	app.put("/api/note", async (request) => {
		const query = parseQuery(request.query, z.object({ id: noteIdSchema }))
		const body = parseBody(request.body, saveBodySchema)
		return service.saveNote(query.id, body.content)
	})

	app.post("/api/note", async (request) => {
		const body = parseBody(request.body, createBodySchema)
		return service.createNote(body.id, body.content)
	})

	app.delete("/api/note", async (request) => {
		const query = parseQuery(request.query, z.object({ id: noteIdSchema }))
		return service.deleteNote(query.id)
	})

	app.get("/api/search", async (request) => {
		const query = parseQuery(
			request.query,
			z.object({
				q: z.string(),
				limit: z.coerce.number().int().min(1).max(100).default(20),
			}),
		)
		return { hits: service.searchNotes(query.q, query.limit) }
	})

	app.get("/api/suggest", async (request) => {
		const query = parseQuery(
			request.query,
			z.object({
				q: z.string(),
				limit: z.coerce.number().int().min(1).max(20).default(8),
			}),
		)
		return { suggestions: service.suggestQueries(query.q, query.limit) }
	})

	app.get("/api/backlinks", async (request) => {
		const query = parseQuery(request.query, z.object({ id: noteIdSchema }))
		const payload = service.getNote(query.id)
		if (!payload) throw new NoteNotFoundError(`note not found: ${query.id}`)
		return { backlinks: payload.backlinks }
	})

	app.get("/api/graph", async () => service.graph())

	app.get("/ws", { websocket: true }, (connection) => {
		const socket = unwrapSocket(connection)
		socket.send(JSON.stringify({ type: "hello", noteCount: service.noteCount }))
		const listener = (event: ServerEvent): void => {
			socket.send(JSON.stringify(event))
		}
		const unsubscribe = service.subscribe(listener)
		socket.on("close", unsubscribe)
	})
}

function parseQuery<S extends z.ZodType>(input: unknown, schema: S): z.output<S> {
	const result = schema.safeParse(input ?? {})
	if (!result.success) {
		throw new NotePathError(describeIssues(result.error))
	}
	return result.data
}

function parseBody<S extends z.ZodType>(input: unknown, schema: S): z.output<S> {
	const result = schema.safeParse(input ?? {})
	if (!result.success) {
		throw new NotePathError(describeIssues(result.error))
	}
	return result.data
}

function describeIssues(error: unknown): string {
	if (error instanceof z.ZodError) {
		return error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")
	}
	return "invalid request payload"
}
