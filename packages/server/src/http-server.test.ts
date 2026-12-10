import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { buildServer } from "./http-server.js"
import { VaultService } from "./vault-service.js"
import { memoryFs, testConfig } from "./vault-service.test.js"

let app: Awaited<ReturnType<typeof buildServer>>

beforeAll(async () => {
	const service = new VaultService(
		memoryFs({
			"a.md": "hello [[B]]",
			"b.md": "# B\ncontent words",
		}),
		testConfig(),
	)
	await service.initialize()
	app = await buildServer({ service, config: testConfig(), webDistDir: null })
})

afterAll(async () => {
	await app.close()
})

describe("HTTP API", () => {
	it("reports health and stats", async () => {
		const health = await app.inject({ method: "GET", url: "/api/health" })
		expect(health.statusCode).toBe(200)
		expect(health.json()).toEqual({ ok: true })

		const stats = await app.inject({ method: "GET", url: "/api/stats" })
		expect(stats.json()).toMatchObject({ noteCount: 2 })
	})

	it("returns the file tree", async () => {
		const response = await app.inject({ method: "GET", url: "/api/tree" })
		const body = response.json()
		expect(body.tree.some((node: { name: string }) => node.name === "a.md")).toBe(true)
	})

	it("serves note payloads with backlinks", async () => {
		const response = await app.inject({
			method: "GET",
			url: `/api/note?id=${encodeURIComponent("b.md")}`,
		})
		expect(response.statusCode).toBe(200)
		const payload = response.json()
		expect(payload.record.id).toBe("b.md")
		expect(payload.backlinks.map((entry: { sourceId: string }) => entry.sourceId)).toEqual(["a.md"])
	})

	it("404s unknown notes and 400s traversal ids", async () => {
		const missing = await app.inject({ method: "GET", url: "/api/note?id=ghost.md" })
		expect(missing.statusCode).toBe(404)

		const evil = await app.inject({ method: "GET", url: "/api/note?id=..%2Fevil.md" })
		expect(evil.statusCode).toBe(400)
	})

	it("creates notes via POST and conflicts on duplicates", async () => {
		const created = await app.inject({
			method: "POST",
			url: "/api/note",
			payload: { id: "c.md" },
		})
		expect(created.statusCode).toBe(200)
		expect(created.json().type).toBe("index-delta")

		const duplicate = await app.inject({
			method: "POST",
			url: "/api/note",
			payload: { id: "c.md" },
		})
		expect(duplicate.statusCode).toBe(409)
	})

	it("saves content via PUT and validates bodies", async () => {
		const saved = await app.inject({
			method: "PUT",
			url: `/api/note?id=${encodeURIComponent("c.md")}`,
			payload: { content: "# C rewritten" },
		})
		expect(saved.statusCode).toBe(200)

		const reread = await app.inject({
			method: "GET",
			url: "/api/note?id=c.md",
		})
		expect(reread.json().record.body).toContain("# C rewritten")

		const invalid = await app.inject({
			method: "PUT",
			url: "/api/note?id=c.md",
			payload: { content: 42 },
		})
		expect(invalid.statusCode).toBe(400)
	})

	it("deletes notes via DELETE then reports 404", async () => {
		const removed = await app.inject({ method: "DELETE", url: "/api/note?id=c.md" })
		expect(removed.statusCode).toBe(200)

		const gone = await app.inject({ method: "GET", url: "/api/note?id=c.md" })
		expect(gone.statusCode).toBe(404)

		const repeat = await app.inject({ method: "DELETE", url: "/api/note?id=c.md" })
		expect(repeat.statusCode).toBe(404)
	})

	it("searches, suggests, backlinks and graphs", async () => {
		const search = await app.inject({ method: "GET", url: "/api/search?q=words" })
		expect(search.json().hits.map((hit: { id: string }) => hit.id)).toContain("b.md")

		const suggest = await app.inject({ method: "GET", url: "/api/suggest?q=con" })
		expect(Array.isArray(suggest.json().suggestions)).toBe(true)

		const backlinks = await app.inject({
			method: "GET",
			url: "/api/backlinks?id=b.md",
		})
		expect(backlinks.json().backlinks).toHaveLength(1)

		const graph = await app.inject({ method: "GET", url: "/api/graph" })
		const graphBody = graph.json()
		expect(graphBody.nodes).toHaveLength(2)
		expect(graphBody.edges).toContainEqual({ sourceId: "a.md", targetId: "b.md" })
	})
})

describe("HTTP hardening", () => {
	it("sets security headers on API responses", async () => {
		const response = await app.inject({ method: "GET", url: "/api/health" })
		expect(response.headers["x-content-type-options"]).toBe("nosniff")
		expect(response.headers["x-frame-options"]).toBe("DENY")
		expect(response.headers["referrer-policy"]).toBe("no-referrer")
		expect(String(response.headers["content-security-policy"])).toContain("default-src 'self'")
	})

	it("rejects non-loopback host headers", async () => {
		const response = await app.inject({
			method: "GET",
			url: "/api/health",
			headers: { host: "evil.example.com" },
		})
		expect(response.statusCode).toBe(403)
		expect(response.json()).toEqual({ error: "host header not allowed" })
	})

	it("accepts localhost and 127.0.0.1 hosts with any port", async () => {
		for (const host of ["localhost:8080", "127.0.0.1:1", "[::1]:9000"]) {
			const response = await app.inject({ method: "GET", url: "/api/health", headers: { host } })
			expect(response.statusCode).toBe(200)
		}
	})

	it("rejects oversized note ids", async () => {
		const response = await app.inject({
			method: "GET",
			url: `/api/note?id=${"a".repeat(600)}.md`,
		})
		expect(response.statusCode).toBe(400)
	})

	it("rejects oversized bodies", async () => {
		const response = await app.inject({
			method: "PUT",
			url: "/api/note?id=a.md",
			payload: { content: "x".repeat(2_500_000) },
		})
		expect(response.statusCode).toBe(413)
	})
})
