import { splitWikilinkText } from "./wikilink-text.js"

const SKIP_SELECTOR = "code, pre, a, script, style"

export function linkifyTextNodes(root: ParentNode): number {
	const ownerDocument = root.ownerDocument ?? document
	const walker = ownerDocument.createTreeWalker(root as Node, 4, {
		acceptNode(node) {
			const parent = (node as Text).parentElement
			if (!parent) return 2
			if (parent.closest(SKIP_SELECTOR)) return 2
			return 1
		},
	})

	const textNodes: Text[] = []
	while (walker.nextNode()) {
		textNodes.push(walker.currentNode as Text)
	}

	let created = 0
	for (const node of textNodes) {
		const segments = splitWikilinkText(node.nodeValue ?? "")
		if (!segments.some((segment) => segment.kind === "link")) continue

		const fragment = ownerDocument.createDocumentFragment()
		for (const segment of segments) {
			if (segment.kind === "text") {
				fragment.append(ownerDocument.createTextNode(segment.value))
				continue
			}
			const anchor = ownerDocument.createElement("a")
			anchor.className = "preview-wikilink"
			anchor.setAttribute("href", "#")
			anchor.setAttribute("data-target", segment.target)
			anchor.textContent = segment.label
			fragment.append(anchor)
			created++
		}
		node.replaceWith(fragment)
	}
	return created
}
