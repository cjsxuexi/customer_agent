import { platform } from "os"

export function isWindows(): boolean {
	return platform() === "win32"
}

export function isCMD(): boolean {
	if (!isWindows()) return false

	// Check if running in CMD (not PowerShell)
	const shell = process.env.ComSpec || ""
	const termProgram = process.env.TERM_PROGRAM || ""

	// If PSModulePath is set and contains WindowsPowerShell, we're likely in PowerShell
	const psModulePath = process.env.PSModulePath || ""
	const isPowerShell = psModulePath.includes("WindowsPowerShell") || termProgram === "vscode"

	return !isPowerShell && (shell.toLowerCase().includes("cmd") || shell.toLowerCase().includes("command"))
}

export function getWindowsVersion(): string {
	if (!isWindows()) return ""

	const release = process.env.OS || ""
	return release
}

export function supportsUnicode(): boolean {
	if (!isWindows()) return true

	// Windows 10 version 1903 and later support Unicode better
	// Check for Windows Terminal or modern console
	const wtSession = process.env.WT_SESSION
	const termProgram = process.env.TERM_PROGRAM

	return !!wtSession || !!termProgram
}

export function supportsTrueColor(): boolean {
	if (!isWindows()) return true

	// Check for Windows Terminal or modern terminal
	const colorterm = process.env.COLORTERM
	const termProgram = process.env.TERM_PROGRAM
	const wtSession = process.env.WT_SESSION

	return colorterm === "truecolor" || !!termProgram || !!wtSession
}
