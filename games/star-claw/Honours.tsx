// The achievements: ranks, medals and what they bring, and the wardrobe of the army.
import { useEffect, useRef, useState } from 'react'
import { playGameSound } from '../../src/web/challengeSound'
import { Glyph } from '../../src/web/minigames/star-claw/glyphs'
import './honours.css'
import { askOf, DEEDS, GROUPS, medalId, MEDALS, medalOf, metalOf, numberOf, reached, type Deed, type GroupId, type World } from './honours/deeds'
import { Insignia } from './honours/Insignia'
import { refresh, writeLedger } from './honours/judge'
import { gradeName, Medal, MedalInk } from './honours/Medal'
import { Outfit } from './honours/Outfit'
import { ITEMS, meritOf, RANKS, rankOf, rewardOf, SLOT_NAMES, waiting, type Item } from './honours/wardrobe'
import { wear, worn } from './regalia'
import { words, type PageProps } from './route'
import { Button, Page, useTurns } from './ui'

const dayOf = (at: number, locale: PageProps['locale']) => new Date(at).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-GB', { year: 'numeric', month: 'numeric', day: 'numeric' })
/** How close the next medal of an achievement is, from 0 to 1. */
const near = (deed: Deed, world: World) => { const tier = reached(deed, world), goal = deed.goals[tier]; return goal === undefined ? 0 : Math.min(.999, deed.value(world) / goal) }
const inReach = (world: World) => DEEDS.filter(deed => !deed.hint && near(deed, world) > 0).sort((a, b) => near(b, world) - near(a, world)).slice(0, 5)
type Shelf = 'all' | GroupId
export default function Honours({ locale, back }: PageProps) {
  const s = words(locale), turns = useTurns(), [world, setWorld] = useState(() => refresh().world), [tab, setTab] = useState<'medals' | 'outfit'>('medals'), [shelf, setShelf] = useState<Shelf>('all'), [said, setSaid] = useState(''), top = useRef<HTMLDivElement>(null)
  const { won } = world.ledger, ready = waiting(world), merit = meritOf(world), rank = rankOf(merit), next = RANKS[rank + 1], count = Object.keys(won).filter(id => medalOf(id)).length
  // The logbook and the codex may have grown on another tab of the browser.
  useEffect(() => { const look = () => { if (!document.hidden) setWorld(refresh().world) }; document.addEventListener('visibilitychange', look); return () => document.removeEventListener('visibilitychange', look) }, [])
  const claim = (items: readonly Item[]) => {
    const fresh = refresh().world, take = items.filter(o => waiting(fresh).some(w => w.id === o.id))
    if (!take.length) return
    const ledger = { ...fresh.ledger, got: [...fresh.ledger.got, ...take.map(o => o.id)] }, before = worn(), put: Item[] = []
    writeLedger(ledger)
    // Whoever wears nothing yet puts the new thing on right away.
    for (const item of take) if (!before[item.slot] && !put.some(o => o.slot === item.slot)) { wear(item.slot, item.id); put.push(item) }
    setWorld({ ...fresh, ledger }); playGameSound('win')
    setSaid(take.length > 1 ? s(`领取了 ${take.length} 件奖励${put.length ? `，其中 ${put.length} 件已经换上` : ''}。`, `${take.length} rewards claimed${put.length ? `, ${put.length} of them put on` : ''}.`) : s(`领到${SLOT_NAMES[take[0].slot].zh}「${take[0].name.zh}」${put.length ? '，已经换上' : ''}。`, `You got: ${SLOT_NAMES[take[0].slot].en}, “${take[0].name.en}”${put.length ? '. It is on already' : ''}.`))
  }
  const open = (id: Shelf) => { setShelf(id); top.current?.scrollIntoView({ block: 'nearest' }) }
  // On small screens the kinds are a strip, and the one that is open has to be in sight there.
  useEffect(() => { const strip = top.current?.querySelector('nav'), here = strip?.querySelector<HTMLElement>('[aria-current]'); if (strip && here && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = here.offsetLeft - (strip.clientWidth - here.offsetWidth) / 2 }, [shelf, tab, turns])
  const row = (deed: Deed) => <Row key={deed.id} deed={deed} world={world} locale={locale} ready={ready} onClaim={claim} />
  const recent = Object.entries(won).sort((a, b) => b[1] - a[1]).map(([id]) => medalOf(id)).filter(o => !!o).filter((o, n, all) => !all.some((p, k) => p.deed === o.deed && (p.tier > o.tier || p.tier === o.tier && k < n))).slice(0, 8), chosen = GROUPS.find(o => o.id === shelf)
  return <Page title={s('成就档案', 'Achievements')} locale={locale} onBack={back} wide className="sh-page" tools={<div className="sh-tabs" role="tablist">{([['medals', '勋章', 'Medals'], ['outfit', '军容', 'Outfit']] as const).map(([id, zh, en]) => <button type="button" role="tab" key={id} aria-selected={tab === id} onClick={() => setTab(id)}>{s(zh, en)}</button>)}</div>}>
    <MedalInk />
    <section className="sh-rank">
      {tab === 'medals' && <Insignia locale={locale} size={88} />}
      <div><small>{s('军衔', 'Rank')}</small><b>{RANKS[rank].name[locale]}</b><p>{next ? s(`功勋 ${merit}，再得 ${next.merit - merit} 点升为${next.name.zh}`, `${merit} merit, ${next.merit - merit} more to become ${next.name.en}`) : s(`功勋 ${merit}，已是最高军衔`, `${merit} merit, the highest rank there is`)}</p>
        <i className="sh-bar" style={{ '--at': next ? (merit - RANKS[rank].merit) / (next.merit - RANKS[rank].merit) : 1 } as React.CSSProperties} /></div>
      <dl><div><dt>{s('勋章', 'Medals')}</dt><dd>{count}<small> / {MEDALS}</small></dd></div><div><dt>{s('装扮', 'Rewards')}</dt><dd>{world.ledger.got.length}<small> / {ITEMS.length}</small></dd></div></dl>
      {ready.length > 0 && <Button kind="gold" glyph="star" onClick={() => claim(ready)}>{s(`全部领取（${ready.length}）`, `Claim all (${ready.length})`)}</Button>}
    </section>
    <p className="sh-said" role="status">{said}</p>
    {tab === 'outfit' ? <Outfit world={world} locale={locale} onClaim={claim} /> : <div className="sh-hall" ref={top}>
      <nav aria-label={s('成就类别', 'Kinds of achievements')}>
        <button type="button" aria-current={shelf === 'all' || undefined} onClick={() => open('all')}><Glyph name="star" size={18} /><span>{s('总览', 'Overview')}</span><small>{count}/{MEDALS}</small><i className="sh-bar" style={{ '--at': count / MEDALS } as React.CSSProperties} /></button>
        {GROUPS.map(({ id, name, glyph }) => { const mine = DEEDS.filter(o => o.group === id), all = mine.reduce((sum, o) => sum + o.goals.length, 0), have = mine.reduce((sum, o) => sum + o.goals.filter((_, k) => medalId(o, k + 1) in won).length, 0)
          return <button type="button" key={id} aria-current={shelf === id || undefined} onClick={() => open(id)}><Glyph name={glyph} size={18} /><span>{name[locale]}</span>{ready.some(o => mine.some(d => o.from.startsWith(d.id + ':'))) && <u aria-label={s('有奖励可领', 'Rewards to claim')} />}<small>{have}/{all}</small><i className="sh-bar" style={{ '--at': have / all } as React.CSSProperties} /></button> })}
      </nav>
      <div className="sh-shelf">
        {chosen ? <><h2>{chosen.name[locale]}</h2><ul className="sh-list">{DEEDS.filter(o => o.group === chosen.id).map(row)}</ul></> : <>
          <h2>{s('最近获得', 'Latest medals')}</h2>
          {recent.length ? <ul className="sh-recent">{recent.map(({ deed, tier }) => <li key={deed.id + tier}><button type="button" onClick={() => open(deed.group)}><Medal deed={deed} metal={metalOf(deed, tier)} size={74} /><b>{deed.name[locale]}</b><small>{dayOf(won[medalId(deed, tier)], locale)}</small></button></li>)}</ul> : <p className="sl-empty">{s('还没有勋章。打完第一场胜仗，这里就会亮起来。', 'No medals yet. The first victory brings one.')}</p>}
          {ready.length > 0 && <><h2>{s('等你领取', 'Waiting for you')}</h2><ul className="sh-ready">{ready.map(o => <li key={o.id}><span><small>{SLOT_NAMES[o.slot][locale]}</small><b>{o.name[locale]}</b></span><Button onClick={() => claim([o])}>{s('领取', 'Claim')}</Button></li>)}</ul></>}
          {!count && <><h2>{s('先从这里开始', 'Where to begin')}</h2><ul className="sh-list">{DEEDS.filter(o => o.group === 'recruit').slice(0, 4).map(row)}</ul></>}
          {count > 0 && inReach(world).length > 0 && <><h2>{s('快要到手', 'Within reach')}</h2><ul className="sh-list">{inReach(world).map(row)}</ul></>}
        </>}
        <dl className="sh-legend"><div><dt><Glyph name="chief" size={16} />{s('亲自指挥', 'Your orders')}</dt><dd>{s('AI 全托管的时间不超过半场', 'The AI steward may have full command for no more than half of the battle')}</dd></div><div><dt><Glyph name="swords" size={16} />{s('强敌', 'Capable enemy')}</dt><dd>{s('中等以上的关卡、舰长以上的自由对战，或者同样水平的远征对手', 'Medium levels and up, Captain and up in free battles, or an expedition opponent of that kind')}</dd></div></dl>
      </div>
    </div>}
  </Page>
}

function Row({ deed, world, locale, ready, onClaim }: { deed: Deed; world: World; locale: PageProps['locale']; ready: readonly Item[]; onClaim: (items: readonly Item[]) => void }) {
  const s = words(locale), { won, got } = world.ledger, tiers = deed.goals.map((_, k) => k + 1), have = tiers.filter(k => medalId(deed, k) in won).length, aim = Math.min(have + 1, deed.goals.length), done = have === deed.goals.length, value = have === deed.goals.length ? deed.goals[have - 1] : deed.value(world), many = deed.goals.length > 1 || deed.goals[0] > 1
  // A hidden one keeps its name and its condition to itself.
  if (deed.hint && !have) return <li className="sh-row" data-secret><Medal deed={deed} next={metalOf(deed, 1)} /><div><h3>{s('？？？', '???')}</h3><p>{deed.hint[locale]}</p></div></li>
  const last = deed.goals[aim - 1], rewards = tiers.map(k => ({ k, item: rewardOf(medalId(deed, k)) })).filter((o): o is { k: number; item: Item } => !!o.item)
  return <li className="sh-row" data-done={done || undefined}>
    <Medal deed={deed} metal={have ? metalOf(deed, have) : undefined} next={metalOf(deed, 1)} title={have ? s(`${gradeName(deed, have, 'zh')}质勋章`, `${gradeName(deed, have, 'en')} medal`) : s('还没有获得', 'Not won yet')} />
    <div><h3>{deed.name[locale]}{deed.led && <span title={s('亲自指挥', 'Your orders')}><Glyph name="chief" size={15} /><em>{s('亲自指挥', 'Your orders')}</em></span>}{deed.tough && <span title={s('强敌', 'Capable enemy')}><Glyph name="swords" size={15} /><em>{s('强敌', 'Capable enemy')}</em></span>}</h3>
      <p>{askOf(deed, aim)[locale]}</p>
      {many && <div className="sh-way"><i className="sh-bar" style={{ '--at': Math.min(1, value / last) } as React.CSSProperties} /><small>{value > 0 || !deed.show ? numberOf(deed, value)[locale] : '—'} / {numberOf(deed, last)[locale]}</small></div>}
      {have > 0 && <small className="sh-when">{tiers.filter(k => k <= have).map(k => <span key={k}>{gradeName(deed, k, locale)} {dayOf(won[medalId(deed, k)], locale)}</span>)}</small>}
    </div>
    {rewards.length > 0 && <ul className="sh-gifts">{rewards.map(({ k, item }) => { const due = ready.some(o => o.id === item.id); return <li key={k} data-got={got.includes(item.id) || undefined}><span><small>{deed.goals.length > 1 ? gradeName(deed, k, locale) + ' · ' : ''}{SLOT_NAMES[item.slot][locale]}</small><b>{item.name[locale]}</b></span>{due ? <Button onClick={() => onClaim([item])}>{s('领取', 'Claim')}</Button> : got.includes(item.id) ? <em>{s('已领取', 'Yours')}</em> : <Glyph name="lock" size={16} />}</li> })}</ul>}
  </li>
}
