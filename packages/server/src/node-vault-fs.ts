import * as nodeFs from "node:fs/promises"
import * as path from "node:path"
import type { VaultConfig, VaultFs } from "@wiklite/core"
import { createIgnoreMatcher, NotePathError } from "@wiklite/core"

export interface WritableVaultFs extends VaultFs {
	writeFile(vaultPath: string, relativePath: string, content: string): Promise<number>
	deleteFile(vaultPath: string, relativePath: string): Promise<void>
}

function toPosix(value: string): string {
	return value.split(path.sep).join("/")
}

export class NodeVaultFs implements WritableVaultFs {
	private readonly shouldIgnoreDir: (dirName: string) => boolean

	constructor(private readonly config: VaultConfig) {
		const matcher = createIgnoreMatcher(this.config.ignore)
		this.shouldIgnoreDir = (relativeDir: string) => matcher(relativeDir)
	}

	private resolveInside(relativePath: string): string {
		let normalized: string
		try {
			normalized = normalizeRelative(relativePath)
		} catch (error) {
			throw error instanceof Error ? error : new NotePathError("invalid vault path")
		}
		const root = path.resolve(this.config.vaultPath)
		const absolute = path.resolve(root, normalized)
		if (absolute !== root && !absolute.startsWith(`${root}${path.sep}`)) {
			throw new NotePathError(`path escapes the vault: ${relativePath}`)
		}
		return absolute
	}

	private async resolveForIo(relativePath: string): Promise<string> {
		const absolute = this.resolveInside(relativePath)
		const root = path.resolve(this.config.vaultPath)
		const realRoot = await nodeFs.realpath(root)
		const realTarget = await realpathOfDeepestExisting(absolute)
		if (realTarget !== realRoot && !realTarget.startsWith(`${realRoot}${path.sep}`)) {
			throw new NotePathError(`path escapes the vault: ${relativePath}`)
		}
		return absolute
	}

	async listAllFiles(vaultPath: string): Promise<readonly string[]> {
		const root = path.resolve(vaultPath)
		const collected: string[] = []
		const walk = async (absoluteDir: string, relativeDir: string): Promise<void> => {
			const entries = await nodeFs.readdir(absoluteDir, { withFileTypes: true })
			for (const entry of entries) {
				const childRelative = relativeDir === "" ? entry.name : `${relativeDir}/${entry.name}`
				if (entry.isDirectory()) {
					if (this.shouldIgnoreDir(childRelative)) continue
					await walk(path.join(absoluteDir, entry.name), childRelative)
					continue
				}
				if (entry.isFile()) collected.push(toPosix(childRelative))
			}
		}
		await walk(root, "")
		return collected.sort()
	}

	async readFile(_vaultPath: string, relativePath: string): Promise<string> {
		const absolute = await this.resolveForIo(relativePath)
		return nodeFs.readFile(absolute, "utf8")
	}

	async getMtimeMs(_vaultPath: string, relativePath: string): Promise<number> {
		const absolute = await this.resolveForIo(relativePath)
		const stats = await nodeFs.stat(absolute)
		return stats.mtimeMs
	}

	async writeFile(_vaultPath: string, relativePath: string, content: string): Promise<number> {
		const absolute = await this.resolveForIo(relativePath)
		await nodeFs.mkdir(path.dirname(absolute), { recursive: true })
		await nodeFs.writeFile(absolute, content, "utf8")
		const stats = await nodeFs.stat(absolute)
		return stats.mtimeMs
	}

	async deleteFile(_vaultPath: string, relativePath: string): Promise<void> {
		const absolute = await this.resolveForIo(relativePath)
		await nodeFs.rm(absolute, { force: false })
	}
}

async function realpathOfDeepestExisting(target: string): Promise<string> {
	const missing: string[] = []
	let current = target
	for (;;) {
		try {
			const resolved = await nodeFs.realpath(current)
			return missing.length > 0 ? path.join(resolved, ...missing.reverse()) : resolved
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
			const parent = path.dirname(current)
			if (parent === current) throw error
			missing.push(path.basename(current))
			current = parent
		}
	}
}

function normalizeRelative(relativePath: string): string {
	const posix = relativePath.split("\\").join("/")
	const withoutLeading = posix.replace(/^\.?\//, "").replace(/\/+$/, "")
	if (withoutLeading === "" || withoutLeading === ".") {
		throw new NotePathError("path must name a file")
	}
	for (const segment of withoutLeading.split("/")) {
		if (segment === "..") throw new NotePathError("path traversal is not allowed")
	}
	return withoutLeading
}
