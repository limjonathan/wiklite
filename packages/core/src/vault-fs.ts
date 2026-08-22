import type { VaultConfig } from "./config.js"
import { createIgnoreMatcher } from "./ignore-matcher.js"
import { type ParsedNote, parseNote } from "./note-parser.js"
import type { NoteId } from "./types.js"

export interface VaultFs {
	listAllFiles(vaultPath: string): Promise<readonly string[]>
	readFile(vaultPath: string, relativePath: string): Promise<string>
	getMtimeMs(vaultPath: string, relativePath: string): Promise<number>
}

export interface ScanResult {
	readonly notes: ReadonlyMap<NoteId, ParsedNote>
	readonly ignoredMarkdownCount: number
}

export async function scanVault(fs: VaultFs, config: VaultConfig): Promise<ScanResult> {
	const allFiles = await fs.listAllFiles(config.vaultPath)
	const shouldIgnore = createIgnoreMatcher(config.ignore)

	const markdownFiles: string[] = []
	let ignoredMarkdownCount = 0
	for (const relativePath of allFiles) {
		if (!relativePath.toLowerCase().endsWith(".md")) {
			continue
		}
		if (shouldIgnore(relativePath)) {
			ignoredMarkdownCount++
			continue
		}
		markdownFiles.push(relativePath)
	}

	const entries = await Promise.all(
		markdownFiles.map(async (relativePath): Promise<readonly [NoteId, ParsedNote]> => {
			const [content, mtimeMs] = await Promise.all([
				fs.readFile(config.vaultPath, relativePath),
				fs.getMtimeMs(config.vaultPath, relativePath),
			])
			return [relativePath, parseNote(relativePath, content, mtimeMs)]
		}),
	)

	return {
		notes: new Map(entries),
		ignoredMarkdownCount,
	}
}
