import { describe, expect, it } from "vitest"
import { DEFAULT_IGNORE_PATTERNS, DEFAULT_PORT, parseVaultConfig } from "./config.js"
import { ConfigValidationError } from "./errors.js"

describe("parseVaultConfig", () => {
	it("applies defaults for optional fields", () => {
		const config = parseVaultConfig({ name: "My Vault", vaultPath: "/tmp/vault" })
		expect(config.port).toBe(DEFAULT_PORT)
		expect(config.ignore).toEqual([...DEFAULT_IGNORE_PATTERNS])
		expect(config.name).toBe("My Vault")
	})

	it("accepts explicit overrides", () => {
		const config = parseVaultConfig({
			name: "v",
			vaultPath: "/v",
			port: 9000,
			ignore: ["secret/**"],
		})
		expect(config.port).toBe(9000)
		expect(config.ignore).toEqual(["secret/**"])
	})

	it("produces a fresh ignore array per parse call", () => {
		const first = parseVaultConfig({ name: "v", vaultPath: "/v" })
		const second = parseVaultConfig({ name: "v", vaultPath: "/v" })
		expect(first.ignore).not.toBe(second.ignore)
		const mutated = [...first.ignore]
		mutated.push("extra/**")
		expect(second.ignore).toEqual([...DEFAULT_IGNORE_PATTERNS])
	})

	it("strips unknown keys", () => {
		const config = parseVaultConfig({ name: "v", vaultPath: "/v", evil: true })
		expect(config).not.toHaveProperty("evil")
	})

	it.each([
		{ port: 80 },
		{ port: 70000 },
		{ port: 8080.5 },
		{ port: "8080" },
		{ name: "" },
		{ name: "x".repeat(101) },
		{ vaultPath: "" },
		{ ignore: ["ok/**", ""] },
		{ ignore: "not-an-array" },
	])("rejects invalid input %j", (patch) => {
		expect(() => parseVaultConfig({ name: "v", vaultPath: "/v", ...patch })).toThrow(
			ConfigValidationError,
		)
	})

	it("reports every failing field in one error", () => {
		try {
			parseVaultConfig({})
			expect.unreachable()
		} catch (error) {
			expect(error).toBeInstanceOf(ConfigValidationError)
			const message = (error as Error).message
			expect(message).toContain("name")
			expect(message).toContain("vaultPath")
		}
	})
})
