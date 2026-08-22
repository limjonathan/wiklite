import Graph from "graphology"
import forceAtlas2 from "graphology-layout-forceatlas2"
import { type ReactElement, useEffect, useRef } from "react"
import Sigma from "sigma"

import { api } from "../api/client.js"
import type { GraphNodeDTO } from "../api/types.js"
import { navigateToNote } from "../hooks/use-hash-route.js"

function folderHue(folder: string): number {
	let hash = 0
	for (let index = 0; index < folder.length; index++) {
		hash = (hash * 31 + folder.charCodeAt(index)) | 0
	}
	return Math.abs(hash) % 360
}

function nodeColor(node: GraphNodeDTO): string {
	const hue = folderHue(node.folder)
	return `hsl(${hue} 60% 62%)`
}

export function GraphPage(): ReactElement {
	const containerRef = useRef<HTMLDivElement>(null)

	useEffect(() => {
		let disposed = false
		let instance: Sigma | null = null

		api
			.graph()
			.then(({ nodes, edges }) => {
				if (disposed || !containerRef.current) return
				const graph = new Graph()
				for (const node of nodes) {
					graph.addNode(node.id, {
						label: node.title,
						size: 5,
						x: Math.random(),
						y: Math.random(),
						color: nodeColor(node),
					})
				}
				for (const edge of edges) {
					if (graph.hasNode(edge.sourceId) && graph.hasNode(edge.targetId)) {
						graph.addEdge(edge.sourceId, edge.targetId, { size: 1, color: "#556" })
					}
				}
				if (graph.order === 0) return

				forceAtlas2.assign(graph, {
					iterations: 200,
					settings: { gravity: 1, scalingRatio: 12, barnesHutOptimize: graph.order > 500 },
				})

				instance = new Sigma(graph, containerRef.current, {
					renderEdgeLabels: false,
					defaultEdgeColor: "#445",
					labelSize: 12,
					minCameraRatio: 0.05,
					maxCameraRatio: 10,
				})
				instance.on("clickNode", ({ node }) => navigateToNote(node))
			})
			.catch(() => undefined)

		return () => {
			disposed = true
			instance?.kill()
		}
	}, [])

	return (
		<main className="graph-page">
			<div className="graph-canvas" ref={containerRef} />
			<p className="graph-hint">click a node to open its note</p>
		</main>
	)
}
