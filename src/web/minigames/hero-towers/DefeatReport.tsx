// After a lost battle: who got through the gate, what would have stopped them, and what the player still has in hand.
import type { Locale } from '../../../shared/types'
import { ENEMIES } from './enemies'
import type { Engine } from './engine'
import { DemandTag } from './Forecast'
import { GameIcon } from './icons'
import { answers } from './outlook'
import { RivalFace } from './RivalPanels'
import { RIVAL_FILES, type RivalKind } from './rivals'
import { DEMANDS, demandOf, fuses, type Demand } from './threat'
import { TOWERS } from './towers'
import { tx, type Text, type TowerKind } from './types'
import { WonderIcon } from './WonderPanel'
import { FAMILY_ICON } from './wonders'

type Cause = Demand | 'plain' | 'boss'
const ADVICE: Record<Cause, Text> = {
  air: tx('城门大多丢给了空中单位。能对空的塔要建在它们飞得久的地方，比如靠近城门的弯道，英雄也留在那里补箭。',
    'Flyers did most of the damage. Put towers that hit air where the flight path is longest, such as the bends near the gate, and keep the hero there.'),
  armor: tx('城门大多丢给了重甲。箭矢和炮弹打不动它们，要有魔法塔，或者能穿甲的重弩。',
    'Armored foes did most of the damage. Arrows and shells barely scratch them: bring magic, or a ballista that pierces plate.'),
  magic: tx('城门大多丢给了不怕魔法的敌人。多建箭塔和炮塔，别把金币都押在法术上。',
    'Magic-proof foes did most of the damage. Build arrows and cannons, and do not stake all your gold on spells.'),
  both: tx('泥怪和火怪合体成了熔岩兽，物理和魔法都打不疼它。在它们碰面前用炮火清掉，或用兵营把它们隔开。',
    'Mudlings and emberlings fused into brutes that shrug off everything. Shell them before they meet, or hold them apart with soldiers.'),
  boss: tx('首领冲进了城门。它蓄力时打够伤害能打断招式，把英雄技能和工事留到它进场。',
    'A boss reached the gate. Enough damage during its windup breaks the blow. Save the hero’s skills and your walls for its entrance.'),
  plain: tx('冲进来的多是普通步兵，是火力不够密。先把路口的塔升上去，再用溅射清人群。',
    'Plain infantry got through: there was not enough fire on the road. Upgrade the towers at the bends first, then add splash.'),
}

