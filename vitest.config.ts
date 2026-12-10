import { defineConfig } from "vitest/config"

export default defineConfig({
	test: {
		include: ["packages/*/src/**/*.test.ts"],
		environment: "node",
		coverage: {
			provider: "v8",
			reporter: ["text", "lcov"],
			include: ["packages/*/src/**"],
			exclude: ["**/*.test.ts", "**/index.ts"],
			thresholds: {
				"packages/core/src/**": {
					statements: 90,
					branches: 80,
					functions: 85,
					lines: 90,
				},
				"packages/server/src/**": {
					statements: 70,
					branches: 55,
					functions: 75,
					lines: 72,
				},
			},
		},
	},
})
