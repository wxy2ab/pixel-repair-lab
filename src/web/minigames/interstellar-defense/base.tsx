// The own base: what can be put up, what a building does and what it can become. A camp decides here whom it sends, and what
// its soldiers have learned.
import { useEffect, useState, type ReactNode } from 'react'
import type { Locale } from '../../../shared/types'
import { CORE_HP, CORE_INCOME, coreForLevel, CORE_ZONE, DOME_POWER, DOME_REACH, GEAR_DAMAGE, GEAR_HP, hallStage, LEVEL_HP, LEVEL_OUTPUT, MAX_CORE, MAX_RANK, outputOf, periodOf, researchById, RETOOL, sendsOf, squadPower, TOWER_POWER, unitById, unitIndex, UNITS } from './content'
import { RESERVE } from './contest'
import { rivals } from './counters'
import { Balance, Gains, hush, Pic, Price, Rivals, Role, say, Sheet, type Desk, type Gain } from './desk'
import type { Battle, Refusal, Struct } from './engine'
import { buildGlyph, Glyph, KIND_GLYPH, klassGlyph } from './glyphs'
import { Needed } from './mission'
import type { Spot } from './missions/kit'
import { coreModel, face, type Portraits } from './portraits'
import { castOf, dreads, favours, judge, starter } from './radar'
import { AIMS, KINDS, PREY, REFUSED } from './text'
import type { BuildDef, BuildKind, Crew, ResearchDef, Side } from './types'

/** Why a building cannot go up yet, in words that say what to do. */
export const hurdle = (def: BuildDef, why: Refusal, locale: Locale) => why === 'core' ? locale === 'zh' ? `核心 ${def.core} 级解锁` : `Needs core level ${def.core}` : REFUSED[why][locale]
/** Everybody a camp can send, by name. */
const troopsOf = (def: BuildDef, locale: Locale) => sendsOf(def).map(id => unitById.get(id)!.name[locale]).join(locale === 'zh' ? '、' : ', ')
export function gist(def: BuildDef, locale: Locale) {
  const s = say(locale)
  if (def.crews) return troopsOf(def, locale)
  return def.role === 'dome' ? s('挡炮弹，不开火', 'Stops shells, never fires') : def.gun ? AIMS[def.gun.aim][locale] : s(def.research!.length + ' 项研发', def.research!.length + ' projects')
}
let lastKind: BuildKind = 'camp'
export function BuildMenu({ battle, side, locale, sheet, glow, away, choice, onChoose, onAuto, onClose }: Desk & {
  away: boolean; choice: BuildDef | null; onChoose: (def: BuildDef | null) => void; onAuto: () => void; onClose: () => void
}) {
  const s = say(locale), own = battle.sides[side], offers = own.race.builds.filter(def => !battle.lacks(def.role)), kinds = (['camp', 'tower', 'hall'] as const).filter(k => offers.some(def => def.kind === k)), hinted = offers.find(def => glow('card:' + def.role))?.kind, [kind, setKind] = useState<BuildKind>(() => choice?.kind ?? hinted ?? (kinds.some(k => k === lastKind) ? lastKind : 'camp')), first = choice && starter(battle, side, choice)
  return <Sheet locale={locale} away={away} kind="build" title={s('建造', 'Build')} sub={choice ? undefined : s('选一座，再点基地圈里的空地', 'Pick one, then tap free ground in your base')} onClose={onClose}>
    <div className="df-tabs" role="tablist" hidden={kinds.length < 2}>{kinds.map(k => <button type="button" role="tab" key={k} aria-selected={kind === k} data-glow={kind !== k && hinted === k || undefined} onClick={() => { lastKind = k; setKind(k); onChoose(null) }}><Glyph name={KIND_GLYPH[k]} size={18} />{KINDS[k][locale]}</button>)}</div>
    <div className="df-cards" key={kind}>{offers.filter(def => def.kind === kind).map(def => {
      const why = battle.unlocked(side, def.id), price = battle.buildPrice(side, def), poor = own.gold < price, n = battle.count(side, def), fear = dreads(battle, side, def)
      return <button type="button" key={def.id} className="df-card" aria-pressed={choice === def} disabled={!!why} data-poor={poor || undefined} data-locked={why || undefined} data-glow={glow('card:' + def.role)} onClick={() => onChoose(choice === def ? null : def)}>
        <Pic sheet={sheet} id={face(side, def.id)} fallback={buildGlyph(def)} />
        <span className="df-card-text"><strong>{def.name[locale]}{n > 0 && <i>×{n}</i>}</strong><small>{def.tip[locale]}</small><small className="df-gist">{gist(def, locale)}</small></span>
        {why ? <span className="df-why"><Glyph name="lock" size={13} />{hurdle(def, why, locale)}</span> : <span className="df-cost"><Price value={price} short={poor} />{battle.wiser(side, def) ? <em>{s('升级更划算', 'Upgrade instead')}</em> : favours(battle, side, def) ? <em>{s('克制敌军', 'Beats them')}</em> : fear !== null && <em data-fear>{s('怕', 'Fears the ')}{UNITS[fear].name[locale]}</em>}</span>}
      </button>
    })}</div>
    {choice && <div className="df-placing"><p>{s(`点基地圈里的空地，放下${choice.name.zh}`, `Tap free ground to place the ${choice.name.en}`)}</p>
      <button type="button" className="df-go" data-glow={glow('auto')} disabled={own.gold < battle.buildPrice(side, choice)} onClick={onAuto}><Glyph name="wand" size={18} />{s('自动摆放', 'Place it for me')}</button>
      {first && <small><b>{s('先派', 'Starts with ')}{choice.crews![first.crew].name[locale]}</b>{first.against < 0 ? s('。', '. ') : s(`，打${UNITS[first.against].name.zh}：`, ` against the ${UNITS[first.against].name.en}. `)}{first.why[locale]}</small>}</div>}
  </Sheet>
}

