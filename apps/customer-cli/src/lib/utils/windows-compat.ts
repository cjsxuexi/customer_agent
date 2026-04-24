import { isWindows, isCMD, supportsUnicode, supportsTrueColor } from "./platform.js"

export interface WindowsCompatOptions {
	useSimpleBorders?: boolean
	useBasicColors?: boolean
	disableUnicode?: boolean
}

export function getWindowsCompatOptions(): WindowsCompatOptions {
	if (!isWindows()) {
		return {
			useSimpleBorders: false,
			useBasicColors: false,
			disableUnicode: false,
		}
	}

	const isCmdShell = isCMD()
	const hasUnicode = supportsUnicode()
	const hasTrueColor = supportsTrueColor()

	return {
		useSimpleBorders: isCmdShell || !hasUnicode,
		useBasicColors: isCmdShell && !hasTrueColor,
		disableUnicode: isCmdShell && !hasUnicode,
	}
}

export function getBorderStyle(
	options: WindowsCompatOptions,
): "single" | "double" | "round" | "bold" | "singleDouble" | "doubleSingle" | "classic" {
	if (options.useSimpleBorders) {
		return "classic"
	}
	return "single"
}

export function sanitizeForWindows(text: string, options: WindowsCompatOptions): string {
	if (!options.disableUnicode) {
		return text
	}

	// Replace common Unicode characters with ASCII equivalents
	return text
		.replace(/[\"]/g, '"')
		.replace(/[\"]/g, '"')
		.replace(/[']/g, "'")
		.replace(/[']/g, "'")
		.replace(/[—]/g, "--")
		.replace(/[–]/g, "-")
		.replace(/[…]/g, "...")
		.replace(/[•]/g, "*")
		.replace(/[→]/g, "->")
		.replace(/[←]/g, "<-")
		.replace(/[↑]/g, "^")
		.replace(/[↓]/g, "v")
}

export function getColorForWindows(color: string, options: WindowsCompatOptions): string {
	if (!options.useBasicColors) {
		return color
	}

	// Map to basic Windows CMD colors
	const colorMap: Record<string, string> = {
		black: "black",
		red: "red",
		green: "green",
		yellow: "yellow",
		blue: "blue",
		magenta: "magenta",
		cyan: "cyan",
		white: "white",
		gray: "gray",
		grey: "gray",
		brightRed: "red",
		brightGreen: "green",
		brightYellow: "yellow",
		brightBlue: "blue",
		brightMagenta: "magenta",
		brightCyan: "cyan",
		brightWhite: "white",
	}

	return colorMap[color] || color
}
