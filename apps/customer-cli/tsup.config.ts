import { defineConfig } from "tsup"

export default defineConfig({
	entry: ["src/index.ts"],
	format: ["esm"],
	dts: true,
	clean: true,
	sourcemap: true,
	target: "node20",
	platform: "node",
	// 不设置 banner，避免 shebang 重复问题
	noExternal: ["@roo-code/core", "@roo-code/types"],
	external: ["@anthropic-ai/sdk", "react-devtools-core"],
	esbuildOptions(options) {
		options.jsx = "automatic"
		options.jsxImportSource = "react"
	},
})