/** What a squad consists of, in words. */
export const squadText = (crew: Crew, locale: Locale) => crew.troops.map(({ unit, count }) => { const { name } = unitById.get(unit)!; return locale === 'zh' ? `${count} 名${name.zh}` : `${count} × ${name.en}` }).join(locale === 'zh' ? '、' : ', ')
function gainsOf(battle: Battle, { def, level, max }: Struct, side: Side, locale: Locale): Gain[] {
  const s = say(locale), { mods } = battle.sides[side], gains: Gain[] = []
  if (!def) gains.push([s('晶矿/秒', 'Crystals/s'), CORE_INCOME[level - 1] * mods.income, CORE_INCOME[level] * mods.income], [s('基地圈（米）', 'Base (m)'), CORE_ZONE[level - 1], CORE_ZONE[level]])
  // At night all camps share the same hands: a better one has better gear, not more men.
  else if (def.crews) { if (!battle.config.endless) gains.push([s('兵力/分', 'Strength/min'), outputOf(def, level) * mods.muster * 60, outputOf(def, level + 1) * mods.muster * 60]) }
  else if (def.role === 'dome') gains.push([s('能挡的伤害', 'Stops'), DOME_POWER[level - 1] * mods.tower, DOME_POWER[level] * mods.tower], [s('半径（米）', 'Radius (m)'), DOME_REACH[level - 1], DOME_REACH[level]])
  else if (def.gun) { const power = (at: number) => def.gun!.damage * (def.gun!.burst ?? 1) / def.gun!.every * TOWER_POWER[at - 1] * mods.tower; gains.push([s('每秒伤害', 'Damage/s'), power(level), power(level + 1)]) }
  return [...gains, [s('耐久', 'Durability'), max, def ? def.hp * LEVEL_HP[level] * mods.build : CORE_HP[level]]]
}
/** The soldiers of a camp in the gear of the next level. */
function Outfit({ crew, level, side, sheet, locale }: { crew: Crew; level: number; side: Side; sheet: Portraits | null; locale: Locale }) {
  const s = say(locale), better = (values: readonly number[]) => Math.round((values[level] / values[level - 1] - 1) * 100)
  return <span className="df-crew">{crew.troops.map(({ unit }) => <span key={unit}><Pic sheet={sheet} id={face(side, unit, level)} fallback="swords" /><i>→</i><Pic sheet={sheet} id={face(side, unit, level + 1)} fallback="swords" /></span>)}
    <small>{s(`全员换装：生命 +${better(GEAR_HP)}%，伤害 +${better(GEAR_DAMAGE)}%`, `New gear: health +${better(GEAR_HP)}%, damage +${better(GEAR_DAMAGE)}%`)}</small></span>
}
/** Whom the camp sends. Changing over takes its soldiers a few seconds: they have to lay down one gear and put on another. */
function Squads({ battle, side, locale, sheet, glow, struct, def, onRetool }: Desk & { struct: Struct; def: BuildDef; onRetool: (crew: number) => void }) {
  const s = say(locale), own = battle.sides[side], foe = battle.sides[1 - side], { expects } = own, mix = expects ?? own.report?.mix, cast = expects ? new Set([...expects.keys()].filter(k => expects[k])) : castOf(battle, foe.side), now = struct.retool?.crew ?? struct.crew, fixed = battle.lacks('crews') || def.crews!.length < 2
  return <div className="df-squads" role="group" aria-label={s('出兵编制', 'Squad')} data-glow={glow('crews')}>
    <h3>{s('出什么兵', 'Who marches out')}{!fixed && <small>{struct.retool ? s(`正在换装，${Math.ceil(struct.retool.left)} 秒后开始出兵`, `Changing gear, ready in ${Math.ceil(struct.retool.left)} s`) : s(`随时能换，换装要 ${RETOOL} 秒`, `Change any time, in ${RETOOL} s`)}</small>}</h3>
    {def.crews!.map((crew, k) => {
      const kinds = crew.troops.map(({ unit }) => unitIndex.get(unit)!), good = [...new Set(kinds.flatMap(unit => rivals(unit, cast).good))].slice(0, 3), bad = [...new Set(kinds.flatMap(unit => rivals(unit, cast).bad))].filter(unit => !good.includes(unit)).slice(0, 3)
      return <button type="button" key={crew.id} aria-pressed={now === k} disabled={fixed && now !== k} data-changing={struct.retool?.crew === k || undefined} style={struct.retool?.crew === k ? hush({ '--done': 1 - struct.retool.left / RETOOL }) : undefined} onClick={() => { if (now !== k) onRetool(k) }}>
        <span className="df-squad-faces">{crew.troops.map(({ unit, count }) => <span key={unit}><Pic sheet={sheet} id={face(side, unit, struct.level)} fallback={klassGlyph(unitById.get(unit)!.klass)} /><b>×{count}</b></span>)}</span>
        <span className="df-squad-text"><strong>{crew.name[locale]}{mix && !fixed && <Balance value={judge(mix, crew)} locale={locale} />}</strong>
          <span className="df-roles">{[...new Set(crew.troops.map(({ unit }) => unitById.get(unit)!.klass))].map(klass => <Role key={klass} klass={klass} locale={locale} />)}</span>
          <small>{crew.tip[locale]}</small><Rivals units={good} good sheet={sheet} side={foe.side} locale={locale} /><Rivals units={bad} good={false} sheet={sheet} side={foe.side} locale={locale} /></span>
      </button>
    })}
  </div>
}
/** What the soldiers of a camp have learned, and what comes next. A drill reaches everybody who is out there already. */
function Drills({ battle, side, locale, sheet, glow, struct, def, onResearch }: Desk & { struct: Struct; def: BuildDef; onResearch: (id: string) => void }) {
  const s = say(locale), own = battle.sides[side], running = struct.project, now = def.crews![struct.crew].troops.map(squad => squad.unit), open = new Map(battle.projects(struct).map(project => [project.drill!.unit, project]))
  const units = sendsOf(def).filter(id => unitById.get(id)!.skill.kind !== 'none').sort((a, b) => Number(now.includes(b)) - Number(now.includes(a)))
  return <div className="df-drills" data-glow={glow('drills')}><h3>{s('练兵', 'Drills')}<small>{s('练成后，场上的老兵也会', 'Veterans in the field learn it too')}</small></h3>{units.map(id => {
    const { name, skill } = unitById.get(id)!, project = open.get(id), rank = battle.drillOf(side, unitIndex.get(id)!), active = !!project && running?.id === project.id, elsewhere = !!project && !active && battle.structs.some(o => o.side === side && o.project?.id === project.id), low = !!project && own.core.level < (project.core ?? 1)
    return <button type="button" key={id} className="df-project" data-done={!project || undefined} data-active={active || undefined} disabled={!project || !!running || elsewhere || low || own.gold < project.cost} onClick={() => onResearch(project!.id)} style={active ? hush({ '--done': 1 - running!.left / running!.total }) : undefined}>
      <Pic sheet={sheet} id={face(side, id, struct.level)} fallback={klassGlyph(unitById.get(id)!.klass)} />
      <span><strong>{name[locale]} · {skill.name[locale]}<i className="df-steps" aria-label={s(`已练 ${rank} 级`, `rank ${rank}`)}>{Array.from({ length: MAX_RANK }, (_, k) => <i key={k} data-on={k < rank || undefined} />)}</i></strong>
        <small>{skill.gives[Math.min(MAX_RANK, rank + 1)][locale]}</small>
        <span>{!project ? s('✓ 练满了', '✓ Fully drilled') : active ? s(`练习中，还要 ${Math.ceil(running!.left)} 秒`, `${Math.ceil(running!.left)} s left`) : elsewhere ? s('别的兵营正在练', 'Another camp is at it') : low ? s(`核心 ${project.core} 级解锁`, `Needs core level ${project.core}`) : <><Price value={project.cost} short={own.gold < project.cost} /> {project.seconds}{s(' 秒', ' s')}</>}</span></span>
    </button>
  })}</div>
}
export function StructSheet({ battle, side, locale, sheet, glow, struct, tasks, away, onUpgrade, onDedicate, onRetool, onSell, onResearch, onClose }: Desk & {
  struct: Struct; /** What the task wants of this building. */ tasks: readonly Spot[]; away: boolean; onUpgrade: () => void; onDedicate: (special: boolean) => void; onRetool: (crew: number) => void; onSell: () => void; onResearch: (id: string) => void; onClose: () => void
}) {
  const s = say(locale), own = battle.sides[side], owner = battle.sides[struct.side as Side], mine = struct.side === side, { def, level } = struct, core = struct.kind === 'core', crew = battle.crewOf(struct)
  const [sure, setSure] = useState(false)
  useEffect(() => { if (!sure) return; const id = setTimeout(() => setSure(false), 3000); return () => clearTimeout(id) }, [sure])
  const share = struct.hp / struct.max, price = mine ? battle.upgradePrice(struct) : null, tooHigh = !!def && own.core.level < coreForLevel(level + 1), lines: ReactNode[] = []
  if (def?.crews && mine) {
    const pace = owner.pace * struct.hands, every = (periodOf(def, crew!) / LEVEL_OUTPUT[level - 1] / pace).toFixed(1), power = Math.round(outputOf(def, level) * owner.mods.muster * pace * 60)
    lines.push(s(`每 ${every} 秒派出一队：${squadText(crew!, locale)}`, `One squad every ${every} s: ${squadText(crew!, locale)}`), s(`每分钟约 ${power} 兵力`, `About ${power} strength a minute`))
    // Whoever stops sending says why.
    if (!battle.feeds(side, squadPower(crew!))) lines.push(<b>{s('口粮满了：有人倒下，或者核心升级，才会再派兵', 'No food for more: it sends again after losses, or with a better core')}</b>)
    else if (own.count + crew!.troops.reduce((sum, o) => sum + o.count, 0) > own.most) lines.push(<b>{s('战场站不下了：有人倒下才会再派兵', 'No room on the field: it sends again after losses')}</b>)
  }
  // What an enemy camp is about to send is known to whoever has the forecast.
  else if (def?.crews) lines.push(own.sees.has('forecast') && own.report ? s('正在出：', 'Sends ') + def.crews[struct.retool?.crew ?? struct.crew].name[locale] : s('可能派出：', 'May send ') + troopsOf(def, locale), ...own.sees.has('forecast') ? [] : [s('雷达研发「敌情预测」后，能看到它正在准备什么', 'With the forecast of the radar you see what it prepares')])
  else if (def?.gun && def.role !== 'dome') lines.push(AIMS[def.gun.aim][locale] + s('，', ', ') + PREY[def.gun.prey][locale], def.tip[locale])
  else if (core) lines.push(mine ? s(`每秒产出 ${battle.income(side).toFixed(1)} 晶矿`, `Earns ${battle.income(side).toFixed(1)} crystals a second`) : s('攻下它就赢了', 'Take it to win'), <><b>{owner.race.gift.name[locale]}</b>{s('：', ': ')}{owner.race.gift.tip[locale]}</>)
  else if (def) lines.push(def.tip[locale])
  const unlocks = core && level < MAX_CORE ? own.race.builds.filter(b => b.core === level + 1 && !battle.lacks(b.role)).map(b => b.name[locale]) : []
  return <Sheet locale={locale} away={away} onClose={onClose} title={(core ? owner.race.core.name[locale] : def!.name[locale]) + (def?.kind === 'hall' ? '' : ' · ' + s(level + ' 级', 'level ' + level))} pic={<Pic sheet={sheet} id={face(struct.side, def?.id ?? coreModel(owner.race.id), def?.kind === 'hall' ? hallStage(def!, owner.done) : level)} fallback={def ? buildGlyph(def) : 'star'} />}
    sub={<>{!mine && <b className="df-foe">{s('敌方', 'Enemy')}</b>}{lines.map((line, i) => <span key={i}>{line}</span>)}</>}>
    <div className="df-hp" data-low={share < .5 || undefined}><i style={{ width: share * 100 + '%' }} /><span>{s('耐久 ', 'Durability ')}{Math.ceil(struct.hp)} / {Math.round(struct.max)}</span></div>
    {def && <Needed spots={tasks} name={def.name} locale={locale} />}
    {mine && def?.crews && <Squads {...{ battle, side, locale, sheet, glow, struct, def, onRetool }} />}
    {mine && <div className="df-tools">
      {price !== null && <button type="button" className="df-main" data-glow={glow('upgrade')} disabled={own.gold < price || tooHigh} onClick={onUpgrade}><Pic sheet={sheet} id={face(side, def?.id ?? coreModel(own.race.id), level + 1)} fallback="up" />
        <span><b><Glyph name="up" size={17} />{s(`升到 ${level + 1} 级`, `Upgrade to ${level + 1}`)}</b>{tooHigh && <small className="df-unmet">{s(`先把核心升到 ${coreForLevel(level + 1)} 级`, `Needs core level ${coreForLevel(level + 1)}`)}</small>}<Gains gains={gainsOf(battle, struct, side, locale)} />
          {unlocks.length > 0 && <small>{s('解锁', 'Unlocks ')}{unlocks.join(s('、', ', '))}</small>}</span><Price value={price} short={own.gold < price} />
        {crew && <Outfit crew={crew} level={level} side={side} sheet={sheet} locale={locale} />}</button>}
      {price === null && def?.kind !== 'hall' && <span className="df-top-level">{s('已经满级', 'Top level')}</span>}
    </div>}
    {mine && def?.crews && !battle.lacks('drill') && <Drills {...{ battle, side, locale, sheet, glow, struct, def, onResearch }} />}
    {mine && def && <div className="df-tools">
      {def.kind !== 'hall' && def.role !== 'dome' && <div className="df-duty" role="group" aria-label={s('任务', 'Task')} data-glow={glow('special')}>
        <button type="button" aria-pressed={!struct.special} onClick={() => onDedicate(false)}><Glyph name="swords" size={18} />{s('进攻敌军', 'Attack the enemy')}</button>
        <button type="button" aria-pressed={struct.special} onClick={() => onDedicate(true)}><Glyph name="flag" size={18} />{s('争夺专用', 'Places only')}</button>
        <small>{!struct.special ? s('一直进攻敌军，不管资源点', 'Fights the enemy army and leaves the places alone') : def.kind === 'camp' ? s(`新兵在基地待命，最多 ${RESERVE} 兵力。点资源点的「争夺」就出动，驻军有缺口会自动补`, `New troops wait in the base, up to ${RESERVE} strength. Send them from a place; they also refill garrisons`) : s('多远都打得到你在争夺的资源点，平时帮自己的资源点防守', 'Reaches any place you fight for, and guards your own')}</small></div>}
      <button type="button" className="df-danger" data-sure={sure || undefined} onClick={() => { if (sure) onSell(); else setSure(true) }}><Glyph name="sell" /><span><b>{sure ? s('再点一次拆除', 'Press again to sell') : s('拆除', 'Sell')}</b><small>{s(`退回 ${battle.refund(struct)} 晶矿`, `Returns ${battle.refund(struct)} crystals`)}</small></span></button>
    </div>}
    {mine && def?.research && <Research battle={battle} locale={locale} struct={struct} gold={own.gold} glow={glow} onResearch={onResearch} />}
  </Sheet>
}
/** Projects that build on one another share a card, which shows the step that comes next. */
function chains(def: BuildDef) {
  const lines: ResearchDef[][] = []
  for (const id of def.research!) { const project = researchById.get(id)!, line = lines.find(l => l[l.length - 1].id === project.after); if (line) line.push(project); else lines.push([project]) }
  return lines
}
function Research({ battle, locale, struct, gold, glow, onResearch }: { battle: Battle; locale: Locale; struct: Struct; gold: number; glow: Desk['glow']; onResearch: (id: string) => void }) {
  const s = say(locale), { done, core } = battle.sides[struct.side as Side], running = struct.project
  const card = (line: ResearchDef[]) => {
    const steps = line.filter(p => done.has(p.id)).length, project = line[Math.min(steps, line.length - 1)], finished = done.has(project.id), active = running?.id === project.id, low = core.level < (project.core ?? 1)
    return <button type="button" key={project.id} className="df-project" data-done={finished || undefined} data-active={active || undefined} data-glow={glow('research')} disabled={finished || !!running || low || gold < project.cost} onClick={() => onResearch(project.id)} style={active ? hush({ '--done': 1 - running.left / running.total }) : undefined}>
      <span><strong>{project.name[locale]}{line.length > 1 && <i className="df-steps" aria-hidden="true">{line.map((p, i) => <i key={p.id} data-on={i < steps || undefined} />)}</i>}</strong><small>{project.tip[locale]}</small>
        <span>{finished ? s('✓ 永久有效', '✓ Permanent') : active ? s(`研发中 ${Math.ceil(running.left)} 秒`, `${Math.ceil(running.left)} s left`) : low ? s(`核心 ${project.core} 级解锁`, `Needs core level ${project.core}`) : <><Price value={project.cost} short={gold < project.cost} /> {project.seconds}{s(' 秒', ' s')}</>}</span></span>
    </button>
  }
  // What is finished makes room for what is left.
  const over = (line: ResearchDef[]) => Number(line.every(p => done.has(p.id))), all = chains(struct.def!).sort((a, b) => over(a) - over(b))
  return <><p className="df-note">{struct.def!.role === 'radar' ? s('研发永久有效。拆掉雷达就看不到报告了。', 'Finished research stays, but without the radar there are no reports.') : s('研发完成后一直有效，拆掉这座建筑也不受影响。', 'Finished research stays, even after this building is gone.')}</p><div className="df-projects">{all.map(card)}</div></>
}
