import { mkdir, mkdtemp, rm, unlink, writeFile } from "node:fs/promises"
import * as os from "node:os"
import * as path from "node:path"

import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"

import { startWatcher, type WatcherHandle } from "./watcher.js"

type ObservedEvent = { relativePath: string; kind: string }

let vaultRoot = ""
const handles: WatcherHandle[] = []

beforeAll(async () => {
	vaultRoot = await mkdtemp(path.join(os.tmpdir(), "wiklite-watch-"))
})

afterEach(async () => {
	for (const handle of handles.splice(0)) {
		await handle.close()
	}
})

afterEach(async () => {
	await rm(vaultRoot, { recursive: true, force: true })
	vaultRoot = await mkdtemp(path.join(os.tmpdir(), "wiklite-watch-"))
})

function collect(ignorePatterns: readonly string[] = []) {
	const events: ObservedEvent[] = []
	const handle = startWatcher({
		vaultPath: vaultRoot,
		ignorePatterns,
		onEvent: async (relativePath, kind) => {
			events.push({ relativePath, kind })
		},
	})
	handles.push(handle)
	return { events, readyThen: handle.ready }
}

describe("startWatcher", () => {
	it("emits upsert for created and modified notes", async () => {
		const { events, readyThen } = collect()
		await readyThen

		await writeFile(path.join(vaultRoot, "a.md"), "# A")
		await vi.waitFor(
			() => {
				expect(
					events.some((event) => event.relativePath === "a.md" && event.kind === "upsert"),
				).toBe(true)
			},
			{ timeout: 5000 },
		)

		await writeFile(path.join(vaultRoot, "a.md"), "# A revised")
		await vi.waitFor(
			() => {
				expect(events.filter((event) => event.kind === "upsert").length).toBeGreaterThanOrEqual(2)
			},
			{ timeout: 5000 },
		)
	})

	it("emits remove on deletion", async () => {
		const filePath = path.join(vaultRoot, "doomed.md")
		await writeFile(filePath, "x")
		const { events, readyThen } = collect()
		await readyThen

		await unlink(filePath)
		await vi.waitFor(
			() => {
				expect(
					events.some((event) => event.relativePath === "doomed.md" && event.kind === "remove"),
				).toBe(true)
			},
			{ timeout: 5000 },
		)
	})

	it("ignores files matching ignore patterns", async () => {
		const { events, readyThen } = collect([".trash/**"])
		await readyThen

		await mkdir(path.join(vaultRoot, ".trash"), { recursive: true })
		await writeFile(path.join(vaultRoot, ".trash", "junk.md"), "junk")
		await writeFile(path.join(vaultRoot, "kept.md"), "kept")
		await vi.waitFor(
			() => {
				expect(events.some((event) => event.relativePath === "kept.md")).toBe(true)
			},
			{ timeout: 5000 },
		)
		expect(events.some((event) => event.relativePath.startsWith(".trash/"))).toBe(false)
	})
})
