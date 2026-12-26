// The medals a battle has brought, for its report.
import type { Locale } from '../../../src/shared/types'
import '../honours.css'
import { words } from '../route'
import { askOf, medalOf, metalOf } from './deeds'
import { Medal, MedalInk } from './Medal'
import { SLOT_NAMES, rewardOf } from './wardrobe'

export function Medals({ ids, locale, onOpen }: { ids: readonly string[]; locale: Locale; /** Opens the page of achievements. */ onOpen?: () => void }) {
  const s = words(locale), all = ids.map(medalOf).filter(o => !!o)
  if (!all.length) return null
  return <section className="sh-won" aria-label={s('新获得的勋章', 'New medals')}>
    <MedalInk />
    <h2>{s(`新勋章 ${all.length} 枚`, all.length > 1 ? `${all.length} new medals` : 'A new medal')}{onOpen && <button type="button" onClick={onOpen}>{s('去成就档案', 'To the achievements')}</button>}</h2>
    <ul>{all.map(({ deed, tier }, n) => { const reward = rewardOf(`${deed.id}:${tier}`); return <li key={deed.id + tier} style={{ '--n': n } as React.CSSProperties}><Medal deed={deed} metal={metalOf(deed, tier)} size={64} /><div><b>{deed.name[locale]}</b><span>{askOf(deed, tier)[locale]}</span>{reward && <em>{s('可领取', 'Reward')}{s('：', ': ')}{SLOT_NAMES[reward.slot][locale]} · {reward.name[locale]}</em>}</div></li> })}</ul>
  </section>
}
