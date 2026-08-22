import * as path from "node:path"

import { createIgnoreMatcher } from "@wiklite/core"
import chokidar from "chokidar"

export interface WatcherHandle {
	readonly ready: Promise<void>
	close(): Promise<void>
}

type ChangeKind = "upsert" | "remove"

const FLUSH_INTERVAL_MS = 150

export function startWatcher(options: {
	vaultPath: string
	ignorePatterns: readonly string[]
	onEvent: (relativePath: string, kind: ChangeKind) => Promise<void> | void
}): WatcherHandle {
	const shouldIgnore = createIgnoreMatcher(options.ignorePatterns)
	const pending = new Map<string, ChangeKind>()
	let timer: NodeJS.Timeout | null = null
	let closed = false

	const flush = async (): Promise<void> => {
		timer = null
		if (closed) return
		const batch = [...pending.entries()]
		pending.clear()
		for (const [absolutePath, kind] of batch) {
			const relativePath = toPosixRelative(options.vaultPath, absolutePath)
			if (relativePath === "") continue
			await options.onEvent(relativePath, kind)
		}
	}

	const schedule = (): void => {
		if (timer !== null || closed) return
		timer = setTimeout(() => {
			void flush()
		}, FLUSH_INTERVAL_MS)
	}

	const watcher = chokidar.watch(options.vaultPath, {
		ignored: (testPath: string) => {
			const relative = toPosixRelative(options.vaultPath, testPath)
			return relative !== "" && shouldIgnore(relative)
		},
		ignoreInitial: true,
		awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 25 },
	})

	const ready = new Promise<void>((resolveReady) => {
		watcher.once("ready", () => resolveReady())
	})

	watcher.on("add", (filePath) => {
		pending.set(filePath, "upsert")
		schedule()
	})
	watcher.on("change", (filePath) => {
		pending.set(filePath, "upsert")
		schedule()
	})
	watcher.on("unlink", (filePath) => {
		pending.set(filePath, "remove")
		schedule()
	})

	return {
		ready,
		async close(): Promise<void> {
			closed = true
			if (timer !== null) clearTimeout(timer)
			await watcher.close()
		},
	}
}

function toPosixRelative(rootPath: string, absolutePath: string): string {
	const relative = path.relative(path.resolve(rootPath), absolutePath)
	if (relative === "" || relative.startsWith("..")) return ""
	return relative.split(path.sep).join("/")
}
