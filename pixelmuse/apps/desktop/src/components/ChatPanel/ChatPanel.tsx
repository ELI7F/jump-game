import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { SendIcon, KeyRoundIcon, Loader2Icon, XIcon, DownloadIcon } from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'
import { useHistoryStore } from '../../stores/historyStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { editImage, getApiKey, createProject } from '../../lib/tauri'

interface Message {
  id: string
  role: 'user' | 'assistant' | 'error'
  content: string
  imageDataUrl?: string
  provider?: string
  latencyMs?: number
}

export function ChatPanel() {
  const { t } = useTranslation()
  const { currentProjectId, currentVersionId, currentImageDataUrl, setCurrentImage, addProject, setCurrentProject } =
    useProjectStore()
  const { addVersion } = useHistoryStore()
  const { routingMode } = useSettingsStore()

  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null)
  const [hasReplicateKey, setHasReplicateKey] = useState<boolean | null>(null)
  const abortRef = useRef(false)
  const listRef = useRef<HTMLDivElement>(null)

  function refreshKeys() {
    getApiKey('gemini').then((key) => setHasApiKey(!!key)).catch(() => setHasApiKey(false))
    getApiKey('replicate').then((key) => setHasReplicateKey(!!key)).catch(() => setHasReplicateKey(false))
  }

  // Check API key availability on mount + whenever window gets focus (after closing Settings)
  useEffect(() => {
    refreshKeys()
    window.addEventListener('focus', refreshKeys)
    return () => window.removeEventListener('focus', refreshKeys)
  }, [])

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages])

  async function handleSend() {
    if (!input.trim() || isLoading) return
    if (!currentImageDataUrl) {
      setMessages((m) => [
        ...m,
        { id: crypto.randomUUID(), role: 'error', content: '🖼️ טען תמונה לקנבס תחילה (גרור קובץ או לחץ "פתח")' },
      ])
      return
    }

    // Auto-create project if none selected
    let projectId = currentProjectId
    if (!projectId) {
      try {
        const proj = await createProject('פרויקט ראשון')
        addProject(proj)
        setCurrentProject(proj.id)
        projectId = proj.id
      } catch {
        setMessages((m) => [
          ...m,
          { id: crypto.randomUUID(), role: 'error', content: 'שגיאה ביצירת פרויקט. נסה שוב.' },
        ])
        return
      }
    }

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: input.trim(),
    }
    setMessages((m) => [...m, userMsg])
    const prompt = input.trim()
    setInput('')
    setIsLoading(true)
    abortRef.current = false

    try {
      // Privacy → always local. Otherwise let router decide (Rust picks replicate > gemini > processor)
      const providerOverride = routingMode === 'privacy' ? 'processor' : undefined

      const result = await editImage({
        prompt,
        imageB64: currentImageDataUrl.split(',')[1] ?? currentImageDataUrl,
        projectId: projectId!,
        parentVersionId: currentVersionId,
        provider: providerOverride,
      })

      if (abortRef.current) return

      const newDataUrl = `data:image/png;base64,${result.imageB64}`
      setCurrentImage(result.version.imagePath, newDataUrl)
      addVersion(result.version)

      setMessages((m) => [
        ...m,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: prompt,
          imageDataUrl: newDataUrl,
          provider: result.provider,
          latencyMs: result.latencyMs,
        },
      ])
    } catch (err) {
      if (!abortRef.current) {
        const msg = err instanceof Error ? err.message : String(err)
        setMessages((m) => [
          ...m,
          { id: crypto.randomUUID(), role: 'error', content: msg },
        ])
      }
    } finally {
      setIsLoading(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const showApiKeyHint = hasApiKey === false && hasReplicateKey === false && routingMode !== 'privacy'
  const isLocalMode = routingMode === 'privacy'
  const isCreativeMode = hasReplicateKey === true && routingMode !== 'privacy'

  const activeProvider = isLocalMode ? '⚡ מקומי' : hasReplicateKey ? '✨ Replicate AI' : hasApiKey ? '☁️ Gemini' : '⚡ מקומי'
  const hasImage = !!currentImageDataUrl
  const hasProject = !!currentProjectId

  return (
    <div className="flex flex-col h-full bg-[hsl(var(--muted))] border-s border-border">
      <div className="px-3 py-3 border-b border-border flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t('app.title')}
        </span>
        {/* Status chips */}
        <div className="flex items-center gap-1.5">
          <span className={`text-[10px] px-1.5 py-0.5 rounded ${hasImage ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
            {hasImage ? '🖼️ טעון' : '🖼️ חסר'}
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300">
            {activeProvider}
          </span>
        </div>
      </div>

      {showApiKeyHint && (
        <div className="mx-3 mt-3 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg flex gap-2 items-start">
          <KeyRoundIcon size={16} className="text-yellow-400 mt-0.5 shrink-0" />
          <div className="text-xs text-yellow-200">
            <p className="font-semibold">{t('chat.addApiKey')}</p>
            <p className="mt-1 opacity-80">הוסף מפתח <strong>Replicate</strong> בהגדרות לעריכה יצירתית (אנימה, ציורים, סגנונות). נרשם ב-replicate.com — יש קרדיטים חינמיים.</p>
          </div>
        </div>
      )}
      {isCreativeMode && (
        <div className="mx-3 mt-3 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-xs text-emerald-200">
          <p className="font-semibold mb-1.5">✨ מצב יצירתי — סגנונות זמינים:</p>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 opacity-85">
            <span>🎌 אנימה / anime</span><span>🏯 גיבלי / ghibli</span>
            <span>🎬 דיסני / disney</span><span>💥 קומיקס / comic</span>
            <span>🎨 ציור שמן / oil painting</span><span>💧 צבעי מים</span>
            <span>✏️ עיפרון / pencil sketch</span><span>🌀 ואן גוך</span>
            <span>🤖 סייברפאנק / cyberpunk</span><span>🐉 פנטזיה / fantasy</span>
            <span>🎮 פיקסל / pixel art</span><span>🧊 תלת מימד / 3d render</span>
          </div>
          <p className="mt-1.5 opacity-60 text-[10px]">הזן תיאור חופשי — "הפוך לאנימה", "ציור שמן ישן", "סגנון גיבלי" וכו'</p>
        </div>
      )}
      {isLocalMode && (
        <div className="mx-3 mt-3 p-3 bg-purple-500/10 border border-purple-500/30 rounded-lg text-xs text-purple-200">
          <p className="font-semibold mb-1.5">⚡ מנוע מקומי — פקודות זמינות:</p>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 opacity-80">
            <span>• שפר / enhance</span><span>• שחור לבן</span>
            <span>• הבהר / brighten</span><span>• כהה / darken</span>
            <span>• חדד / sharpen</span><span>• טשטש / blur</span>
            <span>• ספיה / sepia</span><span>• חם / warm</span>
            <span>• קר / cool</span><span>• צבעוני / vivid</span>
            <span>• HDR / דרמטי</span><span>• קולנועי</span>
            <span>• נגטיב / invert</span><span>• סובב 90</span>
          </div>
        </div>
      )}

      <div ref={listRef} className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col gap-1 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-lg px-3 py-2 text-sm ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground'
                  : msg.role === 'error'
                    ? 'bg-red-900/40 text-red-300 border border-red-800'
                    : 'bg-accent text-foreground'
              }`}
            >
              {msg.content}
            </div>
            {msg.imageDataUrl && (
              <div className="max-w-[90%] flex flex-col gap-1">
                <img
                  src={msg.imageDataUrl}
                  alt="edit result"
                  className="w-full rounded-lg border border-border"
                />
                <button
                  onClick={() => {
                    const a = document.createElement('a')
                    a.href = msg.imageDataUrl!
                    a.download = `pixelmuse-${Date.now()}.png`
                    document.body.appendChild(a)
                    a.click()
                    document.body.removeChild(a)
                  }}
                  className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground bg-accent/50 hover:bg-accent border border-border rounded-lg py-1.5 transition-colors w-full"
                >
                  <DownloadIcon size={12} />
                  הורד תמונה
                </button>
              </div>
            )}
            {msg.provider && (
              <span className="text-[10px] text-muted-foreground">
                {t('chat.provider')}: {msg.provider}
                {msg.latencyMs && ` · ${t('chat.latency', { ms: msg.latencyMs })}`}
              </span>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex items-center gap-2 text-muted-foreground text-sm">
            <Loader2Icon size={14} className="animate-spin" />
            {t('chat.thinking')}
          </div>
        )}
      </div>

      <div className="p-3 border-t border-border space-y-2">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t('chat.placeholder')}
          disabled={isLoading}
          rows={3}
          className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-ring text-foreground placeholder:text-muted-foreground disabled:opacity-50"
        />
        <div className="flex justify-between items-center">
          {isLoading ? (
            <button
              onClick={() => { abortRef.current = true; setIsLoading(false) }}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-red-400 transition-colors"
            >
              <XIcon size={12} />
              {t('chat.cancel')}
            </button>
          ) : (
            <span className="text-[10px] text-muted-foreground">Shift+Enter for newline</span>
          )}
          <button
            onClick={handleSend}
            disabled={isLoading || !input.trim()}
            className="flex items-center gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground px-3 py-1.5 rounded-lg text-sm transition-colors disabled:opacity-40"
          >
            <SendIcon size={13} />
            {t('chat.send')}
          </button>
        </div>
      </div>
    </div>
  )
}
