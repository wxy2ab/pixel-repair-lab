import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { progressCategories, type ProgressCategory } from '../shared/progressBackup'
import type { Level, Locale } from '../shared/types'
import { Icon } from './icons'
import { categories as gameCategories, games, groups as gameGroups, type MiniGameId } from './minigames/gameCatalog'
import type { ClearCategory } from './progressStorage'
import { tr } from './text'
import { useProgressAccount } from './useProgressAccount'
import './progress-account.css'
import './settings-dialog.css'

type Account = ReturnType<typeof useProgressAccount>
type LevelOption = Pick<Level, 'id' | 'title'>
type Messages = Record<string, readonly [string, string]>
const clearCategories: ClearCategory[] = [...progressCategories, 'minigames']
const gameGenres = [...new Set(Object.values(gameCategories))]
const supportsLevel = (key: ClearCategory) => key !== 'algorithms' && key !== 'minigames'
const categories: Record<ClearCategory, readonly [string, string]> = {
  learning: ['通关进度与学习位置', 'Cleared levels and lesson position'],
  records: ['学习记录与错题本', 'Study history and mistakes'],
  challenges: ['挑战成绩与路线', 'Challenge scores and routes'],
  goals: ['小目标与改进记录', 'Goals and improvement history'],
  drafts: ['代码与指令卡草稿', 'Code and card drafts'],
  matches: ['未完成的对局', 'Unfinished matches'],
  algorithms: ['我的算法', 'My algorithms'],
  repairs: ['面包板与维修记录', 'Breadboards and repair records'],
  minigames: ['小游戏进度', 'Mini-game progress'],
}

const errors: Messages = {
  'invalid-username': ['用户名须为 2–32 个字，可用字母、汉字、数字、空格、下划线和短横线。', 'Use 2–32 letters, numbers, spaces, underscores or hyphens for your username.'],
  'invalid-password': ['密码须为 8–128 个字符。', 'Use 8–128 characters for your password.'],
  'username-taken': ['这个用户名已经有人用了，请换一个。', 'This username is taken. Try a different one.'],
  'invalid-credentials': ['用户名或密码有误，请再试一次。', 'Check your username and password and try again.'],
  unauthorized: ['登录已过期，请重新登录。', 'Your session has expired. Sign in again.'],
  'account-changed': ['此浏览器的登录账号已变更，请刷新账号信息。', 'The active account changed in this browser. Refresh the account details.'],
  conflict: ['另一处更新了备份。请刷新备份信息，再决定要保存还是恢复。', 'Your backup changed elsewhere. Refresh the backup details before choosing Save or Restore.'],
  'too-many-attempts': ['操作过于频繁，等一会儿再试试。', 'Too many attempts. Wait a moment and try again.'],
  'too-large': ['进度数据超过了单次备份的容量。', 'The progress data exceeds the backup size limit.'],
  'invalid-input': ['请检查填写的内容，再试一次。', 'Check the information you entered and try again.'],
  'local-storage': ['浏览器无法存取进度，请检查本机存储空间和浏览器设置。', 'This browser could not access progress. Check your available storage and browser settings.'],
  'cleared-server-only': ['账号备份中的所选进度已清除。本机清理失败，请检查浏览器存储后重试。', 'The selected progress was cleared from your backup. Check browser storage and retry to clear it from this device.'],
  'no-backup': ['这个账号还没有可恢复的备份。', 'This account has no backup to restore.'],
  'restart-service': ['账号服务尚未启动。请重新启动游戏服务，再用原浏览器地址打开。', 'The account service is not running. Restart the game server and reopen the same address in this browser.'],
  unavailable: ['暂时连不上游戏服务，请检查连接后重试。', 'The game server could not be reached. Check your connection and try again.'],
}
const notices: Messages = {
  registered: ['账号已创建。', 'Account created.'],
  saved: ['进度已保存到账号。', 'Your progress was saved to your account.'],
  restored: ['进度已恢复到本机。', 'Your progress was restored on this device.'],
  cleared: ['已清除所选进度。', 'Selected progress cleared.'],
  'logged-out': ['已退出账号。', 'Signed out.'],
  reported: ['进度问题已提交。', 'Progress issue submitted.'],
}

function noticeText(locale: Locale, code: string) {
  if (code.startsWith('reported:')) return (import.meta.env.MODE === 'standalone'
    ? tr(locale, '已保存在本机，记录号 ', 'Saved on this device. Report ID ')
    : tr(locale, '已提交，记录号 ', 'Submitted. Report ID ')) + code.slice('reported:'.length)
  return notices[code] ? tr(locale, ...notices[code]) : undefined
}

