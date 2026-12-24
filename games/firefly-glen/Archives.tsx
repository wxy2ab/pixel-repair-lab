import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { chapterBy, freeSetup } from '../../src/web/minigames/firefly-glen/chapters'
import { createGlen, dayOf, hourOf, seasonOf, yearOf } from '../../src/web/minigames/firefly-glen/glen'
import { clock, download } from '../../src/web/minigames/firefly-glen/postcard'
import { fill, SEASONS, UI, type Locale } from '../../src/web/minigames/firefly-glen/words'
import { copySlot, currentWarning, deleteSlot, exportSlot, legacyAvailable, listSlots, mergeKept, readLegacy, renameSlot, restoreSlot, subscribeWarning, type Slot } from './archive'
import { MAX_FILE, unpack, type Bundle, type Snapshot } from './archiveFormat'
import './archive.css'

type Choice = { action: 'copy' | 'rename' | 'delete'; slot: Slot } |
  { action: 'import'; data: Bundle } |
  { action: 'legacy'; data: Awaited<ReturnType<typeof readLegacy>> }
type Props = { locale: Locale; onOpen(slot: Slot): void; onClose(): void }

function reason(message: string, locale: Locale) {
  const zh = locale === 'zh'
  switch (message) {
    case 'newer': return zh ? '有一份存档来自更新的版本。请用新版游戏读取。' : 'A save needs a newer version of the game.'
    case 'large': return zh ? '文件超过 24 MB，请检查是否选对了存档。' : 'This file exceeds 24 MB. Check the file you selected.'
    case 'temporary': return zh ? '存储空间不足或不可用。请在离开前导出存档。' : 'Storage is full or unavailable. Export your town before leaving.'
    case 'settings': return zh ? '偏好和星级暂时只保留到本次游玩结束。' : 'Settings and stars are available for this session only.'
    case 'fallback': return zh ? '数据库不可用，已改用浏览器本地存储，建议定期导出。' : 'Using limited browser storage. Export a copy now and then.'
    case 'annals': return zh ? '暂时无法读取旧年照。仍可导入小镇，原档会保留。' : 'Old portraits are unavailable. The original town will be kept.'
    case 'album': return zh ? '有些旧照片无法读取，已保留原相册。' : 'Some old photos could not be read. The original album is unchanged.'
    case 'delete': return zh ? '暂时无法删除，请稍后再试。' : 'Could not delete this save. Try again later.'
    default: return zh ? '有一份存档不完整或校验未通过。请尝试另一份备份。' : 'A save is incomplete or failed verification. Try a different backup.'
  }
}
export function StorageWarning({ locale }: Pick<Props, 'locale'>) {
  const problem = useSyncExternalStore(subscribeWarning, currentWarning)
  const [closed, close] = useState('')
  return problem && problem !== closed ? <div className="fg-storage-alert" role="status">
    {reason(problem, locale)}
    <button aria-label={locale === 'zh' ? '关闭存储提示' : 'Dismiss storage warning'} onClick={() => close(problem)}>×</button>
  </div> : null
}
const title = (s: Pick<Snapshot, 'name' | 'mode'>, locale: Locale) => s.name ||
  (locale === 'zh' ? { story: '六年绘本', endless: '无尽小镇', classic: '经典单章' } :
    { story: 'Storybook', endless: 'Endless town', classic: 'Classic chapter' })[s.mode]

