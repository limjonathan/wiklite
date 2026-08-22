import {
	autocompletion,
	type CompletionContext,
	type CompletionResult,
} from "@codemirror/autocomplete"
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands"
import { markdown, markdownLanguage } from "@codemirror/lang-markdown"
import { defaultHighlightStyle, syntaxHighlighting } from "@codemirror/language"
import { type Extension, StateEffect, StateField } from "@codemirror/state"
import { Decoration, type DecorationSet, EditorView, keymap } from "@codemirror/view"

import { findWikilinks, type KnownIndex, makeKnownIndex } from "./wikilink-ranges.js"

export interface WikiliteEditorConfig {
	known: KnownIndex
	onOpenLink: (target: string) => void
	onRequestSave: () => void
	onDirty: () => void
}

export const setKnownIndex = StateEffect.define<KnownIndex>()

const initialKnown = makeKnownIndex([])

const knownIndexField = StateField.define<KnownIndex>({
	create: () => initialKnown,
	update(value, transaction) {
		for (const effect of transaction.effects) {
			if (effect.is(setKnownIndex)) return effect.value
		}
		return value
	},
})

function buildDecorations(state: {
	doc: { toString(): string }
	field(field: typeof knownIndexField): KnownIndex
}): DecorationSet {
	const known = state.field(knownIndexField)
	const ranges = findWikilinks(state.doc.toString(), known).map((range) =>
		Decoration.mark({
			class: range.resolved ? "cm-wikilink" : "cm-wikilink cm-wikilink-unresolved",
			attributes: { "data-target": range.target },
		}).range(range.from, range.to),
	)
	return Decoration.set(ranges, true)
}

const decorationsField = StateField.define<DecorationSet>({
	create: (state) => buildDecorations(state),
	update(value, transaction) {
		if (transaction.docChanged) return buildDecorations(transaction.state)
		for (const effect of transaction.effects) {
			if (effect.is(setKnownIndex)) return buildDecorations(transaction.state)
		}
		return value
	},
	provide: (field) => EditorView.decorations.from(field),
})

function wikilinkCompletionSource(context: CompletionContext): CompletionResult | null {
	const before = context.matchBefore(/\[\[([^\]\n]*)$/)
	if (!before) return null
	const view = context.view
	if (!view) return null
	const known = view.state.field(knownIndexField)
	const typed = before.text.slice(2)
	const options = known
		.ids()
		.filter((id) => id.toLowerCase().includes(typed.toLowerCase()))
		.slice(0, 12)
		.map((id) => ({
			label: id,
			detail: "note",
			type: "file",
			apply: (view: EditorView, _completion: unknown, from: number, to: number) => {
				const closing = view.state.doc.sliceString(to, to + 2) === "]]" ? "" : "]]"
				view.dispatch({
					changes: { from, to, insert: `${id}${closing}` },
					selection: { anchor: from + id.length },
				})
			},
		}))
	if (options.length === 0) return null
	return { from: before.from + 2, options, validFor: /^[^\]\n]*$/ }
}

export function assembleEditor(config: WikiliteEditorConfig): Extension[] {
	return [
		knownIndexField,
		decorationsField,
		markdown({ base: markdownLanguage }),
		syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
		EditorView.lineWrapping,
		autocompletion({ override: [wikilinkCompletionSource] }),
		keymap.of([
			{
				key: "Mod-s",
				preventDefault: true,
				run: () => {
					config.onRequestSave()
					return true
				},
			},
		]),
		keymap.of(defaultKeymap),
		history(),
		keymap.of(historyKeymap),
		EditorView.updateListener.of((update) => {
			if (update.docChanged) config.onDirty()
		}),
		EditorView.domEventHandlers({
			mousedown(event, view) {
				const target = event.target as HTMLElement | null
				if (!target || !target.classList.contains("cm-wikilink")) return false
				const linkTarget = target.getAttribute("data-target")
				if (!linkTarget) return false
				event.preventDefault()
				config.onOpenLink(linkTarget)
				return true
			},
		}),
	]
}

export { decorationsField, initialKnown, knownIndexField }
