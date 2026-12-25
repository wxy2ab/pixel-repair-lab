import { useMemo, useState } from 'react'
import type { Locale } from '../../src/shared/types'
import type { Battle } from '../../src/web/minigames/horde-rush/engine'
import { Glyph } from '../../src/web/minigames/horde-rush/icons'
import type { LevelDef } from '../../src/web/minigames/horde-rush/levels'
import { Face, clock, placeOf } from '../../src/web/minigames/horde-rush/panels'
import { COUNTER } from '../../src/web/minigames/horde-rush/text'
import type { FoeKind } from '../../src/web/minigames/horde-rush/types'
import { UNITS } from '../../src/web/minigames/horde-rush/units'
import { upcomingOrders } from './campaign'
import { field, forecast, totals, type Arrival } from './intelligence'
import './scouting.css'

type Props = { lang: Locale; def: LevelDef; battle?: Battle }
const seconds = (n: number, zh: boolean) => (Math.round(n * 10) / 10) + (zh ? '秒' : 's')

function counter(def: LevelDef, kind: FoeKind, zh: boolean) {
  if (kind === 'grunt' && !def.open.includes('flame')) return zh ? '造兵营迎击大队，箭塔的射程要盖住同一段路。' : 'Meet the pack with barracks. Overlap arrow towers on the same stretch of road.'
  if (kind === 'bomber' && !def.open.includes('workshop')) return zh ? '让箭塔在桥头引爆炸药，兵营后撤，避免近身。' : 'Set off the powder at the bridge with arrows. Keep barracks farther back.'
  return COUNTER[kind][zh ? 'zh' : 'en']
}

