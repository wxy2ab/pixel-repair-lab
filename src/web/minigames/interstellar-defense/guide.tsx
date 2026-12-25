// The guide: every kind of soldier with its trick and its enemies, the wheel of who beats whom, buildings, places and rules.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Locale } from '../../../shared/types'
import { Icon } from '../../icons'
import { gist } from './base'
import { BUILD_NAMES } from './text'
import { DEARER, GEAR_DAMAGE, GEAR_HP, LEVEL_OUTPUT, MAX_LEVEL, RACES, researchById, RETOOL, UNITS, unitIndex } from './content'
import { BEATS, edge, rivals } from './counters'
import { WEAK } from './crowd'
import { hush, LEVELS, Pic, Price, Ranks, Rivals, Role, say, type Desk } from './desk'
import { buildGlyph, Glyph, KIND_GLYPH, klassGlyph, raceGlyph, siteGlyph, skyGlyph, type GlyphName } from './glyphs'
import { KLASSES, WHY } from './klass'
import { face } from './portraits'
import { SWEEP } from './radar'
import { GARRISON, SITE_COST, SITES } from './sites'
import { ARMORS, clock, FAMILIES, KINDS, PREY, REFUSED } from './text'
import { NEUTRAL, type Klass, type Owner, type Side, type UnitDef } from './types'

/** Damage a second against one target of average armour. */
const punch = (unit: UnitDef) => unit.arms.reduce((sum, arm) => sum + arm.damage * (arm.burst ?? 1) / arm.every, 0)
/** Everybody but the little ones, in the order they stand around the wheel: neighbours have something in common. */
const WHEEL: readonly Klass[] = ['shield', 'shooter', 'sniper', 'hunter', 'siege', 'burner', 'bomber', 'breaker', 'diver', 'armour', 'giant', 'air', 'control', 'support', 'summoner']
const members = new Map(WHEEL.map(klass => [klass, UNITS.flatMap((unit, k) => unit.klass === klass && unit.race !== 'neutral' && !unit.minor ? [k] : [])]))
/** How one kind does against another one on average, over everybody who belongs to it. */
export function standing(a: Klass, b: Klass) {
  const all = members.get(a)!.flatMap(x => members.get(b)!.filter(y => y !== x).map(y => edge(x, y)))
  return all.length ? all.reduce((sum, v) => sum + v, 0) / all.length : 0
}
/** Whom a kind beats and whom it fears, the clearest first. Only what has been measured is shown. */
export const links = (klass: Klass) => ({ good: WHEEL.filter(o => o !== klass && standing(klass, o) >= BEATS).sort((a, b) => standing(klass, b) - standing(klass, a)), bad: WHEEL.filter(o => o !== klass && standing(klass, o) <= -BEATS).sort((a, b) => standing(klass, a) - standing(klass, b)) })