function UserIcon() {
  return <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <circle cx="10" cy="6" r="3.1" /><path d="M3.4 16.7v-1.3c0-2.4 2.8-4.1 6.6-4.1s6.6 1.7 6.6 4.1v1.3" />
  </svg>
}

function SignInForm({ account, locale, dismiss }: { account: Account; locale: Locale; dismiss: () => void }) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const [creating, setCreating] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    if (account.busy) return
    if (creating) void account.register(username.trim(), password)
    else void account.login(username.trim(), password)
  }

  return <>
    <p className="progress-account-lede">{t('登录后，可以把本机进度保存到账号，也可以找回之前的备份。', 'Sign in to save the progress on this device or recover an earlier backup.')}</p>
    <div className="segmented progress-auth-switch" role="group" aria-label={t('登录方式', 'Account options')}>
      <button type="button" aria-pressed={!creating} disabled={account.busy} onClick={() => setCreating(false)}>{t('已有账号', 'Existing account')}</button>
      <button type="button" aria-pressed={creating} disabled={account.busy} onClick={() => setCreating(true)}>{t('创建账号', 'Create account')}</button>
    </div>
    <form className="settings-form progress-account-form" onSubmit={submit}>
      <label>{t('用户名', 'Username')}
        <input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required disabled={account.busy}
          value={username} onChange={event => setUsername(event.target.value)} />
      </label>
      <label>{t('密码', 'Password')}
        <input name="password" type="password" autoComplete={creating ? 'new-password' : 'current-password'} required
          placeholder={creating ? t('至少 8 个字符', 'At least 8 characters') : undefined}
          value={password} disabled={account.busy} onChange={event => setPassword(event.target.value)} />
      </label>
      <div className="progress-account-actions">
        <button className="primary-button" type="submit" disabled={account.busy}>{creating ? t('注册并登录', 'Register and sign in') : t('登录', 'Sign in')}</button>
        <button className="text-button" type="button" onClick={dismiss}>{t('继续游客游玩', 'Continue as a guest')}</button>
      </div>
    </form>
  </>
}

type Panel = 'overview' | 'clear' | 'report'
type Operation = 'save' | 'restore' | 'clear'

function LevelPicker({ levels, locale, value, onChange, disabled }: {
  levels: readonly LevelOption[]; locale: Locale; value: string; onChange: (id: string) => void; disabled: boolean
}) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const [search, setSearch] = useState('')
  const options = useMemo(() => {
    const query = search.trim().toLowerCase()
    return query ? levels.filter(level => [level.title.zh, level.title.en, level.id].some(text => text.toLowerCase().includes(query))) : levels
  }, [levels, search])
  return <div className="settings-form progress-account-form progress-level-picker">
    <label>{t('搜索关卡', 'Search levels')}
      <input type="search" value={search} disabled={disabled} placeholder={t('关卡名称或 ID', 'Level name or ID')}
        onChange={event => { setSearch(event.target.value); onChange('') }} />
    </label>
    <label>{t('选择关卡', 'Choose a level')}
      <select data-testid="progress-clear-level" value={value} disabled={disabled || !options.length} onChange={event => onChange(event.target.value)}>
        <option value="">{options.length ? t('请选择一关', 'Select a level') : t('没有匹配的关卡', 'No matching levels')}</option>
        {options.map(level => <option key={level.id} value={level.id}>{level.title[locale]} · {level.id}</option>)}
      </select>
    </label>
  </div>
}

