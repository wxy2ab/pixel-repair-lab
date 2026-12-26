import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Locale } from '../../../shared/types'
import { HostSection } from './ActPanels'
import { actIndex } from './acts'
import { ENEMIES, TRAIT_TEXT } from './enemies'
import { bossProfile } from './bossDuels'
import { BossGlyph, BossMechanics, bossRole, chapterTitle, encounterTitle } from './BossHud'
import type { EndlessEncounter } from './endlessBosses'
import { BREW, brewing, brews, type Brewed } from './brewing'
import { ENEMY_GLYPHS, enemyStatuses, rivalStance, type EnemyGlyph } from './enemyGlyphs'
import { enemyIntel, interruptHint, tacticName, tacticsStage } from './enemyTactics'
import type { Enemy, Engine } from './engine'
import { DemandTag, WaveStrip } from './Forecast'
import { seasonedDef } from './grades'
import { GameIcon } from './icons'
import { waveLooks } from './outlook'
import { openingGuard } from './reinforcements'
import { RivalEntry } from './RivalPanels'
import { isRival } from './rivals'
import { T } from './text'
import { demandOf, fuses } from './threat'
import { GradeLine, TrickEntry, TroopFace } from './TrickPanels'
import { isTrick } from './tricks'
import { tx, type LevelDef, type Text } from './types'

export type GuidePage = 'next' | 'field' | { selected: number } | { wave: number }
type Skill = ReturnType<typeof enemyIntel>[number]
type Group = { kind: string; count: number }
type IntelGroup = Group & { stage: number; priority: number; boss?: Enemy; guarded?: number }

type Wave = NonNullable<ReturnType<Engine['upcoming']>>
export function additionalSquads(plan: Wave['plan'], locale: Locale) {
  if (!plan || plan.attacks.length < 2) return ''
  const n = plan.attacks.length - 1
  return '+' + n + (locale === 'zh' ? ' 队' : n === 1 ? ' squad' : ' squads')
}
const heading = T.intel
/** Speed in words: the towers' reach is easier to judge that way than by a number. */
const paceOf = (speed: number) => (speed < .8 ? tx('很慢', 'very slow') : speed < 1.1 ? tx('慢', 'slow') : speed < 1.45 ? tx('中等', 'steady') : speed < 1.8 ? tx('快', 'fast') : tx('很快', 'very fast'))
const waveLabel = (n: number) => tx('第 ' + n + ' 波', 'Wave ' + n)
const labels: Record<EnemyGlyph, Text> = {
  focus: tx('专注', 'Focus'), warcry: tx('狂暴', 'Frenzy'), bastion: tx('护盾与守护', 'Shield or guard'),
  purge: tx('净化', 'Cleanse'), veil: tx('魔抗', 'Magic resist'), march: tx('加速', 'Haste'),
  heal: tx('治疗', 'Healing'), stun: tx('眩晕', 'Stun'), root: tx('定身', 'Root'), slow: tx('减速', 'Slow'),
  mark: tx('易伤标记', 'Vulnerable'), shred: tx('护甲降低', 'Armor down'), sunder: tx('魔抗降低', 'Magic resist down'),
  burn: tx('灼烧', 'Burn'), poison: tx('中毒', 'Poison'), shock: tx('电抗', 'Shock resist'), interrupt: tx('施法打断', 'Interrupted'),
  proofWeapon: tx('不怕箭炮', 'Proof against weapons'), proofSpell: tx('不怕魔法', 'Proof against spells'), proofForce: tx('不怕真实伤害', 'Proof against pure force'),
  call: tx('召唤', 'Summons'), hush: tx('封塔', 'Silences towers'), stamp: tx('震地', 'Stomp'),
  vault: tx('撑杆就绪', 'Ready to vault'), mirror: tx('镜子亮着', 'Mirror lit'), guard: tx('剑围', 'Sword guard'), opening: tx('破绽', 'Open'),
}
const legend: [Text, EnemyGlyph[]][] = [
  [tx('敌军增益', 'Enemy buffs'), ['focus', 'warcry', 'bastion', 'veil', 'march', 'heal', 'purge']],
  [tx('正在起手的法术 · 外圈填满就放', 'Spells in the making · cast when the ring is full'), ['heal', 'call', 'hush', 'march', 'bastion', 'stamp']],
  [tx('敌军减益', 'Enemy debuffs'), ['stun', 'root', 'slow', 'mark', 'shred', 'sunder', 'burn', 'poison']],
  [tx('抗性触发 · 图标带护环', 'Resistance · shield ring'), ['veil', 'poison', 'shock']],
  [tx('克星的架势 · 外圈是剩余时间', 'Rival stances · the ring is the time left'), ['proofWeapon', 'proofSpell', 'proofForce', 'vault', 'mirror', 'guard', 'opening']],
]