/** The same order of battle is used before deployment and during a tactical pause. */
export function Scouting({ lang, def, battle }: Props) {
  const zh = lang === 'zh', next = battle?.wave ?? 0
  const remaining = !!def.loop || next < def.waves.length
  const [selection, select] = useState(remaining ? next : -1)
  const [gate, chooseGate] = useState(-1)
  const present = selection === -1
  const bounded = def.loop ? next + (battle ? 3 : 10) : def.waves.length
  const live = useMemo(() => battle && field(battle), [battle])
  const rows = useMemo(() => present && live ? [...live.active, ...live.waiting] :
    forecast(def, selection, battle?.map.gates.length), [def, battle, selection, live, present])
  const all = totals(rows)
  const group = gate === -1 ? rows : rows.filter(g => g.gate === gate)
  const summary = totals(group)
  const kinds = (Object.keys(summary.kinds) as FoeKind[]).sort((a, b) =>
    Number(group.some(g => g.kind === b && g.chief)) - Number(group.some(g => g.kind === a && g.chief)) || summary.kinds[b]! - summary.kinds[a]!)
  const orders = present ? [] : upcomingOrders(def, selection).filter(o => gate === -1 || o.gate === gate)
  const queued = !!battle?.unlimited && battle.queue.some(g => g.wave < next - 1)
  const until = (battle?.nextIn ?? def.prep) + (selection - next) * def.gap
  const name = (w: number) => zh ? '第 ' + (w + 1) + ' 波' : 'Wave ' + (w + 1)
  const gateName = (i: number) => battle && i >= battle.map.gates.length ? placeOf(battle, i)[lang] : (zh ? '入口 ' : 'Gate ') + (i + 1)
  const change = (i: number) => { chooseGate(-1); select(i) }
  const gateCount = Object.keys(all.gates).length
  const cover = { shields: zh ? '盾阵' : 'Shields', ward: zh ? '魔法护罩' : 'Ward', vehicle: zh ? '战车掩护' : 'Vehicle cover' }
  return <section className="hr-scout" aria-label={zh ? '敌情与策略' : 'Battle intelligence'}>
    <div className="hrs-nav">
      {battle && <button data-act="intel-field" aria-pressed={present} onClick={() => change(-1)}>{zh ? '场上' : 'In play'}</button>}
      {remaining && <>
        <button aria-pressed={selection === next} onClick={() => change(next)}>{battle ? zh ? '下一波' : 'Next' : zh ? '首波' : 'First'}</button>
        <select aria-label={zh ? '选择波次' : 'Select wave'} value={selection} onChange={e => change(Number(e.currentTarget.value))}>
          {present && <option value={-1} disabled>{zh ? '未来波次' : 'Upcoming'}</option>}
          {Array.from({ length: bounded - next }, (_, i) => next + i).map(w =>
            <option key={w} value={w}>{name(w)}{def.chief?.(w) ? ' ★' : ''}</option>)}
        </select>
        <button aria-label={zh ? '后一波' : 'Later wave'} disabled={selection + 1 >= bounded} onClick={() => change(present ? next : selection + 1)}>›</button>
      </>}
    </div>
    <div className="hrs-summary">
      <div><strong>{present ? zh ? '战场态势' : 'Live forces' : name(selection)}</strong>
        <span>{present && live ? (zh ? '在场 ' : 'Active ') + totals(live.active).count + (zh ? ' · 待入场 ' : ' · Queued ') + totals(live.waiting).count
          : queued ? zh ? '入口拥挤，疏通后出兵' : 'Waiting for gates to clear'
          : (zh ? '预计开波 ' : 'Due at ') + clock(Math.round((battle?.clock ?? 0) + until)) + ' · ' + (zh ? '还剩 ' : 'in ') + seconds(until, zh)}</span></div>
      <div><strong>{summary.count.toLocaleString('en')}</strong><span>{zh ? '地面 ' : 'Ground '}{summary.count - summary.air} · {zh ? '空中 ' : 'Air '}{summary.air}</span></div>
    </div>
    {!present && <small>{zh ? '按战场时间估算，提前叫兵会改变时刻。' : 'Battle clock estimate. Calling early changes the schedule.'}
      {battle && selection === next && !queued && battle.callBonus() > 0 && (zh ? ' 现在吹号角，全歼后可领 ' + battle.callBonus() + ' 金悬赏。' : ' Sound the horn now for a bounty of ' + battle.callBonus() + ' gold.')}</small>}
    {gateCount > 0 && <div className="hrs-gates">
      {gateCount > 1 && <button aria-pressed={gate < 0} onClick={() => chooseGate(-1)}>{zh ? '全部入口' : 'All gates'}</button>}
      {Object.entries(all.gates).map(([i, n]) => <button key={i} aria-pressed={gate === +i || gateCount === 1} onClick={() => chooseGate(+i)}>{gateName(+i)} · {n}</button>)}
    </div>}
    {orders.map((o, i) => <p className="hrs-orders" key={i}><b>{gateName(o.gate)} · +{seconds(o.at, zh)} · {o.name[lang]}</b> {o.counter[lang]}</p>)}
    {kinds.length === 0 && <p>{zh ? '暂无在场或等待入场的敌军。' : 'No enemies on the field or in the queue.'}</p>}
    <div className="hrs-list" key={selection + '/' + gate}>
      {kinds.map((kind, index) => {
        const d = UNITS[kind], troops = group.filter(g => g.kind === kind)
        const chief = troops.find(g => g.chief)?.chief
        const armour = [...new Set(troops.flatMap(g => g.cover ? [cover[g.cover]] : []))]
        return <details key={kind} open={index === 0}>
          <summary>{battle ? <Face name={kind}/> : <Glyph name={d.air ? 'wing' : d.big ? 'shield' : 'horde'} size={21} />}
            <strong>{chief ? chief.name[lang] : d.name[lang]}</strong>
            <span>{[d.air ? zh ? '空中' : 'Air' : '', ...armour].filter(Boolean).join(' · ')}</span>
            <b>×{summary.kinds[kind]}</b></summary>
          <div className="hrs-detail">
            <p>{d.about[lang]}</p>
            <p><b>{zh ? '应对 ' : 'Counter '}</b>{chief?.hint[lang] ?? counter(def, kind, zh)}</p>
            <div className="hrs-timing">{troops.map((g: Arrival, i) => <span key={i}>{present && name(g.wave) + ' · '}{gateName(g.gate)} · {
              g.at === undefined ? zh ? '在场' : 'Active' : present && g.at <= 0 ? zh ? '排队中' : 'Queued' : '+' + seconds(g.at, zh)} ×{g.count}</span>)}</div>
          </div>
        </details>
      })}
    </div>
    <small>{present ? zh ? '加号时间从现在算起，入口拥挤时会延迟。' : 'Delays are measured from now. Crowded gates slow arrivals.'
      : zh ? '加号时间从该波号角响起算起。点敌军名称查看特长与对策。' : 'Offsets start at the horn. Select a unit for traits and counters.'}</small>
    <details className="hrs-manual">
      <summary>{zh ? '出兵策略手册' : 'Deployment guide'}</summary>
      <p><b>{zh ? '集结 ' : 'Muster '}</b>{zh ? '兵营自动训练和派兵。把兵营放在道路一侧，留出集结空地。把塔的射程交叠在士兵接敌的位置。' : 'Camps train and dispatch troops automatically. Keep space to muster off the road and overlap tower fire where the lines meet.'}</p>
      <p><b>{zh ? '打法 ' : 'Tactics '}</b>{zh ? '点开兵营就能换。冲锋打得最远，也最费兵，大学的战术都用不上；守塔让士兵等在塔后，敌人过了塔才动手，少挨打。大学教会包抄和伏击后，成群的小兵、骑兵和盾阵从两侧卷，长枪兵、狂战士和巨怪放过去再从背后打。' : 'Open a camp to change them. A charge fights furthest out, costs the most and gains nothing from tactics; on hold your troops wait behind a tower for whoever comes past it, and take less harm. Once the university has taught them, flank crowds, riders and shield walls, and ambush pikemen, berserkers and giants from behind.'}</p>
      <p><b>{zh ? '号令 ' : 'Commands '}</b>{zh ? '集火让够得着的塔一起打一处，擂鼓让全军跑得更快、打得更狠，民团从地道钻出来堵缺口。每道号令用完都要歇，该用就用。' : 'Focus fire turns every tower in reach on one spot, war drums drive the whole army on, and militia climb out of a tunnel to plug a gap. Each needs a rest afterwards, so do not save them up.'}</p>
      <p><b>{zh ? '号角 ' : 'War horn '}</b>{zh ? '上一波倒下七成，号角才蓄足气。吹响后下一波马上进场，第二波起带着悬赏：倒计时每剩一秒值 ' + def.callRate + ' 金，最多算 40 秒，也不超过这一波自身赏金的四分之一。打完这一波才发，漏进来的不算。先检查漏敌和空中兵力。' : 'The horn has breath again once seven in ten of the last wave are down. Sound it and the next wave comes at once. From wave two on it carries a bounty of ' + def.callRate + ' gold for each second saved, up to 40 seconds and never more than a quarter of what the wave itself is worth. It is paid when that wave is beaten, less for those who got through. Check for leaks and flyers first.'}</p>
      <p><b>{zh ? '转防 ' : 'Reinforce '}</b>{zh ? '按入口核对敌军数量。拖动画面或点小地图转向最拥挤的入口，点地面调动英雄。空军会飞越城墙，沿直线冲向核心。' : 'Compare gate counts. Drag the view or use the minimap to find the busiest gate, then tap the ground to send your hero. Flyers cross walls and head straight for the core.'}</p>
    </details>
  </section>
}
