import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import * as os from "node:os"
import * as path from "node:path"
import { DEFAULT_IGNORE_PATTERNS, NotePathError, parseVaultConfig } from "@wiklite/core"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { NodeVaultFs } from "./node-vault-fs.js"

let vaultRoot = ""

beforeAll(async () => {
	vaultRoot = await mkdtemp(path.join(os.tmpdir(), "wiklite-fs-"))
	await mkdir(path.join(vaultRoot, "notes", "deep"), { recursive: true })
	await mkdir(path.join(vaultRoot, ".git"), { recursive: true })
	await mkdir(path.join(vaultRoot, ".obsidian"), { recursive: true })
	await writeFile(path.join(vaultRoot, "notes", "deep", "leaf.md"), "# leaf")
	await writeFile(path.join(vaultRoot, "top.md"), "top")
	await writeFile(path.join(vaultRoot, ".git", "config"), "[core]")
	await writeFile(path.join(vaultRoot, ".obsidian", "app.json"), "{}")
})

afterAll(async () => {
	if (vaultRoot !== "") await rm(vaultRoot, { recursive: true, force: true })
})

function makeFs(): NodeVaultFs {
	return new NodeVaultFs(
		parseVaultConfig({
			name: "fs-test",
			vaultPath: vaultRoot,
			ignore: [...DEFAULT_IGNORE_PATTERNS],
		}),
	)
}

describe("NodeVaultFs", () => {
	it("lists all files recursively with posix separators, skipping ignored dirs", async () => {
		const fsAdapter = makeFs()
		const files = await fsAdapter.listAllFiles(vaultRoot)
		expect(files).toContain("notes/deep/leaf.md")
		expect(files).toContain("top.md")
		expect(files.some((file) => file.includes(".git/"))).toBe(false)
		expect(files.some((file) => file.includes(".obsidian/"))).toBe(false)
	})

	it("reads files inside the vault", async () => {
		const fsAdapter = makeFs()
		expect(await fsAdapter.readFile(vaultRoot, "top.md")).toBe("top")
	})

	it("rejects traversal outside the vault", async () => {
		const fsAdapter = makeFs()
		await expect(fsAdapter.readFile(vaultPath(), "../outside.md")).rejects.toBeInstanceOf(
			NotePathError,
		)
		await expect(fsAdapter.writeFile(vaultPath(), "a/../../evil.md", "x")).rejects.toBeInstanceOf(
			NotePathError,
		)
	})

	it("writes nested notes and reports mtimeMs", async () => {
		const fsAdapter = makeFs()
		const mtimeMs = await fsAdapter.writeFile(vaultPath(), "notes/new/note.md", "# new")
		expect(mtimeMs).toBeGreaterThan(0)
		expect(await fsAdapter.readFile(vaultPath(), "notes/new/note.md")).toBe("# new")
	})

	it("deletes files and throws for missing ones", async () => {
		const fsAdapter = makeFs()
		await fsAdapter.writeFile(vaultPath(), "temp.md", "x")
		await fsAdapter.deleteFile(vaultPath(), "temp.md")
		await expect(fsAdapter.deleteFile(vaultPath(), "temp.md")).rejects.toThrow()
	})
})

function vaultPath(): string {
	return vaultRoot
}

describe("NodeVaultFs symlink containment", () => {
	it("refuses to read, write or delete through a symlink that escapes the vault", async () => {
		const outside = await mkdtemp(path.join(os.tmpdir(), "wiklite-outside-"))
		await writeFile(path.join(outside, "target.md"), "outside content")
		const fsAdapter = makeFs()
		const linkPath = path.join(vaultRoot, "escape.md")
		await (await import("node:fs/promises")).symlink(path.join(outside, "target.md"), linkPath)

		await expect(fsAdapter.readFile(vaultRoot, "escape.md")).rejects.toBeInstanceOf(NotePathError)
		await expect(fsAdapter.writeFile(vaultRoot, "escape.md", "pwned")).rejects.toBeInstanceOf(
			NotePathError,
		)
		await expect(fsAdapter.deleteFile(vaultRoot, "escape.md")).rejects.toBeInstanceOf(NotePathError)
		await rm(linkPath, { force: true })
		await rm(outside, { recursive: true, force: true })
	})

	it("allows symlinks that stay inside the vault", async () => {
		const fsAdapter = makeFs()
		const linkPath = path.join(vaultRoot, "alias.md")
		await (await import("node:fs/promises")).symlink(path.join(vaultRoot, "top.md"), linkPath)
		await expect(fsAdapter.readFile(vaultRoot, "alias.md")).resolves.toBe("top")
		await rm(linkPath, { force: true })
	})

	it("creates parent directories for new notes inside the vault", async () => {
		const fsAdapter = makeFs()
		await fsAdapter.writeFile(vaultRoot, "fresh/dir/note.md", "# fresh")
		await expect(fsAdapter.readFile(vaultRoot, "fresh/dir/note.md")).resolves.toBe("# fresh")
		await rm(path.join(vaultRoot, "fresh"), { recursive: true, force: true })
	})
})
