import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { XIcon, EyeIcon, EyeOffIcon, CheckIcon } from 'lucide-react'
import { useSettingsStore, type RoutingMode } from '../../stores/settingsStore'
import { setApiKey, getApiKey, setRoutingMode, wipeAllData } from '../../lib/tauri'

interface Props {
  onClose: () => void
}

type Tab = 'general' | 'apiKeys' | 'privacy'

export function SettingsModal({ onClose }: Props) {
  const { t } = useTranslation()
  const { routingMode, setRoutingMode: setLocalMode } = useSettingsStore()
  const [tab, setTab] = useState<Tab>('apiKeys')
  const [geminiKey, setGeminiKey] = useState('')
  const [replicateKey, setReplicateKey] = useState('')
  const [showGemini, setShowGemini] = useState(false)
  const [showReplicate, setShowReplicate] = useState(false)
  const [savedKey, setSavedKey] = useState('')
  const [confirmWipe, setConfirmWipe] = useState(false)

  useEffect(() => {
    getApiKey('gemini').then((k) => k && setGeminiKey(k)).catch(() => {})
    getApiKey('replicate').then((k) => k && setReplicateKey(k)).catch(() => {})
  }, [])

  async function handleSaveKey(provider: string, key: string) {
    try {
      await setApiKey(provider, key)
      setSavedKey(provider)
      setTimeout(() => setSavedKey(''), 2000)
    } catch {
      // ignore in browser preview
    }
  }

  async function handleRoutingMode(mode: RoutingMode) {
    setLocalMode(mode)
    try { await setRoutingMode(mode) } catch { /* browser */ }
  }

  async function handleWipe() {
    try { await wipeAllData() } catch { /* browser */ }
    setConfirmWipe(false)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-background border border-border rounded-xl w-[480px] max-h-[80vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="font-semibold text-foreground">{t('settings.title')}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <XIcon size={18} />
          </button>
        </div>

        <div className="flex border-b border-border">
          {(['general', 'apiKeys', 'privacy'] as Tab[]).map((t_) => (
            <button
              key={t_}
              onClick={() => setTab(t_)}
              className={`px-4 py-2.5 text-sm transition-colors border-b-2 -mb-px ${
                tab === t_
                  ? 'border-primary text-foreground font-medium'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {t(`settings.${t_}`)}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'general' && (
            <div className="space-y-3">
              <label className="text-sm font-medium text-foreground">
                {t('settings.routingMode')}
              </label>
              {(['privacy', 'auto', 'quality'] as RoutingMode[]).map((mode) => (
                <label key={mode} className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="routing"
                    checked={routingMode === mode}
                    onChange={() => handleRoutingMode(mode)}
                    className="mt-0.5"
                  />
                  <span className="text-sm text-foreground">
                    {t(`settings.${mode}Mode`)}
                  </span>
                </label>
              ))}
            </div>
          )}

          {tab === 'apiKeys' && (
            <div className="space-y-5">
              {([
                { label: t('settings.geminiKey'), key: 'gemini', value: geminiKey, setter: setGeminiKey, show: showGemini, toggle: () => setShowGemini((v) => !v) },
                { label: t('settings.replicateKey'), key: 'replicate', value: replicateKey, setter: setReplicateKey, show: showReplicate, toggle: () => setShowReplicate((v) => !v) },
              ] as const).map((field) => (
                <div key={field.key} className="space-y-2">
                  <label className="text-sm font-medium text-foreground">{field.label}</label>
                  <div className="flex gap-2">
                    <div className="flex-1 relative">
                      <input
                        type={field.show ? 'text' : 'password'}
                        value={field.value}
                        onChange={(e) => field.setter(e.target.value)}
                        placeholder={t('settings.keyPlaceholder')}
                        className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm pr-9 focus:outline-none focus:ring-1 focus:ring-ring text-foreground placeholder:text-muted-foreground"
                      />
                      <button
                        type="button"
                        onClick={field.toggle}
                        className="absolute end-2.5 top-2.5 text-muted-foreground"
                      >
                        {field.show ? <EyeOffIcon size={14} /> : <EyeIcon size={14} />}
                      </button>
                    </div>
                    <button
                      onClick={() => handleSaveKey(field.key, field.value)}
                      className="flex items-center gap-1.5 bg-primary text-primary-foreground px-3 py-2 rounded-lg text-sm"
                    >
                      {savedKey === field.key ? <CheckIcon size={14} /> : null}
                      {savedKey === field.key ? t('settings.saved') : t('settings.save')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'privacy' && (
            <div className="space-y-4">
              {!confirmWipe ? (
                <button
                  onClick={() => setConfirmWipe(true)}
                  className="w-full py-2.5 bg-red-900/30 hover:bg-red-900/50 text-red-400 border border-red-800 rounded-lg text-sm transition-colors"
                >
                  {t('settings.wipeData')}
                </button>
              ) : (
                <div className="p-4 bg-red-900/20 border border-red-800 rounded-lg space-y-3">
                  <p className="text-sm text-red-300">{t('settings.wipeConfirm')}</p>
                  <div className="flex gap-2">
                    <button
                      onClick={handleWipe}
                      className="flex-1 py-2 bg-red-600 text-white rounded-lg text-sm"
                    >
                      {t('settings.wipeConfirmYes')}
                    </button>
                    <button
                      onClick={() => setConfirmWipe(false)}
                      className="flex-1 py-2 bg-muted text-foreground rounded-lg text-sm border border-border"
                    >
                      {t('settings.wipeConfirmNo')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
