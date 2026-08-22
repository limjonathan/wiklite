import { describe, expect, it } from "vitest"
import { DEFAULT_IGNORE_PATTERNS } from "./config.js"
import { scanVault, type VaultFs } from "./vault-fs.js"

function memoryFs(files: Readonly<Record<string, string>>): VaultFs {
	return {
		listAllFiles: async () => Object.keys(files),
		readFile: async (_vaultPath, relativePath) => files[relativePath] ?? "",
		getMtimeMs: async () => 0,
	}
}

describe("scanVault", () => {
	it("parses only non-ignored markdown files", async () => {
		const fs = memoryFs({
			"README.md": "# Home",
			"notes/a.md": "[[Home]]",
			".obsidian/app.json": "{}",
			".git/config": "irrelevant",
			"assets/logo.png": "binary",
		})
		const result = await scanVault(fs, {
			name: "test",
			vaultPath: "/vault",
			port: 8080,
			ignore: [...DEFAULT_IGNORE_PATTERNS],
		})
		expect([...result.notes.keys()].sort()).toEqual(["README.md", "notes/a.md"])
	})

	it("counts ignored markdown files", async () => {
		const fs = memoryFs({
			"keep.md": "x",
			".trash/dropped.md": "y",
			"archive/old.md": "z",
		})
		const result = await scanVault(fs, {
			name: "test",
			vaultPath: "/vault",
			port: 8080,
			ignore: [...DEFAULT_IGNORE_PATTERNS, "archive/**"],
		})
		expect(result.ignoredMarkdownCount).toBe(2)
		expect(result.notes.size).toBe(1)
	})

	it("produces parseable notes with forward links", async () => {
		const fs = memoryFs({ "a.md": "[[B]] see [c](d.md)" })
		const result = await scanVault(fs, {
			name: "test",
			vaultPath: "/v",
			port: 8080,
			ignore: [],
		})
		const parsed = result.notes.get("a.md")
		if (!parsed) throw new Error("missing note")
		expect(parsed.links.map((l) => l.target)).toEqual(["B", "d.md"])
		expect(parsed.record.title).toBe("a")
	})
})
