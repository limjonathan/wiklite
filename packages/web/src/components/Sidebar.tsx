import type { ReactElement } from "react"

import type { TreeNodeDTO } from "../api/types.js"
import { navigateToNote, useHashRoute } from "../hooks/use-hash-route.js"
import { useVault } from "../state/vault.js"

function matchesFilter(node: TreeNodeDTO, filter: string): boolean {
	if (filter === "") return true
	const needle = filter.toLowerCase()
	if (node.name.toLowerCase().includes(needle)) return true
	if (node.noteId?.toLowerCase().includes(needle)) return true
	return (node.children ?? []).some((child) => matchesFilter(child, filter))
}

function pruneTree(nodes: TreeNodeDTO[], filter: string): TreeNodeDTO[] {
	return nodes
		.map((node) => {
			if (!node.children) return node
			const children = pruneTree(node.children, filter)
			const selfMatches = node.name.toLowerCase().includes(filter.toLowerCase())
			if (children.length === 0 && !selfMatches) return null
			return { ...node, children }
		})
		.filter((node): node is TreeNodeDTO => node !== null)
}

function TreeBranch({ nodes }: { nodes: TreeNodeDTO[] }): ReactElement {
	return (
		<>
			{nodes.map((node) =>
				node.children ? (
					<div key={`dir:${node.name}`} className="tree-dir">
						<span className="tree-dir-name">{node.name}/</span>
						<div className="tree-children">
							<TreeBranch nodes={node.children} />
						</div>
					</div>
				) : (
					<button
						key={node.noteId ?? node.name}
						type="button"
						className="tree-note"
						onClick={() => {
							if (node.noteId) navigateToNote(node.noteId)
						}}
					>
						{node.name.replace(/\.md$/u, "")}
					</button>
				),
			)}
		</>
	)
}

export function Sidebar({
	onFilter,
	filter,
}: {
	onFilter: (query: string) => void
	filter: string
}): ReactElement {
	const vault = useVault()
	const route = useHashRoute()
	const visible = filter.trim() === "" ? vault.tree : pruneTree(vault.tree, filter.trim())

	return (
		<aside className="sidebar">
			<input
				className="sidebar-filter"
				type="search"
				placeholder="filter notes…"
				value={filter}
				onChange={(event) => onFilter(event.target.value)}
			/>
			<nav className="tree">
				<TreeBranch nodes={visible} />
			</nav>
			<div className="sidebar-footer">
				<span className={`status-dot status-${vault.status}`} title={vault.status} />
				<span>{vault.stats.noteCount} notes</span>
				<a className={route?.view === "graph" ? "active" : ""} href="#/graph">
					graph
				</a>
			</div>
		</aside>
	)
}