function Wheel({ battle, side, locale, sheet }: Omit<Desk, 'glow'>) {
  const s = say(locale), { report } = battle.sides[side], [klass, setKlass] = useState<Klass>(() => { const seen = report?.seen[0]?.klass; return seen && seen !== 'small' ? seen : 'shield' }), { good, bad } = useMemo(() => links(klass), [klass])
  const at = (k: Klass) => { const turn = (WHEEL.indexOf(k) / WHEEL.length - .25) * Math.PI * 2; return [Math.cos(turn) * 41, Math.sin(turn) * 41] as const }, [x, y] = at(klass)
  /** From the one who wins to the one who loses, bent towards the middle and stopping short of both. */
  const arrow = (from: readonly [number, number], to: readonly [number, number]) => { const mid = [(from[0] + to[0]) * .22, (from[1] + to[1]) * .22], cut = (a: readonly number[], b: readonly number[], r: number) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) / d * r, a[1] + (b[1] - a[1]) / d * r] }, p = cut(from, mid, 9.5), q = cut(to, mid, 10.5); return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}Q${mid[0].toFixed(1)} ${mid[1].toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}` }
  const line = (list: readonly Klass[], won: boolean) => list.length > 0 && <div className="df-links" data-good={won || undefined}><h4>{won ? s('克制', 'Beats') : s('害怕', 'Fears')}</h4><ul>{list.map(o => <li key={o}><button type="button" onClick={() => setKlass(o)}><Glyph name={klassGlyph(o)} size={20} /><b>{KLASSES[o].name[locale]}</b></button><span>{(won ? WHY[klass]?.[o] : WHY[o]?.[klass])?.[locale] ?? KLASSES[o].tip[locale]}</span></li>)}</ul></div>
  return <section className="df-wheel-page"><div className="df-wheel" role="group" aria-label={s('克制关系', 'Who beats whom')}>
    <svg viewBox="-50 -50 100 100" aria-hidden="true" fill="none"><defs>{(['good', 'bad'] as const).map(id => <marker key={id} id={'df-tip-' + id} viewBox="0 0 8 8" refX="5" refY="4" markerWidth="4.6" markerHeight="4.6" orient="auto"><path className={'df-tip-' + id} d="M0 .6 7 4 0 7.400Z" /></marker>)}</defs>
      {good.map(o => <path key={o} className="df-way-good" d={arrow([x, y], at(o))} markerEnd="url(#df-tip-good)" />)}{bad.map(o => <path key={o} className="df-way-bad" d={arrow(at(o), [x, y])} markerEnd="url(#df-tip-bad)" />)}</svg>
    {WHEEL.map(o => { const [px, py] = at(o); return <button type="button" key={o} aria-pressed={o === klass} data-tie={good.includes(o) ? 'good' : bad.includes(o) ? 'bad' : undefined} style={hush({ '--x': 50 + px + '%', '--y': 50 + py + '%' })} onClick={() => setKlass(o)}><Glyph name={klassGlyph(o)} size={24} /><span>{KLASSES[o].name[locale]}</span></button> })}
  </div>
    <div className="df-kind"><h3><Glyph name={klassGlyph(klass)} size={24} />{KLASSES[klass].name[locale]}</h3><p>{KLASSES[klass].tip[locale]}</p>{line(good, true)}{line(bad, false)}
      <h4>{s('哪一族有', 'Who has them')}</h4><ul className="df-kin">{RACES.map(race => { const own = race.units.filter(unit => unit.klass === klass && !unit.minor), who = battle.sides.find(o => o.race === race); return own.length > 0 && <li key={race.id}><Glyph name={raceGlyph(race.id)} size={18} /><b>{race.name[locale]}</b>{own.map(unit => <span key={unit.id}>{who && <Pic sheet={sheet} id={face(who.side, unit.id)} fallback={klassGlyph(klass)} />}{unit.name[locale]}</span>)}</li> })}</ul></div>
  </section>
}

export type Page = 'units' | 'wheel' | 'builds' | 'sites' | 'rules'
export function Guide({ battle, side, locale, sheet, first = 'units', onClose }: Omit<Desk, 'glow'> & { first?: Page; onClose: () => void }) {
  const s = say(locale), dialog = useRef<HTMLDialogElement>(null), [who, setWho] = useState<Side>(side), [page, setPage] = useState<Page>(first)
  useEffect(() => { const node = dialog.current; node?.showModal(); return () => node?.close() }, [])
  const { race, done } = battle.sides[who], other = battle.sides[1 - who], tab = <T extends string | number>(value: T, now: T, name: string, set: (value: T) => void, own?: Side) => <button type="button" key={value} aria-pressed={now === value} data-side={own} onClick={() => set(value)}>{name}</button>
  const rank = (level: number) => s(`${level} 级`, `Lv ${level}`)
  const unitCard = (unit: UnitDef, owner: Owner) => {
    const reach = Math.max(...unit.arms.map(arm => arm.range)), type = unitIndex.get(unit.id)!, { good, bad } = rivals(type, other.race.id), learned = battle.drillOf(who, type)
    return <li key={unit.id}><Pic sheet={sheet} id={face(owner, unit.id)} fallback={klassGlyph(unit.klass)} /><div><p><b>{unit.name[locale]}</b><Role klass={unit.klass} locale={locale} /><span>{ARMORS[unit.armor][locale]} · {s('兵力 ', 'strength ')}{unit.power}</span></p><p>{unit.tip[locale]}</p>
      <small>{[s(`生命 ${Math.round(unit.hp)}`, `Health ${Math.round(unit.hp)}`), punch(unit) >= 1 && s(`每秒伤害 ${Math.round(punch(unit))}`, `damage ${Math.round(punch(unit))}/s`), reach > 0 && s(`射程 ${reach}`, `range ${reach}`), s(`速度 ${unit.speed}`, `speed ${unit.speed}`), s(`体重 ${unit.mass}`, `weight ${unit.mass}`), PREY[unit.arms[0].prey][locale]].filter(Boolean).join(' · ')}</small>
      {!unit.minor && <Ranks sheet={sheet} side={owner} id={unit.id} name={rank} />}
      {unit.skill.kind !== 'none' && <div className="df-trick"><b>{unit.skill.name[locale]}</b><ol start={0}>{unit.skill.gives.map((gives, k) => <li key={k} data-on={k <= learned || undefined}><i>{k ? s(`练兵 ${k} 级`, `Drill ${k}`) : s('天生就会', 'From the start')}</i>{gives[locale]}</li>)}</ol></div>}
      <Rivals units={good.slice(0, 4)} good sheet={sheet} side={other.side} locale={locale} /><Rivals units={bad.slice(0, 4)} good={false} sheet={sheet} side={other.side} locale={locale} /></div></li>
  }
  const gain = (values: readonly number[]) => Math.round((values[MAX_LEVEL - 1] - 1) * 100)
  return <dialog ref={dialog} className="df-guide" data-side={who} aria-label={s('图鉴', 'Guide')} onCancel={event => { event.preventDefault(); onClose() }} onKeyDown={event => event.stopPropagation()}>
    <header><h2>{s('图鉴', 'Guide')}</h2>
      <div className="df-tabs" role="group" aria-label={s('内容', 'Contents')}>{([['units', s('兵种', 'Troops')], ['wheel', s('克制', 'Counters')], ['builds', s('建筑', 'Buildings')], ['sites', s('资源点', 'Places')], ['rules', s('玩法', 'Rules')]] as const).map(([id, name]) => tab<Page>(id, page, name, setPage))}</div>
      {(page === 'units' || page === 'builds') && <div className="df-tabs" role="group" aria-label={s('阵营', 'Side')}>{([0, 1] as const).map(id => tab<Side>(id, who, (id === side ? s('我方 ', 'Yours: ') : s('敌方 ', 'Enemy: ')) + battle.sides[id].race.name[locale], setWho, id))}</div>}
      <button type="button" className="df-close" onClick={onClose} aria-label={s('关闭', 'Close')}><Icon name="close" size={20} /></button></header>
    <div className="df-guide-body" key={page}>
      {page === 'units' && <section><ul>{race.units.map(unit => unitCard(unit, who))}</ul></section>}
      {page === 'wheel' && <Wheel battle={battle} side={side} locale={locale} sheet={sheet} />}
      {page === 'builds' && (['camp', 'tower', 'hall'] as const).map(kind => <section key={kind}><h3><Glyph name={KIND_GLYPH[kind]} />{KINDS[kind][locale]}</h3><ul>{race.builds.filter(b => b.kind === kind).map(def => <li key={def.id}><Pic sheet={sheet} id={face(who, def.id)} fallback={buildGlyph(def)} /><div><p><b>{def.name[locale]}</b><Price value={def.cost} /></p><p>{def.tip[locale]}</p>
        <small>{[gist(def, locale), battle.lacks(def.role) ? REFUSED.closed[locale] : def.core > 1 && s(`核心 ${def.core} 级`, `Core level ${def.core}`), def.limit && (def.limit > 1 ? s(`最多 ${def.limit} 座`, `At most ${def.limit}`) : s('只能有一座', 'Only one'))].filter(Boolean).join(' · ')}</small>
        <Ranks sheet={sheet} side={who} id={def.id} name={kind === 'hall' ? level => BUILD_NAMES[level - 1][locale] : rank} />
        {def.crews && <ol className="df-crews">{def.crews.map(crew => <li key={crew.id}><b>{crew.name[locale]}</b> {crew.tip[locale]}</li>)}</ol>}
        {def.research && <ol>{def.research.map(id => { const r = researchById.get(id)!; return <li key={id} data-done={done.has(id) || undefined}><b>{r.name[locale]}</b> {r.tip[locale]}{r.core && <em>{s(`核心 ${r.core} 级`, `Core level ${r.core}`)}</em>}<Price value={r.cost} /></li> })}</ol>}</div></li>)}</ul></section>)}
      {page === 'sites' && (['resource', 'trait', 'buff', 'troops'] as const).map(family => <section key={family}><h3>{FAMILIES[family][locale]}</h3><ul>{SITES.filter(def => def.family === family).map(def => <li key={def.id}><Pic sheet={sheet} id={face(NEUTRAL, def.id, 2)} fallback={siteGlyph(def.id)} /><div><p><b>{def.name[locale]}</b></p><p>{def.tip[locale]}</p><Ranks sheet={sheet} side={NEUTRAL} id={def.id} levels={LEVELS} name={rank} />
        <ol>{def.gives.map((gives, k) => <li key={k}><b>{s(`${k + 1} 级`, `Level ${k + 1}`)}</b> {gives[locale]}{k > 0 && <Price value={SITE_COST[k - 1]} />}</li>)}</ol></div></li>)}</ul></section>)}
      {page === 'rules' && <section className="df-rules"><ul>{([
        ['swords', '主战场', 'The front', '兵营出的兵自动推进、自动开打，不理资源点。攻下敌方核心获胜。', 'Camp troops march and fight by themselves and ignore the places. Take the enemy core to win.'],
        ...battle.config.hold ? [['gate', '守星门', 'Hold the gate', `你这边的星门要充能 ${clock(battle.config.hold)}。核心撑到那时就赢，提前攻下敌方核心也算。`, `The gate on your side takes ${clock(battle.config.hold)} to charge. If your core lasts that long you win; taking the enemy core earlier counts as well.`]] : [],
        ['scale', '克制', 'Counters', '每类兵都有打得过的，也都有怕的。派对了兵，损失一份兵力能换掉对面三四份。「克制」那一页点一下就能看。', 'Every kind of soldier beats some and fears others. The right troops take three or four times the strength they lose. The Counters page shows it at a tap.'],
        ['radar', '雷达', 'Radar', `雷达每 ${SWEEP} 秒扫一圈，报告敌军有什么兵、哪种最伤你、该换什么来克。扫过之后弱点现形：克制敌人的兵每一击多打 ${Math.round((WEAK - 1) * 100)}%，打中会溅出金色火花。研发还能预测敌方兵营、照出隐身的敌人、锁定敌军最多的兵种。`, `A radar sweeps the field every ${SWEEP} s and reports what the enemy has, which of it hurts you most, and what answers it. Once it has looked, weak points show: whoever beats an enemy hits it ${Math.round((WEAK - 1) * 100)}% harder, and golden sparks fly. Research adds a forecast of the enemy camps, shows whoever sneaks about, and locks on to the enemy’s most common kind.`],
        ['swap', '换编制', 'Changing squads', `多数兵营有两种编制，新造的先派更克制敌军的那种。随时能换，不花晶矿。士兵换装要 ${RETOOL} 秒，这段时间不出兵。`, `Most camps have two squads to choose from, and a new one starts with whoever suits the enemy better. Changing costs no crystals, but the soldiers need ${RETOOL} s to change their gear, and nobody marches out meanwhile.`],
        ['flask', '练兵', 'Drills', '每种兵都有绝活，在它的兵营里练，最多三级。练成以后，场上的老兵也立刻学会。', 'Every kind of soldier has a trick, drilled in its own camp, up to three ranks. Once drilled, the veterans in the field know it at once.'],
        ['march', '撞击', 'Knocking about', '重的能撞飞轻的：被撞的人会腾空、翻滚、摔倒，爬起来之前打不了人。撞到人堆里会带倒一串，从桥边摔下去就回不来了。盾墙和巨兽推不动。', 'The heavy send the light flying: whoever is hit takes off, tumbles and cannot fight until he is back on his feet. He takes others down with him, and whoever goes over the edge is gone. Walls of shields and giants stay where they are.'],
        ['shield', '护盾和盾牌', 'Shields', '能量护盾罩住全身，不挨打几秒后慢慢回满。手里的盾只挡正面，挡够了会被打破；从背后、头顶来的挡不住。', 'A shield of energy covers the whole body and fills up again after a few quiet seconds. A shield in the hand only stops what comes from the front and breaks when it has had enough; nothing helps against blows from behind or above.'],
        ['flag', '争夺资源点', 'Taking a place', '清掉守军和炮塔，圈里只剩你的兵，约 8 秒占下。守军、驻军和派兵都用「兵力」计算，1 名步枪手算 3。', 'Clear guards and turrets, hold the ring alone for about 8 s. Guards, garrisons and expeditions count in strength; a trooper is 3.'],
        ['up', '升级', 'Upgrades', `兵营每升一级，出兵更快，士兵也换上新装备：4 级兵营的出兵速度是 1 级的 ${LEVEL_OUTPUT[3]} 倍，士兵生命 +${gain(GEAR_HP)}%、伤害 +${gain(GEAR_DAMAGE)}%。`, `Every level lets a camp send troops faster and in better gear: at level 4 it is ${LEVEL_OUTPUT[3]} times as fast as a new one, and its troops have ${gain(GEAR_HP)}% more health and ${gain(GEAR_DAMAGE)}% more damage.`],
        ['crystal', '造还是升', 'Build or upgrade', `同一种建筑抢的是同一批零件，每多一座贵 ${Math.round((DEARER - 1) * 100)}%。先造几座不同的兵营，再逐座升级，比一直造兵营强得多。`, `Buildings of one kind need the same parts, so each further one costs ${Math.round((DEARER - 1) * 100)}% more. Put up a few different camps, then raise them: that beats camp after camp by far.`],
        ['star', '主场', 'Home ground', '基地外有一圈光边，那是核心的护盾，圈里的士兵受伤更少。它开战时最强，越久越弱，恒星风暴一来就散。炮塔隔着半张地图也打得到前线，敌人越近打得越准。', 'The glowing rim around a base is the shield of its core: troops inside take less harm. It is strongest at the start, wears off by the minute and is gone soon after the star storm sets in. Towers reach the front across half the field and aim better the closer the enemy comes.'],
        ['camp', '驻守和专用部队', 'Garrisons and dedicated troops', `多余的兵会进驻资源点，敌人来抢时冲出来迎战，上限随等级升到 ${GARRISON.join('、')}。兵营和炮塔也能设成「争夺专用」：兵在基地待命，专等你派去抢点，也自动补驻军。`, `Spare troops move into your places and come out when attacked; the limit grows with the level: ${GARRISON.join(', ')}. Camps and towers can also be set to “Places only”: their troops wait in the base until you send them, and refill garrisons.`],
        ...[...new Set(battle.sides.map(own => own.race))].map(({ id, name, gift }) => [raceGlyph(id), `${name.zh}：${gift.name.zh}`, `${name.en}: ${gift.name.en}`, gift.tip.zh + '。', gift.tip.en + '.']),
        ['eye', '换个角度看', 'Another view', '「视角」可以跟着前线、跟着主力，或自由转动。「飞行观察」让侦察机飞遍整个战场再归位，战斗照常进行。', 'With “View” you stay with the front, follow a soldier or look around freely. “Fly over” sends a drone across the whole field and home again while the battle goes on.'],
        ...battle.sky.def ? [[skyGlyph(battle.sky.def.id), battle.sky.def.name.zh, battle.sky.def.name.en, battle.sky.def.tip.zh + '。', battle.sky.def.tip.en + '.']] : [],
        ...battle.config.calm ? [] : [['clock', '恒星风暴', 'Star storm', `${clock(battle.sky.storm)} 起建筑越来越脆，${clock(battle.sky.burning)} 起双方核心都被灼烧，战线靠后的一方烧得更快。`, `From ${clock(battle.sky.storm)} buildings grow brittle; from ${clock(battle.sky.burning)} both cores burn, faster for whoever was pushed back.`]],
      ] as [GlyphName, string, string, string, string][]).map(([glyph, zh, en, zhText, enText]) => <li key={en}><i className="df-pic"><Glyph name={glyph} size={28} /></i><div><p><b>{s(zh, en)}</b></p><p>{s(zhText, enText)}</p></div></li>)}</ul>
        <h3>{s('快捷键', 'Keys')}</h3><p className="df-keys">{s('空格 暂停 · B 建造 · R 雷达报告 · 1–4 战术 · F 速度 · G 全部托管 · C 图鉴 · V 切换视角 · O 飞行观察 · 滚轮缩放 · 拖动移动画面 · 右键拖动或 Q、E 转动 · Esc 关闭', 'Space pause · B build · R radar report · 1–4 tactics · F speed · G aide · C guide · V next view · O fly over · wheel zooms · drag moves the view · right button or Q, E turn it · Esc closes')}</p></section>}
    </div>
  </dialog>
}
