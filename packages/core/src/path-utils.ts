import { NotePathError } from "./errors.js"

const BACKSLASH_PATTERN = /\\/g
const MULTI_SLASH_PATTERN = /\/{2,}/g
const LEADING_DOT_SLASH_PATTERN = /^\.?\//

export function normalizeNotePath(input: string): string {
	if (!input || input.trim() === "") {
		throw new NotePathError("note path must be a non-empty string")
	}
	const unified = input.replaceAll(BACKSLASH_PATTERN, "/").replace(MULTI_SLASH_PATTERN, "/")
	const withoutLeading = unified.replace(LEADING_DOT_SLASH_PATTERN, "")
	let trimmedEnd = withoutLeading
	while (trimmedEnd.endsWith("/")) {
		trimmedEnd = trimmedEnd.slice(0, -1)
	}
	if (trimmedEnd === "" || trimmedEnd === ".") {
		throw new NotePathError(`note path must name a file, got ${JSON.stringify(input)}`)
	}
	const segments = trimmedEnd.split("/")
	for (const segment of segments) {
		if (segment === "..") {
			throw new NotePathError(`note path must stay inside the vault, got ${JSON.stringify(input)}`)
		}
	}
	return segments.filter((segment) => segment !== "." && segment !== "").join("/")
}

export function splitNoteName(notePath: string): {
	readonly dir: string
	readonly stem: string
	readonly ext: string
} {
	const normalized = normalizeNotePath(notePath)
	const slashIndex = normalized.lastIndexOf("/")
	const dir = slashIndex >= 0 ? normalized.slice(0, slashIndex) : ""
	const filename = slashIndex >= 0 ? normalized.slice(slashIndex + 1) : normalized
	const dotIndex = filename.lastIndexOf(".")
	const hasExtension = dotIndex > 0
	return {
		dir,
		stem: hasExtension ? filename.slice(0, dotIndex) : filename,
		ext: hasExtension ? filename.slice(dotIndex) : "",
	}
}

export function joinNotePath(dir: string, name: string): string {
	const prefix = dir === "" ? "" : `${dir}/`
	return normalizeNotePath(`${prefix}${name}`)
}