function Glyph({ id, resist }: { id: EnemyGlyph; resist?: boolean }) {
  const glyph = ENEMY_GLYPHS[id]
  return <svg className="ht-enemy-glyph" data-resist={resist || undefined} viewBox="0 0 20 20" aria-hidden="true" style={{ color: glyph.color }}>
    <path d={glyph.path} fill="currentColor" fillRule="evenodd" />
  </svg>
}
function isCast(skill: Skill) {
  return skill.kind !== 'arcane' && skill.kind !== 'shock' && skill.kind !== 'poison'
}
function SkillGlyph({ skill }: { skill: Skill }) {
  return <Glyph id={skill.kind === 'arcane' ? 'veil' : skill.kind} resist={!isCast(skill)} />
}

/** The old casters' spells, by their windup sign. */
const SPELL_TEXT: Record<Brewed, Text> = { heal: labels.heal, disable: labels.hush, summon: labels.call, haste: tx('急行军', 'Double time'), fortify: tx('铁壁军令', 'Hold the line'),
  stomp: labels.stamp, shield: tx('护盾', 'Shield'), drop: tx('呼叫空投', 'Calls an airdrop') }

export function EnemyStatus({ enemy, locale, brews }: { enemy: Enemy; locale: Locale; brews?: boolean }) {
  const cast = enemy.combat?.cast, brew = brews ? brewing(enemy) : null
  const duel = enemy.duel
  const ability = duel?.cast?.skill ?? (duel?.phase === 1 ? duel.profile.first : duel?.profile.second)
  const bond = duel?.bond
  const kit = enemy.combat?.kit
  const icons = enemyStatuses(enemy)
  const stance = rivalStance(enemy)
  return <>
    {stance && <div className="ht-casting">
      <Glyph id={stance.glyph} />{(stance.glyph === 'shock' ? tx('蓄雷', 'Stored lightning')
        : stance.glyph === 'vault' && stance.ring < 1 ? tx('正在助跑', 'Running up') : labels[stance.glyph])[locale]}
      <progress max={1} value={stance.ring} />
    </div>}
    {duel && ability && <div className="ht-casting">
      <BossGlyph art={ability.art} />{bond && ability === bond.member.skill ? bossRole(bond.member, locale)
        : ability === bond?.encounter.finisher ? (locale === 'zh' ? '终裁' : 'Final strike') : duel.phase === 1 ? 'Ⅰ' : 'Ⅱ'} · {ability.name[locale]}
      {duel.cast && <progress max={duel.cast.duration} value={duel.cast.duration - duel.cast.remaining} />}
    </div>}
    {cast && <div className="ht-casting">
      <Glyph id={cast.kind} />{tacticName(cast.kind)[locale]} · {cast.remaining.toFixed(1)}{locale === 'zh' ? ' 秒' : 's'}
      <progress max={cast.duration} value={cast.duration - cast.remaining} />
    </div>}
    {brew && <div className="ht-casting">
      <Glyph id={brew.glyph} />{SPELL_TEXT[brew.kind][locale]} · {brew.left.toFixed(1)}{locale === 'zh' ? ' 秒' : 's'}
      <progress max={BREW} value={BREW - brew.left} />
    </div>}
    {!!(icons.length || kit?.poison || kit?.shock) && <div className="ht-statuses">
      {icons.map(id => <span key={id}><Glyph id={id} />{labels[id][locale]}</span>)}
      {kit?.poison && <span><Glyph id="poison" resist />{tacticName('poison')[locale]} {Math.round(kit.poison * 100)}%</span>}
      {kit?.shock && <span><Glyph id="shock" resist />{tacticName('shock')[locale]} {Math.round(kit.shock * 100)}%</span>}
    </div>}
  </>
}

