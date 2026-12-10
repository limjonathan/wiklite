import type { FastifyInstance } from "fastify"

const ALLOWED_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]", "::1"])

const CONTENT_SECURITY_POLICY = [
	"default-src 'self'",
	"script-src 'self'",
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' data: blob:",
	"font-src 'self' data:",
	"connect-src 'self' ws: wss:",
	"object-src 'none'",
	"base-uri 'none'",
	"form-action 'none'",
	"frame-ancestors 'none'",
].join("; ")

const STATIC_SECURITY_HEADERS: Readonly<Record<string, string>> = {
	"content-security-policy": CONTENT_SECURITY_POLICY,
	"x-content-type-options": "nosniff",
	"x-frame-options": "DENY",
	"referrer-policy": "no-referrer",
	"cross-origin-opener-policy": "same-origin",
	"cross-origin-resource-policy": "same-origin",
	"permissions-policy": "camera=(), microphone=(), geolocation=(), interest-cohort=()",
}

export function hostnameOf(hostHeader: string): string | null {
	const trimmed = hostHeader.trim().toLowerCase()
	if (trimmed === "") return null
	if (trimmed.startsWith("[")) {
		const end = trimmed.indexOf("]")
		if (end === -1) return null
		return trimmed.slice(0, end + 1)
	}
	const colon = trimmed.indexOf(":")
	const name = colon === -1 ? trimmed : trimmed.slice(0, colon)
	return name === "" ? null : name
}

export function isLoopbackHost(hostHeader: string): boolean {
	const hostname = hostnameOf(hostHeader)
	return hostname !== null && ALLOWED_HOSTNAMES.has(hostname)
}

export function registerSecurityHeaders(app: FastifyInstance): void {
	app.addHook("onSend", async (_request, reply, payload) => {
		for (const [name, value] of Object.entries(STATIC_SECURITY_HEADERS)) {
			reply.header(name, value)
		}
		return payload
	})
}

export function registerHostGuard(app: FastifyInstance): void {
	app.addHook("onRequest", async (request, reply) => {
		const host = request.headers.host
		if (host === undefined || !isLoopbackHost(host)) {
			return reply.status(403).send({ error: "host header not allowed" })
		}
		return undefined
	})
}
