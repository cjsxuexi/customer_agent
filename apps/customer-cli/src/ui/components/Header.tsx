import React from "react"
import { Box, Text } from "ink"

interface HeaderProps {
	sessionName?: string
	provider?: string
	model?: string
	mode?: string
}

export function Header({ sessionName, provider, model, mode }: HeaderProps) {
	return (
		<Box
			flexDirection="row"
			justifyContent="space-between"
			paddingX={1}
			paddingY={1}
			borderStyle="single"
			borderBottom>
			<Box>
				<Text color="cyan" bold>
					Customer CLI
				</Text>
				{sessionName && <Text color="gray"> | {sessionName}</Text>}
				{mode && <Text color="magenta"> [{mode}]</Text>}
			</Box>
			<Box>
				{provider && (
					<Text color="yellow">
						{provider}
						{model && `/${model}`}
					</Text>
				)}
			</Box>
		</Box>
	)
}