// A single warning fits above the map. Surface a cast before a passive resistance.
function warning(groups: Group[], stage: number) {
  if (!stage) return
  let passive
  for (const { kind } of groups) {
    for (const skill of enemyIntel(kind, stage)) {
      if (isCast(skill)) return { kind, skill }
      passive ??= { kind, skill }
    }
  }
  return passive
}

export function NextThreat({ wave, locale, duels }: { wave: Wave; locale: Locale; duels: boolean }) {
  if (wave.encounter) {
    const lead = wave.encounter.members.find(m => m.role === 'leader') ?? wave.encounter.members[0]
    return <p className="ht-next-threat ht-next-encounter"><BossGlyph art={lead.skill.art} />
      <span><b>{wave.encounter.name[locale]}</b> · {wave.encounter.counter[locale]}</span></p>
  }
  if (duels && wave.boss) {
    const boss = wave.groups.find(g => ENEMIES[g.kind].boss === wave.boss)
    const opener = boss && bossProfile(boss.kind)?.first
    if (opener) return <p className="ht-next-threat"><BossGlyph art={opener.art} /><span>{opener.name[locale]} · {opener.counter[locale]}</span></p>
  }
  const danger = warning(wave.groups, wave.tacticsStage)
  if (!danger) return null
  const { kind, skill } = danger
  return <p className="ht-next-threat"><SkillGlyph skill={skill} /><span>{ENEMIES[kind].name[locale]} · {skill.name[locale]}</span></p>
}

export function GuideButton({ locale, onClick, preview }: { locale: Locale; onClick: (page: GuidePage) => void; preview?: LevelDef }) {
  const first = useMemo(() => {
    if (!preview?.tactics) return
    let passive
    for (const [i, wave] of preview.waves.entries()) {
      const danger = warning(wave.groups, tacticsStage(preview, i + 1))
      if (!danger) continue
      if (isCast(danger.skill)) return { index: i, ...danger }
      passive ??= { index: i, ...danger }
    }
    return passive
  }, [preview])
  return <button type="button" className="ht-guide-button" aria-haspopup="dialog" onClick={() => onClick(first ? { wave: first.index } : 'next')}>
    {first && <span><SkillGlyph skill={first.skill} />{waveLabel(first.index + 1)[locale]} · {ENEMIES[first.kind].name[locale]} · {first.skill.name[locale]}</span>}
    <b>{heading[locale]} (I)</b>
  </button>
}

function StatusLegend({ locale, duels }: { locale: Locale; duels: boolean }) {
  return <div className="ht-legend">
    <p>{locale === 'zh' ? '敌人脚下亮起法阵、头顶圆环开始填充时，表示正在蓄力。' : 'A rune circle and a filling ring above an enemy signal a cast.'}</p>
    <p><Glyph id="interrupt" />{locale === 'zh' ? '打断普通战术' : 'Interrupt a tactic'} · {interruptHint[locale]}</p>
    {duels && <p>{locale === 'zh' ? '首领强招要在蓄力期间累计打够伤害。血条下方会显示还需造成的伤害。'
      : 'To interrupt a boss skill, deal enough damage during the windup. The boss bar shows how much more you need.'}</p>}
    {legend.map(([title, icons], index) => <section key={title.en}>
      <h3>{title[locale]}</h3>
      <div className="ht-statuses">{icons.map(id => <span key={id}>
        <Glyph id={id} resist={index === 3} />
        {index === 3 && id === 'poison' ? tacticName('poison')[locale] : labels[id][locale]}
      </span>)}</div>
    </section>)}
  </div>
}

