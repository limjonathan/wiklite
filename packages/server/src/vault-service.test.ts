import type { ServerEvent } from "@wiklite/core"

import { parseVaultConfig, type VaultConfig } from "@wiklite/core"
import { describe, expect, it } from "vitest"
import type { WritableVaultFs } from "./node-vault-fs.js"
import {
	NoteConflictError,
	NoteNotFoundError,
	type TreeNode,
	VaultService,
} from "./vault-service.js"

export function memoryFs(files: Readonly<Record<string, string>>): WritableVaultFs {
	const store = new Map(Object.entries(files))
	return {
		listAllFiles: async () => [...store.keys()].sort(),
		readFile: async (_vaultPath, relativePath) => {
			const content = store.get(relativePath)
			if (content === undefined) throw new Error(`missing file: ${relativePath}`)
			return content
		},
		getMtimeMs: async () => 0,
		writeFile: async (_vaultPath, relativePath, content) => {
			store.set(relativePath, content)
			return 42
		},
		deleteFile: async (_vaultPath, relativePath) => {
			if (!store.delete(relativePath)) throw new Error(`missing file: ${relativePath}`)
		},
	}
}

export function testConfig(vaultPath = "/virtual"): VaultConfig {
	return parseVaultConfig({ name: "test", vaultPath })
}

describe("VaultService", () => {
	it("initializes indexes from the vault scan", async () => {
		const service = new VaultService(
			memoryFs({
				"a.md": "hello [[B]]",
				"b.md": "# B\ncontent words",
				".obsidian/app.json": "{}",
			}),
			testConfig(),
		)
		await service.initialize()
		expect(service.noteCount).toBe(2)
		const b = service.getNote("b.md")
		if (!b) throw new Error("missing b.md")
		expect(b.backlinks.map((entry) => entry.sourceId)).toEqual(["a.md"])
	})

	it("publishes upsert deltas including stale link ids on re-parse", async () => {
		const service = new VaultService(memoryFs({ "a.md": "hello [[B]]" }), testConfig())
		const events: ServerEvent[] = []
		service.subscribe((event) => events.push(event))

		await service.applyUpsert("a.md")
		await service.applyUpsert("a.md")

		expect(events).toHaveLength(2)
		const first = events[0]
		const second = events[1]
		if (!first || !second) throw new Error("missing events")
		expect(first.type).toBe("index-delta")
		expect(first.delta.type).toBe("upsert")
		expect(first.removedLinkIds).toEqual([])
		expect(second.removedLinkIds.length).toBe(first.links.length)
	})

	it("returns null removal deltas for unknown files and real ones for known files", async () => {
		const service = new VaultService(memoryFs({ "gone-soon.md": "x" }), testConfig())
		await service.initialize()
		const events: ServerEvent[] = []
		service.subscribe((event) => events.push(event))

		expect(service.applyRemoval("never-was.md")).toBeNull()
		service.applyRemoval("gone-soon.md")

		expect(service.noteCount).toBe(0)
		expect(events).toHaveLength(1)
		expect(events[0]?.delta).toEqual({ type: "remove", id: "gone-soon.md" })
	})

	it("saveNote rejects missing notes and updates search content", async () => {
		const service = new VaultService(memoryFs({ "n.md": "original" }), testConfig())
		await service.initialize()

		await expect(service.saveNote("ghost.md", "x")).rejects.toBeInstanceOf(NoteNotFoundError)

		await service.saveNote("n.md", "quantum mechanics notes")
		expect(service.searchNotes("quantum").map((hit) => hit.id)).toEqual(["n.md"])
	})

	it("createNote writes a titled template and conflicts on duplicates", async () => {
		const fs = memoryFs({})
		const service = new VaultService(fs, testConfig())

		await service.createNote("notes/c.md")
		expect(await fs.readFile("/v", "notes/c.md")).toBe("# c\n")

		await expect(service.createNote("notes/c.md")).rejects.toBeInstanceOf(NoteConflictError)
	})

	it("deleteNote removes the underlying file", async () => {
		const fs = memoryFs({ "doomed.md": "x" })
		const service = new VaultService(fs, testConfig())
		await service.initialize()

		await service.deleteNote("doomed.md")

		expect(service.noteCount).toBe(0)
		await expect(fs.readFile("/v", "doomed.md")).rejects.toThrow()
		await expect(service.deleteNote("doomed.md")).rejects.toBeInstanceOf(NoteNotFoundError)
	})

	it("builds a folder-sorted tree", async () => {
		const service = new VaultService(
			memoryFs({ "z-root.md": "", "a/zebra.md": "", "a/apple.md": "", "m.md": "" }),
			testConfig(),
		)
		await service.initialize()
		const tree = service.tree() as TreeNode[]
		expect(tree.map((node) => node.name)).toEqual(["a", "m.md", "z-root.md"])
		const folder = tree[0]?.children ?? []
		expect(folder.map((node) => node.name)).toEqual(["apple.md", "zebra.md"])
		expect(tree[0]?.children?.[0]?.noteId).toBe("a/apple.md")
	})

	it("exposes resolved graph edges and stats", async () => {
		const service = new VaultService(
			memoryFs({ "hub.md": "[[spoke]]", "spoke.md": "back", "lost.md": "[[ghost]]" }),
			testConfig(),
		)
		await service.initialize()
		const graph = service.graph()
		expect(graph.edges).toContainEqual({ sourceId: "hub.md", targetId: "spoke.md" })
		expect(service.stats()).toEqual({ noteCount: 3, unresolvedLinks: 1 })
	})
})
