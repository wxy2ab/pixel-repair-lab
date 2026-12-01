import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Locale } from '../shared/types'
import { Icon } from './icons'
import { tr } from './text'
import './settings-dialog.css'

type Settings = { canManage: boolean; available: boolean; offline?: boolean; hasKey?: boolean; baseUrl?: string; model?: string }

export function providerError(code: string | undefined, locale: Locale) {
  const errors: Record<string, [string, string]> = {
    offline: ['单机版使用内置 AI 模拟器。需要连接自己的模型时，请打开桌面版。', 'This app uses the built-in AI simulator. Open the desktop edition to connect your own model.'],
    'invalid-input': ['检查服务地址、模型名和输入内容。更换服务地址时请重新填写密钥。', 'Check the endpoint, model and input. Enter a fresh key when changing the endpoint.'],
    'host-only': ['请在运行维修站的电脑上，用本机地址打开设置。', 'Open settings using the local address on the computer running the station.'],
    unavailable: ['模型还没有连接。你可以先用本地模板。', 'The model is not connected. You can use a local template.'],
    timeout: ['模型等待超时，可以再试一次。', 'The model took too long. Try again.'],
    network: ['连接失败，请检查地址和服务是否可用。', 'Connection failed. Check the address and service.'],
    'invalid-response': ['模型没有返回可用的内容。请检查模型名或调整要求再试。', 'The model returned an unreadable result. Check the model name or revise your request.'],
    'invalid-level': ['这份设计没通过验关。请调整要求再试一次。', 'This design did not pass playtesting. Adjust the request and try again.'],
    'save-failed': ['设置未保存，请检查主机配置文件能否写入。', 'Could not save settings. Check that the host configuration file is writable.'],
  }
  return tr(locale, ...(errors[code ?? ''] ?? errors.network))
}

export function AiProviderSettings({ locale, onSaved }: { locale: Locale; onSaved?: (available: boolean) => void }) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const titleId = useId()
  const keyNoteId = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const operation = useRef<AbortController | null>(null)
  const [open, setOpen] = useState(false)
  const [settings, setSettings] = useState<Settings>()
  const [url, setUrl] = useState(''), [model, setModel] = useState(''), [key, setKey] = useState('')
  const [busy, setBusy] = useState(false), [feedback, setFeedback] = useState('')
  useEffect(() => {
    if (!open) return
    dialog.current?.showModal()
    title.current?.focus({ preventScroll: true })
    const c = new AbortController()
    operation.current = c
    void (async () => {
      try {
        const response = await fetch('/api/ai/settings', { signal: c.signal, cache: 'no-store' })
        if (!response.ok) throw new Error('network')
        const data: Settings = await response.json()
        if (!c.signal.aborted) { setSettings(data); setUrl(data.baseUrl ?? ''); setModel(data.model ?? '') }
      } catch { if (!c.signal.aborted) setFeedback('network') }
      finally { if (!c.signal.aborted) setBusy(false) }
    })()
    return () => { c.abort(); operation.current?.abort() }
  }, [open])
  function show() {
    setSettings(undefined)
    setFeedback('')
    setKey('')
    setBusy(true)
    setOpen(true)
  }
  function close() {
    operation.current?.abort()
    dialog.current?.close()
    setKey('')
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }
  async function submit(test: boolean) {
    if (busy || !settings?.canManage) return
    const c = new AbortController()
    operation.current = c; setBusy(true); setFeedback('')
    try {
      const response = await fetch('/api/ai/settings' + (test ? '/test' : ''), {
        method: test ? 'POST' : 'PUT', signal: c.signal, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ baseUrl: url.trim(), model: model.trim(), ...(key ? { apiKey: key } : {}) }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      if (c.signal.aborted) return
      if (!test) { setSettings(data); setKey(''); onSaved?.(data.available) }
      setFeedback(test ? 'tested' : 'saved')
    } catch (e) { if (!c.signal.aborted) setFeedback(e instanceof Error ? e.message : 'network') }
    finally { if (!c.signal.aborted) setBusy(false) }
  }
  const success = feedback === 'tested' || feedback === 'saved'
  const settingTitle = t('模型连接设置', 'Model settings')
  return <><button ref={trigger} type="button" className="subtle-button" aria-haspopup="dialog" onClick={show}>
    <Icon name="sliders" />{settingTitle}
  </button>
    {open && createPortal(<dialog ref={dialog} className="settings-dialog" aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); close() }}>
      <header className="settings-dialog-heading">
        <Icon name="sliders" size={20} /><h2 id={titleId} ref={title} tabIndex={-1}>{settingTitle}</h2>
        <button type="button" className="icon-button" aria-label={t('关闭', 'Close')} onClick={close}><Icon name="close" /></button>
      </header>
      <div className="settings-dialog-body">
        {settings?.canManage && <form className="settings-form" onChange={() => setFeedback('')} onSubmit={e => { e.preventDefault(); e.stopPropagation(); void submit(false) }}>
          <label>{t('服务地址', 'Service URL')}<input type="url" required value={url} onChange={e => setUrl(e.target.value)}
            disabled={busy} spellCheck={false} autoCapitalize="none" placeholder="https://…/v1" /></label>
          <label>{t('模型名称', 'Model name')}<input required value={model} onChange={e => setModel(e.target.value)}
            disabled={busy} spellCheck={false} autoCapitalize="none" /></label>
          <label>{t('服务密钥', 'API key')}<input type="password" autoComplete="new-password" value={key} onChange={e => setKey(e.target.value)}
            disabled={busy} aria-describedby={keyNoteId} placeholder={settings.hasKey ? t('已设置，留空沿用', 'Key saved · leave blank to reuse') : ''} /></label>
          <p id={keyNoteId} className="settings-form-note">{t('密钥保存在运行维修站的电脑上。', 'The key is stored on the computer running the station.')}</p>
          <div className="model-settings-actions">
            <button type="button" className="subtle-button" disabled={busy || !model.trim() || !url.trim()} onClick={() => void submit(true)}>{t('测试连接', 'Test connection')}</button>
            <button type="submit" className="primary-button" disabled={busy}>{t('保存设置', 'Save settings')}</button>
          </div>
        </form>}
        {settings && !settings.canManage && <p>{providerError(settings.offline ? 'offline' : 'host-only', locale)}</p>}
        {(busy || feedback) && <p className="model-settings-feedback" data-tone={busy ? undefined : success ? 'success' : 'error'}
          role={busy || success ? 'status' : 'alert'}>{busy ? (settings ? t('正在连接…', 'Connecting…') : t('正在读取设置…', 'Loading settings…'))
            : feedback === 'tested' ? t('测试成功，模型已响应。', 'Connection tested. The model responded.')
            : feedback === 'saved' ? t('设置已生效。', 'Settings are active.') : providerError(feedback, locale)}</p>}
      </div>
    </dialog>, document.body)}</>
}