// Enemies from overlapping waves may have learned different skills. Group by stage as well as kind.
function fieldGroups(engine: Engine, selected?: number) {
  const groups = new Map<string, IntelGroup>()
  for (const e of engine.enemies) {
    if (e.dead) continue
    // A buff from an ally allocates combat timers even on a unit with no training.
    const stage = e.combat?.kit.from ? e.combat.stage : 0
    const key = e.kind + '-' + (e.duel ? e.id : e.combat?.kit.from ?? 0)
    const row: IntelGroup = groups.get(key) ?? { kind: e.kind, stage, count: 0, priority: 0, boss: e.duel ? e : undefined }
    row.count++
    // Opening guard is independent of training and expires on the first hit.
    row.guarded = (row.guarded ?? 0) + (e.openingGuard ? 1 : 0)
    row.priority = Math.max(row.priority, e.id === selected ? 3 : e.duel?.cast ? 2 : e.combat?.cast ? 1 : 0)
    groups.set(key, row)
  }
  return [...groups.values()]
}

export function EnemyGuide({ engine, locale, initial, onClose, rate = 1 }: {
  engine: Engine; locale: Locale; initial: GuidePage; onClose: () => void; rate?: number
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  const L = (t: Text) => t[locale]
  const zh = locale === 'zh'
  const { waves, field } = useMemo(() => {
    const waves: (Wave & { danger?: Skill })[] = []
    const start = engine.level.endless ? Math.max(0, engine.wave - 1) : 0
    const end = engine.level.endless ? start + 10 : engine.waveCount
    for (let i = start; i < end; i++) {
      const wave = engine.upcoming(i)
      if (wave) waves.push({ ...wave, danger: warning(wave.groups, wave.tacticsStage)?.skill })
    }
    return { waves, field: fieldGroups(engine, typeof initial === 'object' && 'selected' in initial ? initial.selected : undefined) }
  }, [engine, initial])
  const [page, setPage] = useState(() => {
    if (typeof initial === 'object' && 'wave' in initial) return initial.wave
    if (field.length && (initial !== 'next' || engine.wave === engine.waveCount)) return -1
    return Math.min(engine.wave, engine.waveCount - 1)
  })
  const [showLegend, setLegend] = useState(false)
  const wave = waves.find(w => w.index === page)
  const looks = useMemo(() => waveLooks(engine.level.endless ? waves : engine.def.waves, engine.level.endless ? waves[0]?.index : 0), [engine, waves]), pairs = fuses(looks)
  const rows = useMemo(() => {
    const groups: IntelGroup[] = wave ? wave.groups.map(g => ({ ...g, stage: wave.tacticsStage, priority: 0 })) : field
    return groups.map(g => {
      const skills = enemyIntel(g.kind, g.stage)
      const profile = engine.level.duels ? bossProfile(g.kind) : undefined
      const bond = g.boss?.duel?.bond
      const encounter = bond?.encounter ?? wave?.encounter
      const member = bond?.member ?? wave?.encounter?.members.find(m => m.kind === g.kind)
      const rank = member && profile?.chapter ? 5 : member?.role === 'leader' ? 4 : profile ? 3 : skills.some(isCast) ? 2 : skills.length ? 1 : 0
      return { ...g, profile, skills, rank, member, finisher:encounter?.finisher }
    }).sort((a, b) => b.priority - a.priority || b.rank - a.rank || (ENEMIES[b.kind].boss ?? 0) - (ENEMIES[a.kind].boss ?? 0))
  }, [wave, field, engine])
  // A wave can start before the previous group falls. Never group live teams by boss kind.
  const encounters = new Map<number, EndlessEncounter>()
  if (wave?.encounter) encounters.set(wave.index + 1, wave.encounter)
  for (const { boss } of rows) {
    const bond = boss?.duel?.bond
    if (bond) encounters.set(bond.wave, bond.encounter)
  }

  return <dialog ref={dialog} className="ht-enemy-guide" aria-label={L(heading)}
    onCancel={event => { event.preventDefault(); onClose() }}
    onKeyDown={event => {
      event.stopPropagation()
      if (event.key.toLowerCase() === 'i' && !event.repeat && !event.altKey && !event.metaKey && !event.ctrlKey) {
        event.preventDefault()
        onClose()
      }
    }}
    onClick={event => { event.stopPropagation(); if (event.target === event.currentTarget) onClose() }}>
    <header><strong><GameIcon name="skull" />{L(heading)}</strong>
      <small>{engine.phase === 'prep' ? (zh ? '战前预览' : 'Preview') : L(T.paused)}</small>
      <button type="button" onClick={onClose} aria-label={L(T.close)}>×</button>
    </header>
    <div className="ht-guide-nav">
      <select aria-label={L(T.wave)} value={page} onChange={e => { setPage(Number(e.target.value)); setLegend(false) }}>
        {field.length > 0 && <option value={-1}>{zh ? '场上敌军' : 'On the field'} · ×{field.reduce((n, g) => n + g.count, 0)}</option>}
        {waves.map(w => <option key={w.index} value={w.index}>
          {[L(waveLabel(w.index + 1)), w.encounter && encounterTitle(w.encounter, w.boss, locale), w.encounter && L(w.encounter.name),
            w.plan && L(w.plan.name), additionalSquads(w.plan, locale),
            '×' + w.groups.reduce((n, g) => n + g.count, 0), w.horde && (zh ? '军团' : 'Horde'),
            w.boss && !w.encounter && (zh ? '首领' : 'Boss'), w.danger && L(w.danger.name), engine.wave > 0 && w.index === engine.wave && L(T.incoming)].filter(Boolean).join(' · ')}
        </option>)}
      </select>
      <button type="button" aria-pressed={showLegend} onClick={() => setLegend(!showLegend)}>
        {showLegend ? (zh ? '敌军技能' : 'Abilities') : (zh ? '状态图例' : 'Status key')}
      </button>
    </div>
    {looks.length > 1 && <WaveStrip looks={looks} locale={locale} selected={showLegend ? undefined : page} done={engine.wave}
      onSelect={index => { setPage(index); setLegend(false) }} />}
    <div key={showLegend ? 'legend' : page} tabIndex={0} className="ht-guide-scroll">
      {!showLegend && [...encounters].map(([number, encounter]) => <section key={number} className="ht-guide-plan ht-guide-encounter">
        <h3><GameIcon name="skull" size={18} />{L(encounter.name)}<small>{L(waveLabel(number))}</small></h3>
        <p>{L(encounter.detail)}</p>
        <p className="ht-guide-counter"><GameIcon name="sword" size={16} />{L(encounter.counter)}</p>
      </section>)}
      {!showLegend && engine.level.acts && <HostSection acts={engine.level.acts} at={wave ? actIndex(engine.level.acts, wave.index) : engine.act()}
        n={engine.n} difficulty={engine.level.difficulty} offered={engine.level.towers} locale={locale} />}
      {!showLegend && wave?.plan && <section className="ht-guide-plan">
        <h3><GameIcon name="flag" size={18} />{zh ? '进攻顺序' : 'Attack order'}
          <small>{zh ? '从本波开始计时' : 'Time from wave start'}</small></h3>
        <ol>{wave.plan.attacks.map((attack, i) => <li key={i}>
          <h4>
            <time dateTime={`PT${attack.delay}S`}>+{Number(attack.delay.toFixed(2))}{zh ? ' 秒' : 's'}</time>
            <b>{zh ? '第 ' + (attack.path + 1) + ' 路' : 'Lane ' + (attack.path + 1)}</b>
            {L(attack.name)}
          </h4>
          <p className="ht-guide-counter"><GameIcon name="sword" size={16} />{L(attack.counter)}</p>
        </li>)}</ol>
      </section>}
      {showLegend ? <StatusLegend locale={locale} duels={!!engine.level.duels} /> : rows.map(({ kind, stage, count, skills, profile, boss, guarded, member, finisher }) => {
        const grade = engine.gradeOf(kind), def = seasonedDef(kind, grade)
        const showGuard = guarded === undefined ? engine.level.reinforced && openingGuard(def, stage) > 0 : guarded > 0
        return <article key={kind + '-' + (boss?.id ?? stage)}>
          <h3><TroopFace kind={kind} size={38} />{L(def.name)} <b>{boss ? Math.ceil(100 * boss.hp / boss.maxHp) + '%' : '×' + count}</b>
            {def.boss && <small>{member && profile?.chapter ? L(chapterTitle)
              : L(def.boss === 1 ? T.bossMini : def.boss === 2 ? T.bossBig : T.bossFinal)}</small>}
            <DemandTag demand={demandOf(kind, pairs)} locale={locale} /></h3>
          <div className="ht-guide-stats">
            {member && <span className="ht-boss-role">{boss?.duel?.bond && L(waveLabel(boss.duel.bond.wave)) + ' · '}
              {bossRole(member, locale)} · {zh ? '第 ' + (member.path + 1) + ' 路' : 'Lane ' + (member.path + 1)}</span>}
            {wave && <span>{zh ? '生命' : 'Health'} {engine.healthIn(wave.index, kind).toLocaleString(zh ? 'zh-CN' : 'en-US')}</span>}
            <span>{zh ? '速度' : 'Speed'} {L(paceOf(def.speed))}</span>
            <span>{zh ? '护甲' : 'Armor'} {Math.round(def.armor * 100)}%</span>
            <span>{zh ? '魔抗' : 'Magic resist'} {Math.round(def.mr * 100)}%</span>
            <span>{zh ? '漏怪扣血' : 'Lives lost'} {def.lives}</span>
          </div>
          {def.blurb && <p>{L(def.blurb)}</p>}
          {isRival(kind) && <RivalEntry kind={kind} offered={engine.level.towers} locale={locale} />}
          {isTrick(kind) && <TrickEntry kind={kind} locale={locale} />}
          {!!engine.level.veterans && brews(def) && <p className="ht-guide-counter"><GameIcon name="sword" size={16} />
            {zh ? '施法前要起手 1 秒，脚下亮圈。' : 'Every spell takes a windup of 1s with a circle underfoot. '}{L(interruptHint)}</p>}
          <GradeLine kind={kind} grade={grade} locale={locale} />
          {def.traits.length > 0 && <p className="ht-tags">{def.traits.filter(t => !['air', 'armored', 'magicResist', 'boss', 'rival'].includes(t)).map(t =>
            <span key={t} className="ht-tag">{L(TRAIT_TEXT[t])}</span>)}</p>}
          {showGuard && <p className="ht-guide-counter">
            {zh ? '前锋格挡' : 'Opening guard'}
            {guarded !== undefined && (zh ? `（剩余 ${guarded}/${count}）` : ` (${guarded}/${count} active)`)}
            {zh ? ' · 首次受击若为物理伤害，减免 55%。先用快箭破防，或用魔法穿过格挡。'
              : ' · If the first hit is physical, it deals 55% less damage. Lead with a quick arrow or bypass the guard with magic.'}
          </p>}
          {profile && def.boss && <BossMechanics profile={profile} tier={def.boss} live={boss} rate={rate} locale={locale}
            member={member} finisher={finisher} tires={!!engine.level.veterans} />}
          {skills.map(skill => <section key={skill.kind}>
            <h4><SkillGlyph skill={skill} />{L(skill.name)}</h4>
            <p>{L(skill.detail)}</p>
            <p className="ht-guide-counter"><GameIcon name="sword" size={16} />{(def.boss ?? 0) >= 2 && isCast(skill)
              ? (zh ? '蓄力时单次打掉 12% 最大生命。' : 'Hit for 12% of max HP in one blow during the windup.') : L(skill.counter)}</p>
          </section>)}
        </article>
      })}
    </div>
  </dialog>
}