function MiniGamePicker({ locale, selected, onChange, disabled }: {
  locale: Locale; selected: MiniGameId[]; onChange: (ids: MiniGameId[]) => void; disabled: boolean
}) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const [search, setSearch] = useState('')
  const query = search.trim().toLowerCase()
  const matches = games.filter(game => [game.zh, game.en, game.id].some(name => name.toLowerCase().includes(query)))
  const all = selected.length === games.length
  const searchLabel = t('搜索小游戏', 'Search mini-games')
  const picker = useRef<HTMLFieldSetElement>(null)
  useLayoutEffect(() => {
    picker.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  return <fieldset className="progress-game-picker" ref={picker} data-testid="progress-clear-minigame" disabled={disabled}>
    <legend>{t('选择小游戏', 'Choose mini-games')}</legend>
    <div className="progress-game-summary">
      <label><input type="checkbox" checked={all}
        ref={input => { if (input) input.indeterminate = !all && selected.length > 0 }}
        onChange={event => onChange(event.target.checked ? games.map(game => game.id) : [])} />
        {t('全部小游戏', 'All mini-games')}
      </label>
      <span aria-live="polite">{t('已选', 'Selected')} {selected.length} / {games.length}</span>
    </div>
    <div className="settings-form">
      <input type="search" aria-label={searchLabel} placeholder={searchLabel} value={search}
        onChange={event => setSearch(event.target.value)} />
    </div>
    <div className="progress-game-list">
      {gameGenres.map(genre => {
        const items = matches.filter(game => gameCategories[game.id] === genre)
        return items.length > 0 && <div key={genre} className="progress-game-group">
          <h4>{gameGroups[genre][locale === 'zh' ? 0 : 1]}</h4>
          {items.map(game => <label key={game.id}>
            <input type="checkbox" checked={selected.includes(game.id)} onChange={event =>
              onChange(event.target.checked ? [...selected, game.id] : selected.filter(id => id !== game.id))} />
            {game[locale]}
          </label>)}
        </div>
      })}
      {!matches.length && <p>{t('没有匹配的小游戏', 'No matching mini-games')}</p>}
    </div>
  </fieldset>
}

function AccountProgress({ account, levels, locale, dismiss }: { account: Account; levels: readonly LevelOption[]; locale: Locale; dismiss: () => void }) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const autoSaveHint = useId()
  const categoryName = (key: ClearCategory) => tr(locale, ...categories[key])
  const [panel, setPanel] = useState<Panel>('overview')
  const [confirm, setConfirm] = useState<Operation>()
  const [selected, setSelected] = useState<ClearCategory[]>([])
  const [oneLevel, setOneLevel] = useState(false)
  const [levelId, setLevelId] = useState('')
  const [gameIds, setGameIds] = useState<MiniGameId[]>([])
  const target = oneLevel && levelId ? levels.find(level => level.id === levelId) : undefined
  const includeGames = selected.includes('minigames')
  const miniGamesOnly = selected.length === 1 && includeGames
  const allGames = gameIds.length === games.length
  const gameNames = allGames ? t('全部小游戏', 'All mini-games')
    : games.filter(game => gameIds.includes(game.id)).map(game => game[locale]).join(t('、', ', '))
  const canClear = selected.length > 0 && (!oneLevel || Boolean(target)) && (miniGamesOnly || !account.conflict)
    && (!includeGames || gameIds.length > 0)
  const [reportType, setReportType] = useState<ProgressCategory>('learning')
  const [message, setMessage] = useState('')
  const cancel = useRef<HTMLButtonElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (confirm) cancel.current?.focus()
  }, [confirm])
  useEffect(() => {
    if (panel !== 'overview') back.current?.focus()
  }, [panel])
  useEffect(() => {
    if (account.notice?.startsWith('reported:')) setMessage('')
    if (account.notice === 'cleared') setPanel('overview')
  }, [account.notice])

  function focusButton(action: string) {
    requestAnimationFrame(() => content.current?.querySelector<HTMLButtonElement>('[data-account-action="' + action + '"]')?.focus())
  }
  function showClearPanel() {
    setSelected([])
    setOneLevel(false)
    setLevelId('')
    setGameIds([])
    setPanel('clear')
  }
  function closeConfirm() {
    setConfirm(undefined)
    if (confirm) focusButton(confirm)
  }
  async function execute() {
    if (account.busy) return
    if (confirm === 'save') await account.save()
    else if (confirm === 'restore') await account.restore()
    else if (confirm === 'clear') {
      if (!canClear) return
      await account.clear(selected, target?.id, includeGames ? (allGames ? '*' : gameIds) : undefined)
    }
    closeConfirm()
  }

  const blocked = account.busy || !account.ready
  return <div className="progress-account-content" ref={content}>
    {account.user && panel === 'overview' && <div className="progress-account-id">
      <div><span className="progress-account-caption">{t('当前账号', 'Signed in as')}</span><strong>{account.user}</strong></div>
      <button className="text-button" type="button" disabled={account.busy} onClick={() => void account.logout()}>{t('退出登录', 'Sign out')}</button>
    </div>}
    {panel !== 'overview' && !confirm && <button ref={back} className="text-button progress-account-back" type="button" disabled={account.busy}
      onClick={() => { setPanel('overview'); focusButton(panel + '-panel') }}>
      <Icon name="previous" size={14} />{t('返回', 'Back')}
    </button>}
    {confirm ? <section className="progress-account-confirm" aria-label={t('确认操作', 'Confirm action')}>
      <h3>{confirm === 'save' ? t('保存本机进度？', 'Save progress from this device?')
        : confirm === 'restore' ? t('用备份恢复本机进度？', 'Restore the backup on this device?') : t('清除所选进度？', 'Clear the selected progress?')}</h3>
      <p>{confirm === 'save' ? (account.hasBackup ? t('本机的学习与挑战进度将替换这个账号的现有备份。', 'Progress from this device will replace this account’s backup.') : t('本机的学习与挑战进度会保存到这个账号。', 'Study and challenge progress on this device will be saved to this account.'))
        : confirm === 'restore' ? t('这个账号的备份将替换本机当前的学习与挑战进度，然后重新载入游戏。', 'This account’s backup will replace the progress on this device and reload the game.')
          : miniGamesOnly && !allGames ? t('未选中的小游戏会保留进度。正在玩所选游戏的页面会返回小游戏目录。', 'Unselected mini-games will keep their progress. Tabs running the selected games will return to the gallery.')
          : account.user && !miniGamesOnly ? t('将清除本机所选进度及当前账号中对应的备份，随后重新载入游戏。', 'The selected progress and any matching account backups will be deleted. The game will then reload.')
            : t('以下内容将从这个浏览器中清除，随后重新载入游戏。', 'The following data will be deleted from this browser. The game will then reload.')}</p>
      {confirm === 'clear' && <>
        <strong className="progress-clear-target">{miniGamesOnly ? gameNames : oneLevel ? target?.title[locale] : t('所有关卡', 'All levels')}
          {target && <small>{target.id}</small>}
        </strong>
        <ul>{selected.map(category => <li key={category}>{categoryName(category)}
          {category === 'minigames' && !miniGamesOnly && <strong> · {gameNames}</strong>}
        </li>)}</ul>
        {includeGames && <p>{t(
          '小游戏只清除本机的通关记录、成绩和续玩存档，包括与完整版共用的进度。收藏、设置、相册和独立存档会保留。',
          'Mini-game completion records, scores and saves will be cleared only on this device, including progress shared with full games. Favorites, settings, photos and separate saves are kept.',
        )}</p>}
      </>}
      <div className="progress-account-actions">
        <button type="button" className="subtle-button" ref={cancel} disabled={account.busy} onClick={closeConfirm}>{t('取消', 'Cancel')}</button>
        <button type="button" className={confirm === 'clear' ? 'subtle-button progress-account-delete' : 'primary-button'} disabled={blocked || (confirm === 'clear' ? !canClear : account.conflict)} onClick={() => void execute()}>
          {confirm === 'save' ? t('确认保存', 'Confirm save') : confirm === 'restore' ? t('确认恢复', 'Confirm restore') : t('确认清除', 'Confirm clear')}
        </button>
      </div>
    </section> : panel === 'overview' && !account.user ? <>
      <SignInForm account={account} locale={locale} dismiss={dismiss} />
      {account.ready && <div className="progress-account-links">
        <button type="button" data-account-action="clear-panel" disabled={blocked} onClick={showClearPanel}>{t('管理本机进度', 'Manage device progress')}<Icon name="next" size={15} /></button>
      </div>}
    </> : panel === 'overview' ? <>
      <section className="progress-account-backup">
        <h3>{t('账号备份', 'Account backup')}</h3>
        <p>{account.savedAt !== null
          ? t('上次保存 ', 'Last saved ') + new Date(account.savedAt).toLocaleString(locale === 'zh' ? 'zh-CN' : 'en', { dateStyle: 'medium', timeStyle: 'short' })
          : !account.ready ? t('正在读取备份…', 'Reading backup…') : t('这个账号还没有备份。', 'This account has no backup yet.')}</p>
        <div className="progress-account-actions">
          <button type="button" className="primary-button" disabled={blocked || account.conflict || !account.hasLocal}
            data-account-action="save" onClick={() => setConfirm('save')}>{t('保存进度', 'Save progress')}</button>
          <button type="button" className="subtle-button" disabled={blocked || account.conflict || !account.hasBackup}
            data-account-action="restore" onClick={() => setConfirm('restore')}>{t('恢复进度', 'Restore progress')}</button>
        </div>
        <div className="progress-auto-setting">
          <label>
            <input type="checkbox" role="switch" checked={account.autoSave} aria-describedby={autoSaveHint}
              disabled={blocked || (!account.autoSave && account.conflict)} onChange={event => account.setAutoSave(event.target.checked)} />
            <span>{t('自动保存', 'Auto-save')}</span>
          </label>
          <p id={autoSaveHint}>{t('把这台设备的进度备份到当前账号，之后有变化时自动更新。', 'Back up this device’s progress to your account and update the backup when progress changes.')}</p>
        </div>
      </section>
      <div className="progress-account-links">
        <button type="button" data-account-action="clear-panel" disabled={blocked} onClick={showClearPanel}>{t('按类别清除', 'Clear by category')}<Icon name="next" size={15} /></button>
        <button type="button" data-account-action="report-panel" disabled={blocked} onClick={() => setPanel('report')}>{t('反馈进度问题', 'Report a progress issue')}<Icon name="next" size={15} /></button>
      </div>
      <p className="progress-account-note">{import.meta.env.MODE === 'standalone'
        ? t('账号和备份保存在这台设备的应用中。卸载应用会一并清除。', 'Accounts and backups are stored in this app on this device. Uninstalling the app clears them.')
        : t('换设备时，请打开同一个游戏服务。退出账号后，本机进度仍会保留。', 'To recover on another device, open the same game server. Signing out keeps progress on this device.')}</p>
    </> : panel === 'clear' ? <section className="progress-account-manage">
      <div className="segmented progress-auth-switch" role="group" aria-label={t('清除范围', 'Clear scope')}>
        <button type="button" aria-pressed={!oneLevel} disabled={blocked} onClick={() => setOneLevel(false)}>{t('所有关卡', 'All levels')}</button>
        <button type="button" aria-pressed={oneLevel} disabled={blocked} onClick={() => {
          setOneLevel(true)
          setSelected(items => items.filter(supportsLevel))
          setGameIds([])
        }}>{t('指定关卡', 'One level')}</button>
      </div>
      {oneLevel && <LevelPicker levels={levels} locale={locale} value={levelId} onChange={setLevelId} disabled={blocked} />}
      <fieldset><legend>{t('选择要清除的进度', 'Choose progress to clear')}</legend>
        <div className="progress-category-list">{clearCategories.filter(key => !oneLevel || supportsLevel(key)).map(key =>
          <label key={key}><input type="checkbox" checked={selected.includes(key)} disabled={blocked}
            onChange={event => {
              if (key === 'minigames') setGameIds([])
              setSelected(event.target.checked ? [...selected, key] : selected.filter(item => item !== key))
            }} />{categoryName(key)}</label>)}</div>
      </fieldset>
      {includeGames && <MiniGamePicker locale={locale} selected={gameIds} onChange={setGameIds} disabled={blocked} />}
      <button type="button" className="subtle-button progress-account-delete" disabled={blocked || !canClear}
        data-account-action="clear" onClick={() => setConfirm('clear')}>{t('清除所选进度', 'Clear selected progress')}</button>
    </section> : <form className="settings-form progress-account-form" onSubmit={event => {
      event.preventDefault()
      if (!blocked && message.trim()) void account.report(reportType, message.trim())
    }}>
      <h3>{t('反馈进度问题', 'Report a progress issue')}</h3>
      {import.meta.env.MODE === 'standalone' && <p>{t('这份问题记录会保存在本机。', 'This issue report will be saved on this device.')}</p>}
      <label>{t('进度类别', 'Progress category')}<select value={reportType} disabled={blocked}
        onChange={event => setReportType(event.target.value as ProgressCategory)}>
        {progressCategories.map(key => <option key={key} value={key}>{categoryName(key)}</option>)}
      </select></label>
      <label>{t('发生了什么？', 'What happened?')}<textarea value={message} rows={3} maxLength={1000} required disabled={blocked}
        placeholder={t('昨天已通过的关卡，今天显示未完成。', 'A level I cleared yesterday is showing as unfinished.')}
        onChange={event => setMessage(event.target.value)} /></label>
      <button className="primary-button" type="submit" disabled={blocked || !message.trim()}>{t('提交反馈', 'Submit report')}</button>
    </form>}
  </div>
}

