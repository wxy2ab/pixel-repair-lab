// Where the army gets dressed: a stage on one side, everything there is to wear on the other.
import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../../../src/shared/types'
import { Glyph } from '../../../src/web/minigames/star-claw/glyphs'
import { RACES } from '../../../src/web/minigames/star-claw/content'
import { readSave } from '../../../src/web/minigames/star-claw/save'
import type { RaceId } from '../../../src/web/minigames/star-claw/types'
import { useOptions } from '../options'
import { itemsOf, lookOf, PLAIN, wear, type Worn, worn } from '../regalia'
import { words } from '../route'
import { Button, RaceMark } from '../ui'
import { askOf, medalOf, type World } from './deeds'
import { EMBLEMS, type EmblemId } from './emblems'
import { Insignia } from './Insignia'
import type { Preview } from './preview'
import { itemById, RANKS, SLOT_NAMES, SLOTS, waiting, type Item, type Slot } from './wardrobe'

/** What has to be done for an item, in words. Hidden achievements stay hidden. */
export function sourceOf({ from }: Item, world: World, locale: Locale): string {
  const s = words(locale)
  if (from.startsWith('rank:')) return s(`军衔升到${RANKS[+from.slice(5)].name.zh}`, `Reach the rank of ${RANKS[+from.slice(5)].name.en}`)
  const { deed, tier } = medalOf(from)!
  return deed.hint && !(from in world.ledger.won) ? s('一项隐藏成就的奖励', 'Comes with a hidden achievement') : askOf(deed, tier)[locale]
}
const DEFAULTS: Record<Slot, readonly [zh: string, en: string]> = { paint: ['原色', 'Original'], beam: ['原色', 'Original'], ornament: ['不装饰', 'None'], flag: ['不挂旗', 'None'], emblem: ['不用徽记', 'None'], victory: ['不放特效', 'None'], frame: ['不用边框', 'None'], title: ['不用称号', 'None'] }
/** A small picture of an item, where a name alone says too little. */
function Swatch({ item, slot, locale }: { item: Item | null; slot: Slot; locale: Locale }) {
  if (slot === 'paint') return <i className="sh-chip" style={{ '--a': item?.paint ?? PLAIN.paint, '--b': item?.lamp ?? PLAIN.lamp } as React.CSSProperties} />
  if (slot === 'beam') return <i className="sh-ray" style={{ '--a': item?.beam ?? PLAIN.beam } as React.CSSProperties} />
  if (slot === 'emblem' && item) return <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={EMBLEMS[item.id.split('/')[1] as EmblemId].path} /></svg>
  if (slot === 'frame' && item) return <Insignia locale={locale} size={34} outfit={{ frame: item.id }} />
  return null
}
export function Outfit({ world, locale, onClaim }: { world: World; locale: Locale; onClaim: (items: readonly Item[]) => void }) {
  const s = words(locale), { calm } = useOptions(), canvas = useRef<HTMLCanvasElement>(null), stage = useRef<Preview | null>(null), [failed, setFailed] = useState(false), [ready, setReady] = useState(false)
  const [race, setRace] = useState<RaceId>(() => readSave().free.race), [slot, setSlot] = useState<Slot>('paint'), [on, setOn] = useState<Worn>(worn), [tried, setTried] = useState<Worn>({}), [playing, setPlaying] = useState(false)
  const got = new Set(world.ledger.got), open = new Set(waiting(world).map(o => o.id)), shown: Worn = { ...on, ...tried }, look = lookOf(shown), key = JSON.stringify(look), grip = useRef<number | null>(null)
  useEffect(() => {
    let made: Preview | null = null, gone = false
    void import('./preview').then(({ Preview }) => { if (gone) return; stage.current = made = new Preview(canvas.current!, calm); setReady(true) }).catch(() => setFailed(true))
    return () => { gone = true; made?.dispose(); stage.current = null; setReady(false) }
  }, [calm])
  useEffect(() => { if (ready) void stage.current?.show(race, JSON.parse(key)).catch(() => setFailed(true)) }, [ready, race, key])
  // What has just been fetched may have been put on right away.
  useEffect(() => { setOn(worn()) }, [world])
  const play = () => { const seconds = stage.current?.celebrate() ?? 0; if (!seconds) return; setPlaying(true); setTimeout(() => setPlaying(false), seconds * 1000) }
  const pick = (item: Item | null) => {
    const next = { ...tried }; delete next[slot]
    if (!item || got.has(item.id)) setOn(wear(slot, item?.id ?? null)); else next[slot] = item.id
    setTried(next); if (slot === 'victory' && item) setTimeout(play, 60)
  }
  const trial = tried[slot] ? itemById.get(tried[slot]) : undefined, title = shown.title ? itemById.get(shown.title) : undefined
  return <div className="sh-outfit">
    <section className="sh-stage">
      {failed ? <p className="sl-empty">{s('这台设备显示不了 3D 预览，衣装照样能换。', 'This device cannot show the 3D preview. Changing still works.')}</p>
        : <canvas ref={canvas} tabIndex={0} role="img" aria-label={s('军团预览，左右拖动或按左右键旋转', 'Preview of the legion. Drag sideways or use the arrow keys to turn it')} onPointerDown={event => { grip.current = event.clientX; event.currentTarget.setPointerCapture(event.pointerId) }} onPointerMove={event => { if (grip.current === null) return; stage.current?.turn((grip.current - event.clientX) * .008); grip.current = event.clientX }} onPointerUp={() => { grip.current = null }} onPointerCancel={() => { grip.current = null }}
          onKeyDown={event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); stage.current?.turn(event.key === 'ArrowLeft' ? -.16 : .16) } }} />}
      <div className="sh-badge"><Insignia locale={locale} outfit={shown} size={72} />{title && <b>{title.name[locale]}</b>}</div>
      <div className="sh-races" role="group" aria-label={s('用哪一族预览', 'Race in the preview')}>{RACES.map(o => <button type="button" key={o.id} aria-pressed={o.id === race} aria-label={o.name[locale]} title={o.name[locale]} onClick={() => setRace(o.id)}><RaceMark race={o.id} size={22} /></button>)}</div>
      {look.victory && !failed && <Button className="sh-play" glyph="play" disabled={playing} onClick={play}>{s('播放胜利特效', 'Play the victory show')}</Button>}
    </section>
    <section className="sh-closet">
      <div className="sh-slots" role="tablist" aria-label={s('装扮部位', 'Parts of the outfit')}>{SLOTS.map(id => { const mine = itemsOf(id), have = mine.filter(o => got.has(o.id)).length; return <button type="button" role="tab" key={id} aria-selected={id === slot} onClick={() => setSlot(id)}>{SLOT_NAMES[id][locale]}<small>{have}/{mine.length}</small>{mine.some(o => open.has(o.id)) && <i aria-label={s('有可领取的', 'Something to claim')} />}</button> })}</div>
      <ul className="sh-items" data-slot={slot}>{[null, ...itemsOf(slot)].map(item => {
        const id = item?.id ?? '', have = !item || got.has(id), due = open.has(id), wearing = (on[slot] ?? '') === id
        return <li key={id} data-have={have || undefined}><button type="button" aria-pressed={(shown[slot] ?? '') === id} onClick={() => pick(item)}>
          <Swatch item={item} slot={slot} locale={locale} /><span><b>{item?.name[locale] ?? s(...DEFAULTS[slot])}</b>{item && !have && <small>{sourceOf(item, world, locale)}</small>}</span>{wearing ? <em>{s('使用中', 'In use')}</em> : !have && !due && <Glyph name="lock" size={16} />}</button>
          {due && <Button onClick={() => onClaim([item!])}>{s('领取', 'Claim')}</Button>}</li>
      })}</ul>
      <p className="sh-note" role="status">{trial ? s(`正在试看「${trial.name.zh}」，领到以后才能带上战场。`, `Trying on “${trial.name.en}”. It can go to battle once you have it.`) : s('装扮只改变外观，不影响战斗。下一局开始时换上。', 'Looks only, no effect on battles. Changes show from the next battle on.')}</p>
    </section>
  </div>
}
