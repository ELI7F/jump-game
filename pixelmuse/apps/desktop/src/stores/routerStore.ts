import { create } from 'zustand'

export type Provider = 'gemini' | 'local' | 'replicate'

interface RouterState {
  activeProvider: Provider | null
  isRouting: boolean
  setActiveProvider: (provider: Provider | null) => void
  setIsRouting: (routing: boolean) => void
}

export const useRouterStore = create<RouterState>((set) => ({
  activeProvider: null,
  isRouting: false,
  setActiveProvider: (provider) => set({ activeProvider: provider }),
  setIsRouting: (routing) => set({ isRouting: routing }),
}))