function AutoSaveToast({ notice, locale, dialog, open, conflict }: {
  notice: NonNullable<Account['autoSaveNotice']>; locale: Locale; dialog: RefObject<HTMLDialogElement | null>; open: boolean; conflict: boolean
}) {
  const [visible, setVisible] = useState(true)
  const [surface, setSurface] = useState<Element>(document.body)
  useLayoutEffect(() => {
    if (!visible) return
    const followSurface = () => setSurface((open && dialog.current) || document.fullscreenElement || document.body)
    followSurface()
    document.addEventListener('fullscreenchange', followSurface)
    return () => document.removeEventListener('fullscreenchange', followSurface)
  }, [open, dialog, visible])
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), notice.kind === 'saved' ? 2500 : 4500)
    return () => window.clearTimeout(timer)
  }, [notice.kind])
  return visible && createPortal(<div className="progress-autosave-toast" data-kind={notice.kind} data-testid="progress-autosave-toast" role="status">
    <span aria-hidden="true">{notice.kind === 'saved' ? '✓' : '!'}</span>
    {notice.kind === 'saved' ? tr(locale, '进度已自动保存', 'Progress auto-saved')
      : conflict ? tr(locale, '备份在别处更新，自动保存已暂停', 'Backup changed elsewhere. Auto-save paused.')
      : tr(locale, '自动保存未完成，请查看账号备份', 'Couldn’t auto-save. Check your account backup.')}
  </div>, surface)
}

