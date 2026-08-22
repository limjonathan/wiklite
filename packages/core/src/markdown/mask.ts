const FENCE_OPEN_PATTERN = /^ {0,3}(`{3,}|~{3,})/

function blankLine(line: string): string {
	return " ".repeat(line.length)
}

const INLINE_CODE_PATTERN = /(`+)[^`]*?\1/g

export function maskInlineCode(line: string): string {
	return line.replace(INLINE_CODE_PATTERN, (match) => match.replace(/[^`]/g, " "))
}

interface FenceState {
	readonly charClass: string
	readonly minLen: number
}

function isClosingFence(line: string, fence: FenceState): boolean {
	const pattern = new RegExp(`^ {0,3}[${fence.charClass}]{${fence.minLen},}\\s*$`)
	return pattern.test(line)
}

export function maskCodeBlocks(md: string): string {
	const lines = md.split("\n")
	let fence: FenceState | null = null
	const maskedLines = lines.map((line) => {
		if (fence !== null) {
			if (isClosingFence(line, fence)) {
				fence = null
			}
			return blankLine(line)
		}
		const openMatch = line.match(FENCE_OPEN_PATTERN)
		if (openMatch?.[1]) {
			fence = { charClass: openMatch[1].charAt(0), minLen: openMatch[1].length }
			return blankLine(line)
		}
		return maskInlineCode(line)
	})
	return maskedLines.join("\n")
}
