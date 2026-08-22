import picomatch from "picomatch"

function toPosix(path: string): string {
	return path.replaceAll("\\", "/")
}

export function createIgnoreMatcher(
	patterns: readonly string[],
): (relativePath: string) => boolean {
	const cleaned = patterns.map((pattern) => pattern.trim()).filter((pattern) => pattern !== "")
	if (cleaned.length === 0) {
		return () => false
	}
	const fileMatch = picomatch(cleaned, { dot: true })
	const dirPatterns = cleaned
		.filter((pattern) => pattern.endsWith("/**"))
		.map((pattern) => pattern.slice(0, -3))
	const dirMatch = dirPatterns.length > 0 ? picomatch(dirPatterns, { dot: true }) : null

	return (relativePath: string) => {
		const posix = toPosix(relativePath)
		if (fileMatch(posix)) {
			return true
		}
		if (dirMatch === null) {
			return false
		}
		const segments = posix.split("/")
		for (let depth = 1; depth < segments.length; depth++) {
			const ancestor = segments.slice(0, depth).join("/")
			if (dirMatch(ancestor)) {
				return true
			}
		}
		return false
	}
}