export function ProgressAccount({ locale, levels, onOpen }: { locale: Locale; levels: readonly LevelOption[]; onOpen: () => void }) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const account = useProgressAccount()
  const [open, setOpen] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const titleId = useId()
  const shownResult = useRef(false)

  useEffect(() => {
    if (!shownResult.current && (account.notice === 'cleared' || account.notice === 'restored')) {
      shownResult.current = true
      setOpen(true)
    }
  }, [account.notice])

  useLayoutEffect(() => {
    const element = dialog.current
    if (!open || !element) return
    element.showModal()
    title.current?.focus({ preventScroll: true })
    return () => { element.close(); trigger.current?.focus({ preventScroll: true }) }
  }, [open])

  const error = account.error && (errors[account.error] ? tr(locale, ...errors[account.error]) : t('操作未完成，请稍后重试。', 'The action could not be completed. Please try again.'))
  const notice = account.notice && noticeText(locale, account.notice)
  const loadingAccount = !account.ready && !account.user && !error
  return <>
    <button ref={trigger} type="button" className="progress-account-trigger" data-testid="progress-account-trigger"
      aria-haspopup="dialog" title={t('账号与进度', 'Account and progress')}
      aria-label={account.user ? t('账号与进度，', 'Account and progress, ') + account.user : t('登录', 'Sign in')}
      onClick={() => { onOpen(); setOpen(true); void account.refresh() }}>
      <UserIcon /><span>{account.user ?? t('登录', 'Sign in')}</span>
    </button>
    {open && <dialog className="settings-dialog progress-account-dialog" ref={dialog} aria-labelledby={titleId} data-testid="progress-account-dialog"
      onCancel={event => { event.preventDefault(); setOpen(false) }}>
      <header className="settings-dialog-heading progress-account-heading">
        <UserIcon /><h2 id={titleId} ref={title} tabIndex={-1}>{t('账号与进度', 'Account and progress')}</h2>
        <button className="icon-button" type="button" aria-label={t('关闭', 'Close')} onClick={() => setOpen(false)}><Icon name="close" /></button>
      </header>
      <div className="settings-dialog-body progress-account-body">
        {!loadingAccount && <AccountProgress key={account.user ? 'user:' + account.user : 'guest'} account={account} levels={levels} locale={locale} dismiss={() => setOpen(false)} />}
        {error ? <div className="progress-account-feedback" role="alert"><p>{error}</p>
          {(account.conflict || !account.ready || account.error === 'account-changed' || account.error === 'unavailable') &&
            <button className="subtle-button" type="button" disabled={account.busy} onClick={() => void account.refresh()}>{t('刷新账号信息', 'Refresh account details')}</button>}
        </div> : notice ? <p className="progress-account-notice" role="status">{notice}</p>
          : loadingAccount && <p role="status">{t('正在读取账号…', 'Loading account…')}</p>}
      </div>
    </dialog>}
    {account.autoSaveNotice && <AutoSaveToast key={account.autoSaveNotice.id} notice={account.autoSaveNotice} locale={locale}
      dialog={dialog} open={open} conflict={account.conflict} />}
  </>
}
