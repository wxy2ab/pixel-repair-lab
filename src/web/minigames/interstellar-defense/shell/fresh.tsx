// What a battle has completed, on the card after it: every achievement with its reward, which can be collected right there.
import { useState } from 'react'
import type { Locale } from '../../../../shared/types'
import { say } from '../desk'
import { Glyph } from '../glyphs'
import { claim, has, rewardOf, wear, worn } from '../honours/laurels'
import { honourById } from '../honours/list'
import { changeLaurels, readLaurels } from '../honours/shelf'
import type { Slot } from '../honours/types'
import { readSave } from '../save'
import { Emblem } from './emblems'

/** What the places are called where something can be worn or kept. */
export const SLOT_NAMES: Record<Slot, [zh: string, en: string]> = {
  banner: ['指挥旗', 'Flag'], halo: ['核心光环', 'Ring around the core'], lamp: ['主灯', 'Lamp beside the core'], sweep: ['雷达扫描', 'Radar sweep'], paint: ['纪念涂装', 'Paint'],
  title: ['头衔', 'Title'], badge: ['徽章', 'Badge'], page: ['值夜簿插画', 'Picture in the shift book'], letter: ['来信', 'Letter'],
}
/** Pictures and letters are collected once and lie in the shift book; everything else can be put on. */
export const wearable = (slot: Slot) => slot !== 'page' && slot !== 'letter'

/** At most this many are shown one by one. */
const SHOWN = 4
export function Fresh({ ids, locale, onAll }: { ids: readonly string[]; locale: Locale; /** To the page where all of them are. */ onAll?: () => void }) {
  const s = say(locale), [laurels, setLaurels] = useState(readLaurels), list = ids.filter(id => honourById.has(id))
  if (!list.length) return null
  return <section className="fl-fresh"><h3><Glyph name="star" size={18} />{s(`新成就 ${list.length} 项`, list.length > 1 ? `${list.length} new honours` : 'A new honour')}</h3>
    <ul>{list.slice(0, SHOWN).map(id => {
      const { name } = honourById.get(id)!, reward = rewardOf(id), mine = has(laurels, reward.id), on = mine && wearable(reward.slot) && worn(laurels, reward.slot, reward.race)?.id === reward.id
      return <li key={id}><Emblem reward={reward} size={52} /><span><b>{name[locale]}</b><small>{SLOT_NAMES[reward.slot][locale === 'zh' ? 0 : 1]}{s('：', ': ')}{reward.name[locale]}</small></span>
        {!mine ? <button type="button" className="df-go" data-sign="claimed" onClick={() => { setLaurels(changeLaurels(old => claim(old, readSave().levels, id))) }}>{s('领取', 'Collect')}</button>
          : !wearable(reward.slot) ? <em>{s('已收进值夜簿', 'In the shift book')}</em>
            : on ? <em>{s('已佩戴', 'Worn')}</em> : <button type="button" className="df-plain" data-sign="on" onClick={() => { setLaurels(changeLaurels(old => wear(old, reward.id))) }}>{s('佩戴', 'Put on')}</button>}</li>
    })}</ul>
    {onAll && <button type="button" className="df-plain" onClick={onAll}>{list.length > SHOWN ? s(`还有 ${list.length - SHOWN} 项，去成就页看`, `${list.length - SHOWN} more on the page “Honours”`) : s('去成就页', 'To the honours')}</button>}
  </section>
}
