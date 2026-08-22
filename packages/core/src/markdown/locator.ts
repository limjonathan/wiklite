import type { SourceSpan } from "../types.js"

export type LineLocator = (offset: number) => SourceSpan

export function createLineLocator(text: string): LineLocator {
	const lineStarts: number[] = [0]
	for (let i = 0; i < text.length; i++) {
		if (text.charAt(i) === "\n") {
			lineStarts.push(i + 1)
		}
	}
	return (offset: number) => {
		const clamped = Math.min(Math.max(offset, 0), text.length)
		let lo = 0
		let hi = lineStarts.length - 1
		while (lo < hi) {
			const mid = (lo + hi + 1) >> 1
			if ((lineStarts[mid] ?? 0) <= clamped) {
				lo = mid
			} else {
				hi = mid - 1
			}
		}
		const lineStart = lineStarts[lo] ?? 0
		return { line: lo + 1, column: clamped - lineStart + 1, offset: clamped }
	}
}
