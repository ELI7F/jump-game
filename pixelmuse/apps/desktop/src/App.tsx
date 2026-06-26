import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels'
import {
  ShieldIcon,
  ZapIcon,
  SparklesIcon,
  GlobeIcon,
  SettingsIcon,
  ClockIcon,
} from 'lucide-react'
import { LibraryPanel } from './components/Library/LibraryPanel'
import { CanvasStage } from './components/Canvas/CanvasStage'
import { ChatPanel } from './components/ChatPanel/ChatPanel'
import { VersionTree } from './components/Timeline/VersionTree'
import { SettingsModal } from './components/Settings/SettingsModal'
import { useSettingsStore, type RoutingMode } from './stores/settingsStore'
import { setLanguage } from './lib/i18n'
import { useProjectStore } from './stores/projectStore'
import { setRoutingMode as setRoutingModeTauri } from './lib/tauri'

const ROUTE_ICONS: Record<RoutingMode, React.ReactNode> = {
  privacy: <ShieldIcon size={13} />,
  quality: <ZapIcon size={13} />,
  auto: <SparklesIcon size={13} />,
}

export default function App() {
  const { t, i18n } = useTranslation()
  const { routingMode, language, setRoutingMode, setLanguage: setLangStore } =
    useSettingsStore()
  const { setCurrentImage } = useProjectStore()
  const [showSettings, setShowSettings] = useState(false)
  const [showTimeline, setShowTimeline] = useState(false)

  // Apply language + dir on mount and when language changes
  useEffect(() => {
    setLanguage(language)
  }, [language])

  // Handle drag-drop from OS (Tauri file-drop event)
  useEffect(() => {
    let unlisten: (() => void) | null = null

    async function setup() {
      try {
        const { listen } = await import('@tauri-apps/api/event')
        unlisten = await listen<{ paths: string[] }>('tauri://drag-drop', (event) => {
          const paths = event.payload.paths ?? (event.payload as unknown as string[])
          const first = Array.isArray(paths) ? paths[0] : paths
          if (first && /\.(png|jpg|jpeg|webp|gif|bmp)$/i.test(first)) {
            loadImageFile(first)
          }
        })
      } catch {
        // not in Tauri context
      }
    }
    setup()
    return () => { unlisten?.() }
  }, [setCurrentImage])

  async function loadImageFile(path: string) {
    try {
      const { readFile } = await import('@tauri-apps/plugin-fs')
      const bytes = await readFile(path)
      const blob = new Blob([bytes])
      const url = URL.createObjectURL(blob)
      setCurrentImage(path, url)
    } catch {
      // fallback: use path directly
      setCurrentImage(path, path)
    }
  }

  function toggleLanguage() {
    const next = i18n.language === 'he' ? 'en' : 'he'
    setLangStore(next as 'en' | 'he')
    setLanguage(next as 'en' | 'he')
  }

  function cycleRoutingMode() {
    const order: RoutingMode[] = ['auto', 'privacy', 'quality']
    const next = order[(order.indexOf(routingMode) + 1) % order.length]
    setRoutingMode(next)
    setRoutingModeTauri(next).catch(() => {})
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* Top toolbar */}
      <header className="flex items-center gap-2 px-3 py-2 border-b border-border bg-background shrink-0">
        <span className="font-bold text-sm text-primary me-3">PixelMuse</span>

        <button
          onClick={cycleRoutingMode}
          title={t('toolbar.mode')}
          className="flex items-center gap-1.5 text-xs bg-muted hover:bg-accent border border-border rounded px-2 py-1 text-foreground transition-colors"
        >
          {ROUTE_ICONS[routingMode]}
          {t(`toolbar.${routingMode}`)}
        </button>

        <div className="flex-1" />

        <button
          onClick={() => setShowTimeline((v) => !v)}
          title={t('timeline.title')}
          className={`p-1.5 rounded transition-colors ${showTimeline ? 'text-primary bg-primary/10' : 'text-muted-foreground hover:text-foreground hover:bg-accent'}`}
        >
          <ClockIcon size={16} />
        </button>

        <button
          onClick={toggleLanguage}
          title={t('toolbar.language')}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:bg-accent px-2 py-1.5 rounded transition-colors"
        >
          <GlobeIcon size={13} />
          {i18n.language === 'he' ? 'EN' : 'עב'}
        </button>

        <button
          onClick={() => setShowSettings(true)}
          title={t('toolbar.settings')}
          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded transition-colors"
        >
          <SettingsIcon size={16} />
        </button>
      </header>

      {/* Three-pane body */}
      <PanelGroup direction="horizontal" className="flex-1 overflow-hidden">
        {/* Library */}
        <Panel defaultSize={17} minSize={12} maxSize={30}>
          <LibraryPanel />
        </Panel>

        <PanelResizeHandle className="w-1 bg-border hover:bg-primary/50 transition-colors cursor-col-resize" />

        {/* Center: Canvas + optional Timeline below */}
        <Panel defaultSize={57} minSize={30}>
          <PanelGroup direction="vertical">
            <Panel defaultSize={showTimeline ? 70 : 100} minSize={40}>
              <CanvasStage />
            </Panel>
            {showTimeline && (
              <>
                <PanelResizeHandle className="h-1 bg-border hover:bg-primary/50 transition-colors cursor-row-resize" />
                <Panel defaultSize={30} minSize={15} maxSize={50}>
                  <div className="h-full bg-[hsl(var(--muted))] border-t border-border overflow-hidden">
                    <div className="px-3 py-2 border-b border-border">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {t('timeline.title')}
                      </span>
                    </div>
                    <VersionTree />
                  </div>
                </Panel>
              </>
            )}
          </PanelGroup>
        </Panel>

        <PanelResizeHandle className="w-1 bg-border hover:bg-primary/50 transition-colors cursor-col-resize" />

        {/* Chat panel */}
        <Panel defaultSize={26} minSize={20} maxSize={45}>
          <ChatPanel />
        </Panel>
      </PanelGroup>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </div>
  )
}
