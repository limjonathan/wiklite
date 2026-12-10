import { type ReactElement, useEffect, useMemo, useRef } from "react"

import { renderMarkdown } from "../lib/markdown.js"
import { linkifyTextNodes } from "../lib/preview-linkify.js"

export interface PreviewPaneProps {
	source: string
	onOpenLink: (target: string) => void
}

export function PreviewPane({ source, onOpenLink }: PreviewPaneProps): ReactElement {
	const hostRef = useRef<HTMLDivElement>(null)
	const html = useMemo(() => renderMarkdown(source), [source])

	useEffect(() => {
		const host = hostRef.current
		if (!host) return
		host.innerHTML = html
		linkifyTextNodes(host)
	}, [html])

	const onClick = (event: React.MouseEvent<HTMLDivElement>): void => {
		const element = event.target as HTMLElement | null
		if (!element || !element.classList.contains("preview-wikilink")) return
		const target = element.dataset.target
		if (!target) return
		event.preventDefault()
		onOpenLink(target)
	}

	return <div className="preview-host" ref={hostRef} onClick={onClick} />
}
