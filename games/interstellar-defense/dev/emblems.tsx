// Everything that can be earned, at the sizes it is shown in: 54 px in the list, 92 on the shift card, 112 beside a name, and as an outline as
// long as it is not earned. `?lang=en` for English, `?slot=badge,lamp` for some places only, `?big=letter-guests` for one picture or letter alone.
import { createRoot } from 'react-dom/client'
import type { Locale } from '../../../src/shared/types'
import { RACES } from '../../../src/web/minigames/interstellar-defense/content'
import { REWARDS, rewardById } from '../../../src/web/minigames/interstellar-defense/honours/rewards'
import { SHAPES, type Reward, type Slot } from '../../../src/web/minigames/interstellar-defense/honours/types'
import { Emblem, Keepsake, ShiftCard } from '../../../src/web/minigames/interstellar-defense/shell/emblems'
import '../../../src/web/minigames/interstellar-defense/interstellar.css'
import '../../../src/web/minigames/interstellar-defense/shell/shell.css'
import '../../../src/web/minigames/interstellar-defense/shell/honours.css'

const ask = new URLSearchParams(location.search), locale = (ask.get('lang') ?? 'zh') as Locale, zh = locale === 'zh', wanted = ask.get('slot')?.split(','), slots = (Object.keys(SHAPES) as Slot[]).filter(slot => !wanted || wanted.includes(slot))
/** The shapes that no reward uses yet, so that they are looked at as well. */
const spare = (slot: Slot): Reward[] => SHAPES[slot].filter(shape => !REWARDS.some(o => o.slot === slot && o.look.shape === shape)).map(shape => ({ id: `spare-${slot}-${shape}`, slot, name: { zh: shape, en: shape }, about: { zh: '', en: '' }, look: { shape, color: '#a9a287', second: '#6f7f9a' } }))
const numbers = [['63', '任务', 'Tasks'], ['148', '星', 'Stars'], ['57', '成就', 'Honours'], ['212', '守住的波数', 'Waves held']].map(([value, a, b]) => ({ value, label: zh ? a : b }))
const One = ({ reward }: { reward: Reward }) => <li style={{ display: 'grid', gridTemplateColumns: 'auto auto auto', alignItems: 'center', justifyItems: 'center', gap: '6px 10px', padding: 10, borderRadius: 14, background: '#10183a' }}><Emblem reward={reward} size={112} /><div><Emblem reward={reward} size={54} /><Emblem reward={reward} size={40} /></div><div><Emblem reward={reward} size={92} dim /></div><small style={{ gridColumn: '1 / -1' }}>{reward.name[locale]}</small></li>
function Page() {
  const big = ask.get('big')
  if (big) return <main className="interstellar fl-page"><div style={{ width: 'min(520px, 100%)', margin: '0 auto' }}><Keepsake reward={rewardById.get(big)!} locale={locale} /></div></main>
  return <main className="interstellar fl-page" lang={locale}>
    {!wanted && <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(340px, 100%), 430px))', gap: 16 }}>{RACES.map(({ id }, k) => <ShiftCard key={id} locale={locale} race={id} title={REWARDS.filter(o => o.slot === 'title')[k * 3 + 1]} badge={REWARDS.filter(o => o.slot === 'badge')[k * 4 + 2]} numbers={numbers} />)}<ShiftCard locale={locale} race="human" title={null} badge={null} numbers={numbers.map(o => ({ ...o, value: '0' }))} /></section>}
    {slots.map(slot => <section key={slot}><h2 style={{ margin: '10px 0' }}>{slot}</h2><ul style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 10 }}>{[...REWARDS.filter(o => o.slot === slot), ...spare(slot)].map(o => <One key={o.id} reward={o} />)}</ul></section>)}
    <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(330px, 100%), 1fr))', gap: 30, alignItems: 'center' }}>{REWARDS.filter(o => (o.slot === 'page' || o.slot === 'letter') && slots.includes(o.slot)).map(o => <Keepsake key={o.id} reward={o} locale={locale} />)}</section>
  </main>
}
createRoot(document.getElementById('root')!).render(<Page />)
