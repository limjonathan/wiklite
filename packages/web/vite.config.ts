import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const serverOrigin = process.env.WIKLITE_ORIGIN ?? "http://127.0.0.1:8123"

export default defineConfig({
	plugins: [react()],
	server: {
		port: 5199,
		proxy: {
			"/api": { target: serverOrigin, changeOrigin: false },
			"/ws": { target: serverOrigin.replace(/^http/, "ws"), ws: true },
		},
	},
	build: {
		outDir: "dist",
		sourcemap: false,
		target: "es2022",
		chunkSizeWarningLimit: 1500,
	},
})
