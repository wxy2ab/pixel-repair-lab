// Battles that have been put away, and the whole progress as a file: for another browser, another device, or the cupboard.
import { useEffect, useState } from 'react'
import { BANDS } from '../bands'
import { raceById } from '../content'
import { say } from '../desk'
import { Glyph, raceGlyph } from '../glyphs'
import { MAPS } from '../maps'
import { autoOf, battleIn, current, dropBattle, exportAll, HEAVIEST, importAll, lasting, listBackups, MANUAL, onShelf, openParcel, openShelf, ParcelError, restoreBackup, troubleOf, type Attic, type Parcel, type Save, type Slot } from '../store'
import { taskOf } from '../tasks'
import { clock } from '../text'
import { t } from '../types'
import type { Desk } from './App'
import { useBattles } from './hooks'
import { copy, Head, when } from './parts'

const SOURCE: Record<string, [zh: string, en: string]> = { auto: ['自动存档', 'Autosave'], endless: ['无尽守门', 'Endless watch'], ...Object.fromEntries(MANUAL.map((slot, k) => [slot, [`手动档 ${k + 1}`, `Slot ${k + 1}`]])) }
export const slotName = (slot: Slot, locale: 'zh' | 'en') => SOURCE[slot][locale === 'zh' ? 0 : 1]
export const nameOf = ({ face, shot: { plan } }: Save, locale: 'zh' | 'en') => face.task ? taskOf(face.task).name[locale] : (face.purpose === 'endless' ? plan.endless?.shift ? locale === 'zh' ? `轮值第 ${plan.endless.shift} 轮` : `Night rota, round ${plan.endless.shift}` : locale === 'zh' ? '无尽守门' : 'Endless watch' : locale === 'zh' ? '自由对战' : 'Free battle') + ((band => band ? ' · ' + band.name[locale] : '')(BANDS.find(b => b.id === (plan.free ?? plan.endless)?.band)))
/** A battle in one card: whose, where, how long, and how it stands. */
export function SaveCard({ save, locale, children }: { save: Save; locale: 'zh' | 'en'; children?: React.ReactNode }) {
  const s = say(locale), { face } = save, [a, b] = face.races.map(id => raceById.get(id)!), left = (k: 0 | 1) => Math.round(face.cores[k] * 100) + '%', { hold } = save.shot.plan.config
  return <article className="fl-save"><header><b>{nameOf(save, locale)}</b><small>{slotName(save.slot, locale)} · {when(save.at, locale)}</small></header>
    <p><Glyph name={raceGlyph(a.id)} size={17} />{a.name[locale]}<i>{s('对', 'against')}</i><Glyph name={raceGlyph(b.id)} size={17} />{b.name[locale]}<span>{MAPS.find(m => m.id === face.map)?.name[locale]}</span></p>
    <p><Glyph name="hourglass" size={16} />{clock(face.seconds)}{hold && !Number.isNaN(hold) ? ` / ${clock(hold)}` : ''}<span>{s(`核心 ${left(0)} 对 ${left(1)}`, `Cores ${left(0)} to ${left(1)}`)}</span><span>{s(`兵 ${face.heads[0]} 对 ${face.heads[1]}`, `Troops ${face.heads[0]} to ${face.heads[1]}`)}</span>{face.held !== undefined && <span>{s(`守住 ${face.held} 波`, `${face.held} waves held`)}</span>}</p>
    {children && <div className="df-ways">{children}</div>}</article>
}
/** What lies in the place where a battle is going to be stored by itself, said before it begins. */
export function Displaced({ locale, slot, framed = false }: { locale: 'zh' | 'en'; slot: Slot | null; /** Inside the hall, where no stored battle can be taken up. */ framed?: boolean }) {
  const s = say(locale), [save, setSave] = useState<Save | null>(null)
  useEffect(() => { let gone = false; if (slot) void battleIn(slot).then(there => { if (!gone) setSave(there && current(there) ? there : null) }); return () => { gone = true } }, [slot])
  if (!save) return null
  const name = nameOf(save, locale)
  return <p className="df-note df-warned">{framed ? s(`开战后，存着的「${name}」会被这一局顶替。想留着它，先到完整版里接着打，存到手动档`, `Once this battle begins it replaces the saved battle “${name}”. To keep that one, continue it in the full game first and save it in a slot of its own`)
    : s(`开战后，存着的「${name}」会被这一局顶替。想留着它，先接着打那一局，存到手动档`, `Once this battle begins it replaces the saved battle “${name}”. To keep that one, continue it first and save it in a slot of its own`)}</p>
}
/** Why a stored battle does not go on, in one sentence. */
export const TROUBLE = { foreign: t('这一局是另一个版本存下的，规则变了，接不上了', 'This battle was saved by another version of the game. The rules have changed, so it cannot go on'), broken: t('这一局的数据坏了，接不上了', 'The data of this battle is damaged, so it cannot go on') }
export function Saves({ desk }: { desk: Desk }) {
  const { locale, go, resume } = desk, s = say(locale), saves = useBattles(), [attic, setAttic] = useState<Attic[]>([]), [lasts, setLasts] = useState(true), [gone, setGone] = useState<Slot | null>(null), [parcel, setParcel] = useState<{ parcel: Parcel; left: number } | null>(null), [word, setWord] = useState<{ good: boolean; text: string } | null>(null), [busy, setBusy] = useState(false), [broken, setBroken] = useState<readonly string[]>([]), [sure, setSure] = useState<Slot | null>(null)
  useEffect(() => { const look = () => { void listBackups().then(setAttic); void openShelf().then(o => setLasts(o.lasts && lasting())) }; look(); return onShelf(look) }, [])
  const tell = (good: boolean, text: string) => setWord({ good, text })
  /** What stands in the place where this battle will be stored by itself once it goes on: another battle, or the same one at another moment. */
  const inWay = (save: Save) => { const slot = autoOf(save.shot.plan); return slot === save.slot ? undefined : saves?.find(o => o.slot === slot && current(o) && o.seal !== save.seal) }
  const run = (save: Save) => { if (troubleOf(save)) { setBroken([...broken, save.seal]); return } if (inWay(save) && sure !== save.slot) { setSure(save.slot); return } resume(save) }
  const wrong = (save: Save) => !current(save) ? TROUBLE.foreign : broken.includes(save.seal) ? TROUBLE.broken : null
  const send = async () => {
    setBusy(true)
    let text: string
    try { text = await exportAll() } catch { setBusy(false); tell(false, UNREAD); return }
    const name = `interstellar-defense-${new Date().toISOString().slice(0, 10)}.idsave`, link = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 9000); setBusy(false); tell(true, s(`已导出 ${name}（${Math.max(1, Math.round(text.length / 1024))} KB）`, `Exported as ${name} (${Math.max(1, Math.round(text.length / 1024))} KB)`))
  }
  const UNREAD = s('有一部分存档读不出来，所以没有导出。刷新页面再试', 'Some of it could not be read, so nothing was exported. Reload the page and try again')
  const REFUSED: Record<ParcelError['why'], string> = { empty: s('这是个空文件', 'The file is empty'), foreign: s('这不是星际保卫战的存档', 'This is not a save of Interstellar Defense'), heavy: s('文件太大，不像是存档', 'The file is too large for a save'), damaged: s('文件损坏或被改动过，没有导入任何内容', 'The file is damaged or has been altered. Nothing was imported'), newer: s('这份存档来自更新的版本，请先更新游戏', 'This save comes from a newer version. Please update the game first') }
  const receive = async (text: string) => { setBusy(true); try { setParcel(await openParcel(text)); setWord(null) } catch (error) { setParcel(null); tell(false, error instanceof ParcelError ? REFUSED[error.why] : REFUSED.damaged) } setBusy(false) }
  const take = async (how: 'join' | 'replace') => { if (!parcel) return; setBusy(true); const done = await importAll(parcel.parcel, how), left = done?.left ?? 0; setBusy(false); if (done) { setParcel(null); tell(true, (how === 'join' ? s('合并好了：两边较好的成绩都留下了。原来的进度也备份了一份', 'Merged: the better result of both sides was kept, and the old progress has been backed up') : s('换成导入的进度了。原来的进度备份了一份', 'The imported progress is in place. The old one has been backed up')) + (left ? s(`。手动档满了，有 ${left} 个战局没放下，备份或文件里还有`, `. The slots are full: battles without a place: ${left}. They are still in the backup or in the file`) : '')) } else tell(false, s('这台设备没有足够的空间。没有改动任何内容', 'There is not enough room on this device. Nothing was changed')) }
  const free = MANUAL.length - (saves?.filter(o => o.slot.startsWith('manual')).length ?? 0)
  return <main className="interstellar fl-page fl-saves" data-testid="interstellar-saves"><Head title={s('存档', 'Saves')} sub={s('战斗每 30 秒自动存一次，离开时也会存。战斗中暂停后打开菜单，可以存进手动档', 'A battle is saved every 30 seconds and whenever you leave it. Pause a battle and open the menu to save it in a slot of its own')} back={{ label: s('首页', 'Title page'), go: () => go({ at: 'home' }) }} />
    {!lasts && <p className="df-note fl-alarm" role="alert">{s('这个浏览器不让网页长期存数据，或空间满了。现在的进度只保留到关掉页面为止，请导出一份', 'This browser does not let the page keep data, or it is full. Progress lasts only until this page is closed. Please export it')}</p>}
    <div className="fl-columns">
      <section><h2><Glyph name="hourglass" size={20} />{s('存着的战局', 'Saved battles')}<small>{s(`还有 ${free} 个空的手动档`, `Free slots: ${free}`)}</small></h2>
        {saves?.length === 0 && <p className="df-note">{s('还没有存着的战局', 'No saved battles yet')}</p>}
        {saves?.map(save => { const why = wrong(save), other = sure === save.slot && inWay(save); return <SaveCard key={save.slot} save={save} locale={locale}>{why ? <p className="fl-word">{why[locale]}</p> : <button type="button" className="df-go" onClick={() => run(save)}>{other ? s('确定接着打', 'Continue anyway') : s('接着打', 'Continue')}</button>}
          {gone === save.slot ? <button type="button" className="df-plain fl-danger" onClick={() => { setGone(null); void dropBattle(save.slot) }}>{s('确定删掉', 'Yes, delete it')}</button> : <button type="button" className="df-plain" onClick={() => setGone(save.slot)}>{s('删除', 'Delete')}</button>}
          {other && <p className="fl-word">{other.shot.id === save.shot.id ? s(`自动存档里是同一局打到 ${clock(other.face.seconds)} 的进度，会被这一份顶替。再按一次确定`, `The autosave holds the same battle at ${clock(other.face.seconds)}, and this one takes its place. Press again to go ahead`) : s(`自动存档里的「${nameOf(other, 'zh')}」会被这一局顶替。再按一次确定`, `The autosave “${nameOf(other, 'en')}” is replaced by this battle. Press again to go ahead`)}</p>}</SaveCard> })}</section>
      <section><h2><Glyph name="cargo" size={20} />{s('带走进度', 'Take it with you')}</h2>
        <p className="df-note">{s('网页版、离线文件和不同的浏览器各存各的，互相看不到。要换地方玩，就在这里导出，再到那边导入。文件只存在你的设备上，不会上传', 'The web page, the offline file and every browser keep their own progress and cannot see each other’s. To play elsewhere, export it here and import it there. The file stays on your device and is never uploaded')}</p>
        <div className="df-ways"><button type="button" className="df-go" disabled={busy} onClick={() => void send()}>{s('导出存档文件', 'Export file')}</button><button type="button" className="df-plain" disabled={busy} onClick={() => void exportAll({ tapes: false }).then(copy).then(ok => tell(ok, ok ? s('存档文字复制好了（不含录像）', 'Copied as text, without replays') : s('没能写进剪贴板', 'It could not be copied')), () => tell(false, UNREAD))}>{s('复制成文字', 'Copy as text')}</button></div>
        <label className="fl-file"><input type="file" accept=".idsave,.txt,text/plain" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; if (file.size > HEAVIEST) { setParcel(null); tell(false, REFUSED.heavy) } else void file.text().then(receive, () => tell(false, REFUSED.damaged)) }} /><span><Glyph name="cargo" size={18} />{s('导入存档文件', 'Import file')}</span></label>
        <textarea className="fl-paste" rows={2} spellCheck={false} placeholder={s('或把存档文字粘贴到这里', 'Or paste the text of a save here')} aria-label={s('粘贴存档文字', 'Paste the text of a save')} onChange={event => { const { value } = event.target; if (value.trim().length > 40) { event.target.value = ''; void receive(value.trim()) } }}
          /* Whatever is pasted gets an answer, however short it is. */ onPaste={event => { const text = event.clipboardData.getData('text').trim(); if (text) { event.preventDefault(); void receive(text) } }} />
        {parcel && <div className="fl-parcel"><p><b>{s('找到一份存档', 'A save has been found')}</b>{when(parcel.parcel.at, locale)} · ★ {Object.values(parcel.parcel.shared.levels).reduce((sum, o) => sum + o.stars, 0)} · {s(`${parcel.parcel.battles.length} 个战局、${parcel.parcel.tapes.length} 份录像`, `Battles: ${parcel.parcel.battles.length}, replays: ${parcel.parcel.tapes.length}`)}{parcel.left > 0 && s(`。有 ${parcel.left} 项来自别的版本，读不了，会略过`, `. Left out because they come from another version: ${parcel.left}`)}</p>
          <div className="df-ways"><button type="button" className="df-go" disabled={busy} onClick={() => void take('join')}>{s('合并，取较好的', 'Merge, keep the better')}</button><button type="button" className="df-plain" disabled={busy} onClick={() => void take('replace')}>{s('整个换掉', 'Replace everything')}</button><button type="button" className="df-plain" onClick={() => setParcel(null)}>{s('不导入', 'Do not import')}</button></div></div>}
        {word && <p className="fl-word" role="status" data-good={word.good || undefined}>{word.text}</p>}
        {attic.length > 0 && <><h3>{s('自动备份', 'Backups')}</h3><ul className="fl-attic">{attic.map(o => <li key={o.at}><span>{when(o.at, locale)}{o.stars !== undefined && <small> · ★ {o.stars} · {s(`${o.battles} 个战局、${o.tapes} 份录像`, `Battles: ${o.battles}, replays: ${o.tapes}`)}</small>}</span><button type="button" className="df-plain" disabled={busy} onClick={() => { setBusy(true); void restoreBackup(o).then(done => { setBusy(false); tell(done, done ? s('已经恢复到这份备份', 'This backup has been restored') : s('没能恢复', 'It could not be restored')) }) }}>{s('恢复', 'Restore')}</button></li>)}</ul></>}
      </section>
    </div>
  </main>
}
