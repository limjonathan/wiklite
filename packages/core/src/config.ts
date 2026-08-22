import { z } from "zod"
import { ConfigValidationError } from "./errors.js"

export const DEFAULT_PORT = 8080

export const DEFAULT_IGNORE_PATTERNS = [
	".git/**",
	".obsidian/**",
	".trash/**",
	".wiklite/**",
	"node_modules/**",
] as const

const vaultConfigSchema = z.object({
	name: z.string().min(1).max(100),
	vaultPath: z.string().min(1),
	port: z.number().int().min(1024).max(65535).default(DEFAULT_PORT),
	ignore: z
		.array(z.string().min(1))
		.max(100)
		.default(() => [...DEFAULT_IGNORE_PATTERNS]),
})

export type VaultConfigInput = z.input<typeof vaultConfigSchema>
export type VaultConfig = z.output<typeof vaultConfigSchema>

export function parseVaultConfig(input: unknown): VaultConfig {
	const result = vaultConfigSchema.safeParse(input)
	if (!result.success) {
		const detail = result.error.issues
			.map(
				(issue) =>
					`${issue.path.length > 0 ? issue.path.map(String).join(".") : "(root)"}: ${issue.message}`,
			)
			.join("; ")
		throw new ConfigValidationError(`Invalid vault configuration: ${detail}`)
	}
	return result.data
}
