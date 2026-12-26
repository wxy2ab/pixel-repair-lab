import { useCallback, useEffect, useState } from 'react'
import type { Locale } from '../../src/shared/types'
import { t, type RaceId, type Text } from '../../src/web/minigames/star-claw/types'
import { clock } from '../../src/web/minigames/star-claw/text'
import type { Report } from './chronicle'
import { belongs, under } from './expedition/run'
import { dateOf, kindOf, titleOf } from './names'
import { words, type PageProps } from './route'
import { Moving } from './Settings'
import { listReports, listSaves, MANUAL, removeSave, trouble, type Save, type Slot } from './store'
import { Button, Page, Panel, RaceMark, StarRow } from './ui'

const NAMES: Record<Slot, readonly [string, string]> = { 'auto:level': ['自动 · 战役', 'Auto · campaign'], 'auto:free': ['自动 · 自由对战', 'Auto · free battle'], 'auto:expedition': ['自动 · 远征', 'Auto · expedition'], 'manual-1': ['存档 1', 'Slot 1'], 'manual-2': ['存档 2', 'Slot 2'], 'manual-3': ['存档 3', 'Slot 3'], 'manual-4': ['存档 4', 'Slot 4'] }
/** The battle a running voyage is in the middle of. It goes with the voyage and not by itself, or a lost battle could be had again. */
const bound = (save: Save) => { const voyage = under(); return save.slot === 'auto:expedition' && !!voyage && belongs(voyage.run, save) }
/** What loading a battle would cost: there is one automatic save of each kind, and it goes to the battle that is played. */
export function rivalOf(save: Save, all: readonly Save[]): Text | null {
  const slot: Slot = `auto:${save.order.kind}`, rival = all.find(o => o.slot === slot)
  if (!rival || rival.slot === save.slot || rival.chronicle?.id === save.chronicle.id || trouble(rival)) return null
  // A battle of an earlier voyage does not save itself.
  if (save.order.kind === 'expedition') { const voyage = under(); if (!voyage || !belongs(voyage.run, { order: save.order, slot })) return null }
  return t(`自动存档里还有另一局：${titleOf(rival.order, 'zh')}，${clock(rival.face.time)}。读取后接着打，它就会被换掉。`, `The automatic save holds another battle: ${titleOf(rival.order, 'en')}, ${clock(rival.face.time)}. It is replaced as soon as this one goes on.`)
}
export function SaveList({ locale, saves, slots, onLoad, onPick, onRemove, warn = save => rivalOf(save, saves), verb, mark }: { locale: Locale; saves: readonly Save[]; slots?: readonly Slot[]; onLoad?: (save: Save) => void; onPick?: (slot: Slot) => void; onRemove?: (slot: Slot) => void; /** What has to be said before a save is loaded. */ warn?: (save: Save) => Text | null; verb?: string; mark?: string }) {
  const s = words(locale), [sure, setSure] = useState<Slot | null>(null), [risk, setRisk] = useState<{ slot: Slot; text: Text } | null>(null), rows = slots ?? (Object.keys(NAMES) as Slot[]).filter(slot => saves.some(save => save.slot === slot))
  if (!rows.length) return <p className="sl-empty">{s('还没有存档。战斗中每 20 秒自动保存一次。', 'No saved battles yet. Every battle saves itself each 20 seconds.')}</p>
  return <ul className="sl-saves">{rows.map(slot => {
    const save = saves.find(o => o.slot === slot), why = save && trouble(save), asked = sure === slot
    return <li key={slot} data-empty={!save || undefined}><small>{NAMES[slot][locale === 'zh' ? 0 : 1]}</small>
      {save ? <div>{why === 'broken' ? <b>{s('存档已损坏', 'This save is damaged')}</b> : <><b>{titleOf(save.order, locale)}</b><span><RaceMark race={save.face.races[0] as RaceId} size={16} />{Math.round(save.face.cores[0] * 100)}% · {save.face.heads[0]} <i>{s('对', 'v')}</i> <RaceMark race={save.face.races[1] as RaceId} size={16} />{Math.round(save.face.cores[1] * 100)}% · {save.face.heads[1]}</span></>}<em>{clock(save.face?.time ?? 0)} · {dateOf(save.at, locale)}{why === 'foreign' && s(' · 来自其他版本，无法读取', ' · from another version, cannot be loaded')}</em></div> : <div><em>{s('空', 'Empty')}</em></div>}
      {mark === slot && <strong role="status">{s('已保存', 'Saved')}</strong>}
      {onPick && <Button kind={asked ? 'risk' : 'plain'} onClick={() => { if (!save || asked) { onPick(slot); setSure(null) } else setSure(slot) }}>{asked ? s('覆盖？再点一次', 'Replace? Press again') : verb}</Button>}
      {onLoad && save && !why && <Button kind={risk?.slot === slot ? 'risk' : 'gold'} onClick={() => { const text = risk?.slot === slot ? null : warn(save); if (text) setRisk({ slot, text }); else onLoad(save) }}>{risk?.slot === slot ? s('照样读取', 'Load anyway') : s('读取', 'Load')}</Button>}
      {onRemove && save && (why || !bound(save)) && <Button kind={asked ? 'risk' : 'ghost'} onClick={() => { if (asked) { onRemove(slot); setSure(null) } else setSure(slot) }}>{asked ? s('确定删除？', 'Really delete?') : s('删除', 'Delete')}</Button>}
      {risk?.slot === slot && <p role="alert">{risk.text[locale]}</p>}
    </li> })}</ul>
}
export default function Saves({ locale, back, go, load }: PageProps) {
  const s = words(locale), [saves, setSaves] = useState<Save[] | null>(null), [reports, setReports] = useState<Report[]>([])
  const look = useCallback(() => { void listSaves().then(setSaves, () => setSaves([])); void listReports().then(setReports, () => {}) }, [])
  useEffect(look, [look])
  return <Page title={s('存档与战报', 'Saves and reports')} locale={locale} onBack={back}><div className="sl-two">
    <Panel title={s('战局存档', 'Saved battles')}>{saves && <SaveList locale={locale} saves={saves} slots={[...(['auto:level', 'auto:free', 'auto:expedition'] as const).filter(slot => saves.some(o => o.slot === slot)), ...MANUAL]} onLoad={load} onRemove={slot => { void removeSave(slot).then(look) }} />}</Panel>
    <Panel title={s('最近的战报', 'Recent reports')}>{!reports.length ? <p className="sl-empty">{s('打完一局，这里会留下完整战报。', 'Finish a battle and its report stays here.')}</p> : <ul className="sl-reports">{reports.map(report => <li key={report.id}><button type="button" data-won={report.won || undefined} onClick={() => go({ page: 'review', report, old: true })}><b>{report.won ? s('胜', 'Won') : s('负', 'Lost')}</b><span>{titleOf(report.order, locale)}<small>{kindOf(report.order, locale)} · {clock(report.time)} · {dateOf(report.at, locale)}</small></span>{report.stars && <StarRow n={report.stars} locale={locale} />}</button></li>)}</ul>}</Panel>
    <Moving locale={locale} onDone={look} /></div></Page>
}
