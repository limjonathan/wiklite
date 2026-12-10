#!/usr/bin/env node
import { realpathSync } from "node:fs"
import * as path from "node:path"
import { fileURLToPath } from "node:url"

import { parseVaultConfig, type VaultConfig } from "@wiklite/core"
import type { FastifyInstance } from "fastify"

import { buildServer } from "./http-server.js"
import type { WritableVaultFs } from "./node-vault-fs.js"
import { NodeVaultFs } from "./node-vault-fs.js"
import { VaultService } from "./vault-service.js"
import { startWatcher, type WatcherHandle } from "./watcher.js"

export interface Runtime {
	config: VaultConfig
	service: VaultService
	app: FastifyInstance
	close(): Promise<void>
}

export async function bootstrap(options: {
	config: VaultConfig
	watch?: boolean
	fs?: WritableVaultFs
}): Promise<Runtime> {
	const fs = options.fs ?? new NodeVaultFs(options.config)
	const service = new VaultService(fs, options.config)
	await service.initialize()

	const app = await buildServer({ service, config: options.config })

	let watcher: WatcherHandle | null = null
	if (options.watch ?? true) {
		watcher = startWatcher({
			vaultPath: options.config.vaultPath,
			ignorePatterns: options.config.ignore,
			onEvent: async (relativePath, kind) => {
				if (kind === "upsert") await service.applyUpsert(relativePath)
				else service.applyRemoval(relativePath)
			},
		})
	}

	return {
		config: options.config,
		service,
		app,
		async close(): Promise<void> {
			if (watcher) await watcher.close()
			await app.close()
		},
	}
}

async function main(argv: readonly string[]): Promise<number> {
	if (argv[0] !== "serve" || !argv[1]) {
		process.stdout.write("usage: wiklite serve <vault-path> [--port 8080]\n")
		return 1
	}
	const vaultPath = path.resolve(argv[1])
	let port = 8080
	for (let index = 2; index < argv.length; index++) {
		if (argv[index] === "--port") {
			const parsed = Number(argv[index + 1])
			if (!Number.isInteger(parsed) || parsed < 1024 || parsed > 65535) {
				process.stderr.write(`invalid --port value: ${String(argv[index + 1])}\n`)
				return 1
			}
			port = parsed
			index++
		}
	}

	let config: VaultConfig
	try {
		config = parseVaultConfig({
			name: path.basename(vaultPath),
			vaultPath,
			port,
		})
	} catch (error) {
		process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
		return 1
	}

	const runtime = await bootstrap({ config, watch: true })
	const address = await runtime.app.listen({
		port: config.port,
		host: "127.0.0.1",
	})
	process.stdout.write(
		`wiklite serving "${config.name}" (${runtime.service.noteCount} notes) at ${address}\n`,
	)

	const shutdown = (): void => {
		void runtime.close().then(() => process.exit(0))
	}
	process.on("SIGINT", shutdown)
	process.on("SIGTERM", shutdown)
	return 0
}

function isDirectInvocation(): boolean {
	const entry = process.argv[1]
	if (entry === undefined) return false
	const modulePath = fileURLToPath(import.meta.url)
	try {
		return realpathSync(entry) === realpathSync(modulePath)
	} catch {
		return path.resolve(entry) === path.resolve(modulePath)
	}
}

const isDirectRun = isDirectInvocation()

if (isDirectRun) {
	main(process.argv.slice(2))
		.then((code) => {
			if (code !== 0) process.exitCode = code
		})
		.catch((error: unknown) => {
			process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`)
			process.exit(1)
		})
}
