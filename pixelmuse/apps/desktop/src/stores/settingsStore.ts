import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type RoutingMode = 'privacy' | 'quality' | 'auto'

interface SettingsState {
  routingMode: RoutingMode
  language: 'en' | 'he'
  telemetryEnabled: boolean
  hasSeenFirstRun: boolean
  setRoutingMode: (mode: RoutingMode) => void
  setLanguage: (lang: 'en' | 'he') => void
  setTelemetry: (enabled: boolean) => void
  markFirstRunSeen: () => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      routingMode: 'auto',
      language: 'en',
      telemetryEnabled: false,
      hasSeenFirstRun: false,
      setRoutingMode: (mode) => set({ routingMode: mode }),
      setLanguage: (lang) => set({ language: lang }),
      setTelemetry: (enabled) => set({ telemetryEnabled: enabled }),
      markFirstRunSeen: () => set({ hasSeenFirstRun: true }),
    }),
    { name: 'pixelmuse-settings' },
  ),
)
