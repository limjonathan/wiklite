import { chmod, cp, mkdir, rm, stat } from "node:fs/promises"
import * as path from "node:path"

import { build } from "esbuild"

const root = path.resolve(import.meta.dirname, "..")
const outDir = path.join(root, "dist")
const webDist = path.join(root, "packages", "web", "dist")

const EXTERNAL = [
	"fastify",
	"@fastify/static",
	"@fastify/websocket",
	"chokidar",
	"zod",
	"gray-matter",
	"minisearch",
	"picomatch",
]

async function exists(target) {
	try {
		await stat(target)
		return true
	} catch {
		return false
	}
}

if (!(await exists(path.join(webDist, "index.html")))) {
	throw new Error("packages/web/dist missing — run `pnpm -r build` first")
}

await rm(outDir, { recursive: true, force: true })
await mkdir(outDir, { recursive: true })

const result = await build({
	entryPoints: [path.join(root, "packages", "server", "src", "cli.ts")],
	outfile: path.join(outDir, "cli.js"),
	bundle: true,
	platform: "node",
	format: "esm",
	target: "node22",
	external: EXTERNAL,
	sourcemap: true,
	metafile: true,
	logLevel: "warning",
})

await cp(webDist, path.join(outDir, "web"), { recursive: true })
await chmod(path.join(outDir, "cli.js"), 0o755)

const bytes = Object.values(result.metafile.outputs).reduce((sum, entry) => sum + entry.bytes, 0)
process.stdout.write(`bundled dist/cli.js (${(bytes / 1024).toFixed(1)} kB) + dist/web\n`)
