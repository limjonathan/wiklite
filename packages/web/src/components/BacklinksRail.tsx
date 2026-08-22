import type { ReactElement } from "react"

import { navigateToNote } from "../hooks/use-hash-route.js"
import { useVault } from "../state/vault.js"

export function BacklinksRail(): ReactElement | null {
	const vault = useVault()
	const payload = vault.current
	if (!payload) return null

	const outgoing = payload.links.filter((link) => link.kind !== "embed")

	return (
		<aside className="rail">
			<section className="rail-section">
				<h3>backlinks ({payload.backlinks.length})</h3>
				{payload.backlinks.length === 0 && <p className="rail-empty">nothing links here yet</p>}
				{payload.backlinks.map((entry) => (
					<button
						key={entry.linkId}
						type="button"
						className="rail-item"
						onClick={() => navigateToNote(entry.sourceId)}
						title={entry.sourceId}
					>
						<span className="rail-source">{entry.sourceId.replace(/\.md$/u, "")}</span>
						<span className="rail-snippet">{entry.snippet}</span>
					</button>
				))}
			</section>
			<section className="rail-section">
				<h3>outgoing ({outgoing.length})</h3>
				{outgoing.length === 0 && <p className="rail-empty">no outgoing links</p>}
				{outgoing.map((link) => (
					<button
						key={link.id}
						type="button"
						className="rail-item"
						data-unresolved={!vault.known.has(link.target)}
						onClick={() => {
							const resolvedId = vault.known.resolve(link.target)
							if (resolvedId) navigateToNote(resolvedId)
							else void vault.createAndOpen(`${link.target}.md`)
						}}
					>
						{link.alias ?? link.target}
					</button>
				))}
			</section>
		</aside>
	)
}
