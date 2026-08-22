const HEADING_PATTERN = /^ {0,3}#{1,6}\s+(.+?)\s*#*\s*$/

export function extractHeadings(maskedBody: string): readonly string[] {
	const headings: string[] = []
	for (const line of maskedBody.split("\n")) {
		const match = HEADING_PATTERN.exec(line)
		if (match?.[1]) {
			headings.push(match[1])
		}
	}
	return headings
}
