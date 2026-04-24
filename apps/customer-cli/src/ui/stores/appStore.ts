import { create } from "zustand"
import { Session, Message } from "../../types/index.js"

interface AppState {
	// Session state
	session: Session | null
	messages: Message[]
	isLoading: boolean
	error: string | null

	// UI state
	inputValue: string
	isInputFocused: boolean

	// Actions
	setSession: (session: Session) => void
	addMessage: (message: Message) => void
	setMessages: (messages: Message[]) => void
	setIsLoading: (isLoading: boolean) => void
	setError: (error: string | null) => void
	setInputValue: (value: string) => void
	setIsInputFocused: (focused: boolean) => void
	clearError: () => void
}

export const useAppStore = create<AppState>((set) => ({
	session: null,
	messages: [],
	isLoading: false,
	error: null,
	inputValue: "",
	isInputFocused: true,

	setSession: (session) => set({ session }),
	addMessage: (message) => set((state) => ({ messages: [...state.messages, message] })),
	setMessages: (messages) => set({ messages }),
	setIsLoading: (isLoading) => set({ isLoading }),
	setError: (error) => set({ error }),
	setInputValue: (inputValue) => set({ inputValue }),
	setIsInputFocused: (isInputFocused) => set({ isInputFocused }),
	clearError: () => set({ error: null }),
}))