export function DefeatReport({ engine, locale, stars, lower }: { engine: Engine; locale: Locale; stars: number; lower: boolean }) {
  const zh = locale === 'zh'
  const rows = [...engine.leaks].map(([kind, row]) => ({ kind, ...row })).sort((a, b) => b.lives - a.lives)
  if (!rows.length) return null
  const cost = new Map<Cause, number>(), pairs = fuses(engine.def.waves)
  for (const { kind, lives } of rows) {
    const demand = demandOf(kind, pairs)
    const cause: Cause = demand === 'air' ? 'air' : ENEMIES[kind].boss ? 'boss' : demand ?? 'plain'
    cost.set(cause, (cost.get(cause) ?? 0) + lives)
  }
  const [cause] = [...cost].sort((a, b) => b[1] - a[1])[0]
  // Towers that would have answered: the ones that stood there, and the ones this battle never saw.
  const built = new Set(engine.towers.flatMap(t => (t ? [t.kind] : [])))
  const demand = DEMANDS.find(d => d === cause)
  const help = demand ? engine.def.towers.filter(kind => answers(kind, demand)) : []
  const groups = [
    { name: zh ? '建过的对策塔' : 'Answers you built', kinds: help.filter(kind => built.has(kind)) },
    { name: zh ? '还能建的对策塔' : 'Answers you could add', kinds: help.filter(kind => !built.has(kind)) },
  ]
  // The worst match-ups of the battle: tower fire that a rival's trick swallowed. Small sums are not worth a line.
  const swallowed = [...engine.arts.wasted].filter(([, amount]) => amount >= 400).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([key, amount]) => {
    const [tower, rival] = key.split(':') as [TowerKind, RivalKind]
    return { tower, rival, amount: Math.round(amount / 10) * 10, instead: RIVAL_FILES[rival].answers.filter(kind => engine.def.towers.includes(kind)).slice(0, 4) }
  })
  const spare = [
    stars > 0 && (zh ? `星辉工坊还有 ${stars} 颗星没用` : `${stars} workshop stars are still unspent`),
    engine.hero.points > 0 && (zh ? `英雄还有 ${engine.hero.points} 点技能点没用` : `the hero has ${engine.hero.points} unspent skill points`),
    engine.gold >= 200 && (zh ? `最后剩下 ${Math.floor(engine.gold)} 金币没花` : `${Math.floor(engine.gold)} gold was left at the end`),
  ].filter(v => v !== false)
  const listed = zh ? spare.join('，') : new Intl.ListFormat('en').format(spare)
  const unused = listed && listed[0].toUpperCase() + listed.slice(1) + (zh ? '。' : '. ')
  // A map's own help that was never asked for is the cheapest thing to try next.
  const missed = engine.wonder && engine.wonder.spots.every(s => s.used.every(n => !n)) ? engine.wonder.def : undefined
  return <div className="ht-report">
    <div className="ht-report-leaks"><span>{zh ? '冲进城门的敌人' : 'Through the gate'}</span>
      {rows.slice(0, 5).map(row => <span key={row.kind} className="ht-chip" data-boss={ENEMIES[row.kind].boss ? true : undefined}>
        {ENEMIES[row.kind].name[locale]}<b>×{row.count}</b><DemandTag demand={demandOf(row.kind, pairs)} locale={locale} />
        <i>−{row.lives}<GameIcon name="heart" size={12} /></i></span>)}
    </div>
    <p>{ADVICE[cause][locale]}</p>
    {swallowed.map(({ tower, rival, amount, instead }) => <p key={tower + rival} className="ht-report-rival"><RivalFace kind={rival} size={34} />
      <span>{zh ? <>{TOWERS[tower].name.zh}有 <b>{amount.toLocaleString('zh-CN')}</b> 点伤害被{ENEMIES[rival].name.zh}的「{RIVAL_FILES[rival].art.zh}」吃掉了。</>
        : <>{ENEMIES[rival].name.en} swallowed <b>{amount.toLocaleString('en-US')}</b> damage from {TOWERS[tower].name.en} ({RIVAL_FILES[rival].art.en}).</>}
        {' '}{instead.length ? (zh ? '下次试试' : 'Next time try ') + instead.map(kind => TOWERS[kind].name[locale]).join(zh ? '、' : ', ') + (zh ? '。' : '.') : RIVAL_FILES[rival].counter[locale]}</span></p>)}
    {missed && <p className="ht-report-rival ht-report-wonder" style={{ color: missed.color }}><WonderIcon path={missed.icon ?? FAMILY_ICON[missed.family]} size={28} />
      <span>{zh ? <>这一仗没用过本图的「<b>{missed.name.zh}</b>」。</> : <>This battle never used the <b>{missed.name.en}</b>. </>}{missed.how[locale]}</span></p>}
    {groups.map(g => g.kinds.length > 0 && <p key={g.name} className="ht-answers">{g.name}
      {g.kinds.slice(0, 8).map(kind => <span key={kind} style={{ color: TOWERS[kind].color }}>
        <GameIcon name={kind} size={16} />{TOWERS[kind].name[locale]}</span>)}</p>)}
    {(spare.length > 0 || lower) && <p>{unused}{lower && (zh ? '也可以先降一档难度练英雄。' : 'You can also train the hero one difficulty lower first.')}</p>}
  </div>
}