function label(s: Pick<Snapshot, 'g' | 'mode'>, l: Locale) {
  const { g } = s, c = chapterBy(g.chapter), zh = l === 'zh'
  const place = c ? (zh ? '第 ' + c.n + ' 章 ' : 'Ch. ' + c.n + ' · ') + c.title[l] : fill(UI.yearN, l, { n: yearOf(g) })
  return [place, SEASONS[seasonOf(g)][l], fill(UI.day, l, { n: dayOf(g) }), clock(hourOf(g))].join(' · ')
}
function transfer(slot: Slot) {
  const blob = new Blob([exportSlot(slot)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  download(url, 'firefly-glen-' + slot.mode + '-' + slot.at + '.json')
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export function Archives({ locale: l, onOpen, onClose }: Props) {
  const zh = l === 'zh', t = (a: string, b: string) => zh ? a : b
  const [slots, setSlots] = useState<Slot[]>(), [choice, choose] = useState<Choice>(), [busy, working] = useState(false)
  const [settings, setSettings] = useState(false), [status, say] = useState(''), [name, setName] = useState('')
  const problem = useSyncExternalStore(subscribeWarning, currentWarning)
  const dialog = useRef<HTMLDialogElement>(null), file = useRef<HTMLInputElement>(null), heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    void listSlots().then(setSlots)
    return () => el.close()
  }, [])
  useEffect(() => {
    heading.current?.focus()
    setSettings(false)
    setName(choice && 'slot' in choice ? title(choice.slot, l) + (choice.action === 'copy' ? t(' · 备份', ' · Copy') : '') : '')
  }, [choice, l])
  const cancel = () => { if (!busy) { if (choice) { choose(undefined); say('') } else onClose() } }
  async function run(action: () => Promise<void>) {
    if (busy) return
    say(''); working(true)
    try { await action() }
    catch (error) { say(reason(choice?.action === 'delete' ? 'delete' : error instanceof Error ? error.message : 'damaged', l)) }
    finally { working(false) }
  }
  async function done(message: string) { setSlots(await listSlots()); choose(undefined); say(message) }
  async function saveCopy(data: Bundle) {
    await restoreSlot(data, settings)
    await done(t('已放进新档，原档仍在原处。', 'Saved a new copy. The original is unchanged.'))
  }
  const preview = choice?.action === 'import' || choice?.action === 'legacy' ? choice.data : null
  const prompt = choice?.action === 'delete' ? t('要和这座小镇告别吗？', 'Say goodbye to this town?') :
    choice?.action === 'copy' ? t('给备份取个名字', 'Name this backup') :
    choice?.action === 'rename' ? t('给小镇取名', 'Name this town') :
    choice?.action === 'import' ? t('已校验这份存档', 'Save verified') :
    choice?.action === 'legacy' ? t('从小游戏带回一座镇', 'Bring a town from the mini game') : t('小镇档案', 'Saved towns')
  return <dialog className="fg-archive" ref={dialog} aria-labelledby="fg-archive-title" onCancel={e => { e.preventDefault(); cancel() }}>
    <header>
      <h2 id="fg-archive-title" tabIndex={-1} ref={heading}>{prompt}</h2>
      <button type="button" className="fg-archive-close" aria-label={choice ? t('取消', 'Cancel') : t('关闭', 'Close')} disabled={busy} onClick={cancel}>{choice ? '‹' : '×'}</button>
    </header>
    <div className="fg-archive-pages" key={choice?.action ?? 'all'}>
      {status && <p className="fg-archive-message" role="status">{status}</p>}
      {problem === 'temporary' && <p className="fg-archive-message" role="alert">{reason(problem, l)}</p>}
      {!choice && <>
        <p>{t('每座小镇都会自动保存。想留下今天的模样，可以另存一份。', 'Each town saves automatically. Keep a separate copy to revisit today.')}</p>
        <div className="fg-archive-tools">
          <button disabled={busy} onClick={() => file.current?.click()}>{t('导入存档文件', 'Import save file')}</button>
          {legacyAvailable() && <button disabled={busy} onClick={() => void run(async () => choose({ action: 'legacy', data: await readLegacy() }))}>{t('导入小游戏存档', 'Import mini game')}</button>}
          <input hidden type="file" accept=".json,application/json" ref={file} onChange={e => {
            const selected = e.currentTarget.files?.[0]
            e.currentTarget.value = ''
            if (selected) void run(async () => {
              if (selected.size > MAX_FILE) throw Error('large')
              choose({ action: 'import', data: unpack(await selected.text()) })
            })
          }} />
        </div>
        {!slots?.length && <p className="fg-archive-empty">{slots ? t('第一阵风吹过，这里就会多一页。', 'Your first breeze will fill this page.') : t('正在翻找存档…', 'Looking for saved towns…')}</p>}
        {slots?.map(slot => {
          const { g } = slot, photos = slot.saves.readAlbum()
          return <article key={slot.id} data-slot={slot.mode}>
            <div className="fg-archive-row">
              {photos.length ? <img src={photos.at(-1)!.src} alt="" /> : <span className="fg-archive-season" data-season={seasonOf(g)}>{SEASONS[seasonOf(g)][l]}</span>}
              <div>
                <h3>{title(slot, l)}</h3>
                <p>{label(slot, l)}</p>
                <small>{slot.name && title({ ...slot, name: '' }, l) + '  ·  '}{new Date(slot.at).toLocaleString(zh ? 'zh-CN' : 'en', { dateStyle: 'medium', timeStyle: 'short' })}</small>
              </div>
              <button className="fg-archive-primary" onClick={() => onOpen(slot)}>{t('读取', 'Open')}</button>
            </div>
            <div className="fg-archive-actions">
              <button onClick={() => choose({ action: 'copy', slot })}>{t('另存备份', 'Save a copy')}</button>
              <button onClick={() => choose({ action: 'rename', slot })}>{t('改名', 'Rename')}</button>
              <button onClick={() => transfer(slot)}>{t('导出文件', 'Export file')}</button>
              <button className="fg-archive-danger" onClick={() => choose({ action: 'delete', slot })}>{t('删除', 'Delete')}</button>
            </div>
          </article>
        })}
        <p className="fg-archive-foot">{t('网页、离线版和不同设备之间，请用导出文件搬家。先前在小游戏里留下的镇子，可在同一浏览器和网址导入。', 'Use a file to move between devices, the website and the offline game. Mini game saves can be imported in the same browser on the original site.')}</p>
      </>}
      {choice && 'slot' in choice && <>
        <h3>{title(choice.slot, l)}</h3><p>{label(choice.slot, l)}</p>
        {choice.action === 'delete' ? <>
          <p>{t('镇志、居民、日常照片和年照将随这份存档一起删除。其他小镇和星级会保留。', 'This removes this town, its people, chronicle and both albums. Other towns and star records are kept.')}</p>
          <div className="fg-archive-tools">
            <button onClick={cancel}>{t('保留', 'Keep')}</button>
            <button onClick={() => transfer(choice.slot)}>{t('先导出文件', 'Export first')}</button>
            <button className="fg-archive-danger" disabled={busy} onClick={() => void run(async () => {
              await deleteSlot(choice.slot); await done(t('已删除这份存档。', 'Save deleted.'))
            })}>{t('确认删除', 'Confirm deletion')}</button>
          </div>
        </> : <form onSubmit={e => {
          e.preventDefault()
          void run(async () => {
            if (choice.action === 'copy') await copySlot(choice.slot, name)
            else await renameSlot(choice.slot, name)
            await done(choice.action === 'copy' ? t('已另存一份，可随时读取。', 'You can open your new copy at any time.') : t('已换上新名字。', 'Town renamed.'))
          })
        }}>
          <label>{t('名字', 'Name')}<input type="text" required maxLength={40} value={name} onChange={e => setName(e.target.value)} onFocus={e => e.currentTarget.select()} /></label>
          <button className="fg-archive-primary" disabled={busy || !name.trim()}>{choice.action === 'copy' ? t('另存新档', 'Save a new copy') : t('保存名字', 'Save name')}</button>
        </form>}
      </>}
      {preview && <>
        <p>{t('星级会取两边最好的成绩。原档、其他小镇和照片都会保留。', 'Keep the best stars from both copies. The originals and other towns stay as they are.')}</p>
        <label><input type="checkbox" checked={settings} onChange={e => setSettings(e.currentTarget.checked)} /> {t('也使用这份存档的速度、画质和自动跟随设置', 'Also use the saved speed, graphics and camera settings')}</label>
        {choice?.action === 'import' && <article>
          <h3>{title(choice.data, l)}</h3><p>{label(choice.data, l)}</p>
          <p>{t('居民', 'Residents')} {choice.data.g.folk.length} · {t('日常照片', 'Photos')} {choice.data.album.length} · {t('年照', 'Portraits')} {choice.data.views.length}</p>
          <button className="fg-archive-primary" disabled={busy} onClick={() => void run(() => saveCopy(choice.data))}>{t('确认导入新档', 'Import as a new save')}</button>
        </article>}
        {choice?.action === 'legacy' && <>
          <p>{t('从现有章节接着写故事。之前没有记录的选择将留白。旧相册共用的照片会随每份新档复制。', 'Continue the saved chapter without inventing earlier choices. Each copy gets its own version of the shared album.')}</p>
          {choice.data.errors.map((error, i) => <p key={i} role="alert">{reason(error, l)}</p>)}
          {choice.data.candidates.map(s => <article key={s.mode}>
            <h3>{title(s, l)}</h3><p>{label(s, l)}</p>
            <button className="fg-archive-primary" disabled={busy} onClick={() => void run(() => saveCopy({ ...s, kept: choice.data.kept }))}>{t('确认导入新档', 'Import as a new save')}</button>
          </article>)}
          {!choice.data.candidates.length && choice.data.album.length > 0 && <article>
            <h3>{t('日常相册', 'Photo album')} · {choice.data.album.length}</h3>
            <p>{t('没有找到可以接着玩的小镇。可以把这些照片带到一座新的无尽小镇。', 'No playable town was found. You can bring the photos into a new endless town.')}</p>
            <button disabled={busy} onClick={() => void run(() => saveCopy({
              g: createGlen(freeSetup(Math.floor(Math.random() * 1e6))), mode: 'endless',
              name: '', album: choice.data.album, views: [], kept: choice.data.kept,
            }))}>{t('新开小镇并带上相册', 'Start a town with this album')}</button>
          </article>}
          <button disabled={busy} onClick={() => void run(async () => { mergeKept(preview.kept, settings); await done(t('已合并星级记录。', 'Star records merged.')) })}>
            {t('只合并记录', 'Merge records only')} · ★ {Object.values(preview.kept.levels).reduce((sum, v) => sum + v.stars, 0)}
          </button>
        </>}
      </>}
    </div>
  </dialog>
}
