import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { SendIcon, KeyRoundIcon, Loader2Icon, XIcon } from 'lucide-react'
import { useProjectStore } from '../../stores/projectStore'
import { useHistoryStore } from '../../stores/historyStore'
import { editImage, getApiKey } from '../../lib/tauri'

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
  const { currentProjectId, currentVersionId, currentImageDataUrl, setCurrentImage } =
    useProjectStore()
  const { addVersion } = useHistoryStore()

  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null)
  const abortRef = useRef(false)
  const listRef = useRef<HTMLDivElement>(null)

  // Check API key availability on mount
  useEffect(() => {
    getApiKey('gemini')
      .then((key) => setHasApiKey(!!key))
      .catch(() => setHasApiKey(false))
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
        { id: crypto.randomUUID(), role: 'error', content: t('chat.noImage') },
      ])
      return
    }
    if (!currentProjectId) return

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
      const result = await editImage({
        prompt,
        imageB64: currentImageDataUrl.split(',')[1] ?? currentImageDataUrl,
        projectId: currentProjectId,
        parentVersionId: currentVersionId,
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
        setMessages((m) => [
          ...m,
          { id: crypto.randomUUID(), role: 'error', content: t('chat.error') },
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

  const showApiKeyHint = hasApiKey === false

  return (
    <div className="flex flex-col h-full bg-[hsl(var(--muted))] border-s border-border">
      <div className="px-3 py-3 border-b border-border">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t('app.title')}
        </span>
      </div>

      {showApiKeyHint && (
        <div className="mx-3 mt-3 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg flex gap-2 items-start">
          <KeyRoundIcon size={16} className="text-yellow-400 mt-0.5 shrink-0" />
          <div className="text-xs text-yellow-200">
            <p className="font-semibold">{t('chat.addApiKey')}</p>
            <p className="mt-1 opacity-80">{t('chat.addApiKeyHint')}</p>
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
              <img
                src={msg.imageDataUrl}
                alt="edit result"
                className="max-w-[90%] rounded-lg border border-border"
              />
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
