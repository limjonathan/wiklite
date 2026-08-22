import type { ReactElement } from "react"

import { GRAPH_ROUTE } from "../state/router.js"
import { useVault } from "../state/vault.js"

export interface TopbarProps {
	onOpenPalette: () => void
	onToggleTheme: () => void
}

export function Topbar({ onOpenPalette, onToggleTheme }: TopbarProps): ReactElement {
	const vault = useVault()
	const saveLabel =
		vault.saveStatus === "saving"
			? "saving…"
			: vault.saveStatus === "saved"
				? "saved"
				: vault.saveStatus === "error"
					? "save failed"
					: vault.dirty
						? "unsaved"
						: ""

	return (
		<header className="topbar">
			<span className="brand">wiklite</span>
			<button type="button" className="topbar-btn" onClick={onOpenPalette}>
				jump / search <kbd>Ctrl</kbd>+<kbd>K</kbd>
			</button>
			<span className="save-state" data-state={vault.saveStatus}>
				{saveLabel}
			</span>
			<span className="spacer" />
			<span className="stat">{vault.stats.unresolvedLinks} unresolved</span>
			<a className="topbar-link" href={GRAPH_ROUTE}>
				graph view
			</a>
			<button type="button" className="topbar-btn" onClick={onToggleTheme}>
				theme
			</button>
		</header>
	)
}
