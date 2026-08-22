declare module "gray-matter" {
	interface GrayMatterFile {
		readonly data: Record<string, unknown> | null
		readonly content: string
		readonly excerpt?: string
		readonly matter?: string
	}

	function grayMatter(input: string | Buffer, options?: unknown): GrayMatterFile

	export = grayMatter
}
