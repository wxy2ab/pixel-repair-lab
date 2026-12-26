// Where a trial is set up: a question from the list, or two squads of one's own, an enemy, and the ground they meet on.
import { useEffect, useRef, useState } from 'react'
import { MOST_SEED } from '../../codes'
import { UNITS, unitIndex } from '../../content'
import { Balance, Role, say } from '../../desk'
import { Glyph } from '../../glyphs'
import { campOf, codeOf, crewsOf, crewWith, DRILLS, fairer, forces, LEVELS, mainOf, measured, PLACES, PRESETS, ranking, rivalOf, secondsOf, SQUADS, type Match, type Post, type Setup, type Team } from '../../lab'
import { newSession } from '../../plan'
import { taskOf } from '../../tasks'
import type { Locale } from '../../../../../shared/types'
import type { RaceId } from '../../types'
import { Choice, RaceChoice } from '../parts'
import { Faces, Gear, Letter, placeName } from './bits'
import { useLast } from './last'
import { count, percent, RULES, twins } from './words'

const POSTS: readonly Post[] = ['a', 'b', 'foe'], strength = (n: number) => String(Math.round(n))

/** One of the three squads: who marches, and how the measured table sees him. Pressing it opens the list to choose from. */
function TeamCard({ post, setup, locale, open, onOpen }: { post: Post; setup: Setup; locale: Locale; open: boolean; onOpen: () => void }) {
  const s = say(locale), team = setup[post], { crew } = campOf(team), { heads, strength: power } = forces(setup)[post], foe = post === 'foe'
  return <button type="button" className="lb-team" data-post={post} aria-expanded={open} aria-controls="lb-chooser" onClick={onOpen}>
    <span className="lb-team-head"><Letter post={post} locale={locale} /><small>{foe ? s('敌人，两场都一样', 'The enemy, the same twice') : s(`自己派 ${post.toUpperCase()}`, `Your squad ${post.toUpperCase()}`)}</small></span>
    <Faces team={team} side={foe ? 1 : 0} />
    <span className="lb-team-text"><b>{crew.name[locale]}</b><span>{s(`${heads} 人，兵力\u00a0${strength(power)}`, `${count(heads, 'head')}, strength\u00a0${strength(power)}`)}</span><Gear team={team} locale={locale} /></span>
    {!foe && <span className="lb-team-odds"><small>{s('大战实测', 'In battles')}</small><Balance value={measured(team, setup.foe)} locale={locale} /></span>}
  </button>
}

/** Everything one can choose about one of the three. */
function Chooser({ post, setup, locale, onChange }: { post: Post; setup: Setup; locale: Locale; onChange: (setup: Setup) => void }) {
  const s = say(locale), team = setup[post], foe = post === 'foe', { crew } = campOf(team), race = campOf(team).race.id, letter = post.toUpperCase(), put = (part: Partial<Team>) => onChange({ ...setup, [post]: { ...team, ...part } })
  const people = (next: RaceId) => {
    if (next === race) return
    if (foe) { onChange({ ...setup, foe: { ...team, crew: ranking(next, setup.a)[0].camp.crew.id } }); return }
    // Both come from the same people: the plainest squad, and whoever the table recommends beside it.
    const first = crewsOf(next)[0].crew.id
    onChange({ ...setup, a: { ...setup.a, crew: first }, b: { ...setup.b, crew: rivalOf(first, setup.foe) } })
  }
  const skilled = crew.troops.map(({ unit }) => UNITS[unitIndex.get(unit)!]).filter(u => u.skill.kind !== 'none')
  return <section className="lb-chooser" id="lb-chooser" data-post={post} aria-label={foe ? s('选敌人', 'Choose the enemy') : s(`选 ${letter}`, `Choose ${letter}`)}>
    <h3><Letter post={post} locale={locale} />{foe ? s('敌人派谁来？', 'Whom does the enemy send?') : s(`${letter} 派谁去？`, `Whom do you send as ${letter}?`)}</h3>
    <RaceChoice brief label={foe ? s('敌人种族', 'Enemy race') : s('你的种族', 'Your race')} value={race} side={foe ? 1 : 0} locale={locale} onChoose={people} />{!foe && <small className="lb-aside">{s('A 和 B 出自同一个种族，换了一个，另一个也跟着换', 'A and B come from the same race. Change one, and the other changes with it')}</small>}
    <div className="lb-crews" role="group" aria-label={s('编制', 'Squad')}>{crewsOf(race).map(({ crew: one }) => <button type="button" key={one.id} aria-pressed={one.id === crew.id} onClick={() => put({ crew: one.id })}>
      <Faces team={{ crew: one.id, level: team.level, rank: 0 }} side={foe ? 1 : 0} /><span><b>{one.name[locale]}</b><Role klass={UNITS[unitIndex.get(mainOf(one))!].klass} locale={locale} />{!foe && <Balance value={measured({ ...team, crew: one.id }, setup.foe)} locale={locale} />}</span></button>)}</div>
    <Choice label={s('兵营等级', 'Camp level')} value={String(team.level)} options={LEVELS.map(n => ({ id: String(n), name: s(`${n} 级`, String(n)) }))} onChoose={n => put({ level: Number(n) })} tip={s('等级越高，出兵越快，装备也越好', 'A higher level sends them faster and in better gear')} />
    <Choice label={s('练兵', 'Drill')} value={String(team.rank)} options={DRILLS.map(n => ({ id: String(n), name: n ? s(`${n} 级`, String(n)) : s('没练', 'None') }))} onChoose={n => put({ rank: Number(n) })}
      tip={skilled.map(({ id, name, skill }, k) => <span key={id} className="lb-gives"><b>{name[locale]}</b>{s('：', ': ')}{skill.gives[team.rank][locale]}{k < skilled.length - 1 && s('；', '; ')}</span>)} />
  </section>
}

function Presets({ setup, locale, onAsk }: { setup: Setup; locale: Locale; onAsk: (setup: Setup) => void }) {
  const s = say(locale), last = useLast(), now = codeOf(setup), { seed } = setup
  // Whom the last opponent sent most, against whom one has sent most, and the squad the table would have sent.
  const met = last && (() => {
    const foe: Team = { crew: crewWith(UNITS[last.foe].id)!.crew.id, level: 1, rank: 0 }, a: Team = { crew: crewWith(UNITS[last.own].id)!.crew.id, level: 1, rank: 0 }, { task } = last.reel.face
    return { setup: { a, b: { ...a, crew: rivalOf(a.crew, foe) }, foe, match: 'time' as const, squads: 3, place: 'road' as const, seed }, where: task ? s('「', '“') + taskOf(task).name[locale] + s('」', '”') : s('自由对战', 'Free battle') }
  })()
  // On a phone the questions lie side by side. The one that is being asked is in sight, also when it has come with the address.
  const strip = useRef<HTMLUListElement>(null), asked = met && codeOf(met.setup) === now ? 'last' : PRESETS.find(({ setup: one }) => codeOf({ ...one, seed }) === now)?.id
  useEffect(() => {
    const list = strip.current, one = list?.querySelector('[aria-pressed=true]')?.getBoundingClientRect(); if (!list || !one || list.scrollWidth <= list.clientWidth) return
    const { left, right, width } = list.getBoundingClientRect(); if (one.left < left || one.right > right) list.scrollBy(one.left - left - (width - one.width) / 2, 0)
  }, [asked, !!met]) // eslint-disable-line react-hooks/exhaustive-deps
  return <section className="lb-asks"><h2>{s('现成的问题', 'Questions to start with')}</h2><ul ref={strip}>
    {met && <li><button type="button" data-last aria-pressed={codeOf(met.setup) === now} onClick={() => onAsk(met.setup)}><b><Glyph name="radar" size={16} />{s('上一局的对手', 'The last opponent')}</b><span>{s(`${met.where}：对手最常派${UNITS[last.foe].name.zh}，你最常派${UNITS[last.own].name.zh}。换谁去更好？`, `${met.where}: the ${UNITS[last.foe].name.en} was sent most against your ${UNITS[last.own].name.en}. Who would do better?`)}</span></button></li>}
    {PRESETS.map(({ id, name, ask, setup: one }) => <li key={id}><button type="button" aria-pressed={codeOf({ ...one, seed }) === now} onClick={() => onAsk({ ...one, seed })}><b>{name[locale]}</b><span>{ask[locale]}</span></button></li>)}</ul></section>
}

export function Bench({ setup, locale, word, onChange, onAsk, onWatch, onWork, onCopy }: { setup: Setup; locale: Locale; word: { good: boolean; text: string } | null; onChange: (setup: Setup) => void; onAsk: (setup: Setup) => void; onWatch: () => void; onWork: () => void; onCopy: () => void }) {
  const s = say(locale), [open, setOpen] = useState<Post | null>(null), [rules, setRules] = useState(false), [typed, setTyped] = useState<string | null>(null), { match, squads, place, seed, a, b, foe } = setup
  const force = forces(setup), better = fairer(setup), seconds = Math.round(secondsOf(setup)), uneven = Math.abs(force.a.off - force.b.off), unlike = a.level !== b.level || a.rank !== b.rank, cost = [campOf(a).def.cost, campOf(b).def.cost], dear = cost[0] === cost[1] ? null : cost
  const { race: own } = campOf(a), { race: other } = campOf(foe)
  return <div className="lb-bench">
    <p className="lb-lead">{s('同样的敌人，该派 A 还是派 B？用同一把骰子各打一场，看看差在哪。', 'The same enemy: do you send A or B? One fight each with the same dice, and you see what makes the difference.')}</p>
    <Presets setup={setup} locale={locale} onAsk={next => { setOpen(null); onAsk(next) }} />
    <div className="lb-work">
      <div className="lb-teams">{POSTS.map(post => <TeamCard key={post} post={post} setup={setup} locale={locale} open={open === post} onOpen={() => setOpen(open === post ? null : post)} />)}</div>
      {twins(setup) && <p className="lb-hint" role="status">{s('A 和 B 一模一样，打出来也会一样。给其中一支换编制，或者改练兵、兵营等级。', 'A and B are exactly alike, and so will be their fights. Give one of them another squad, drill or camp level.')}</p>}
      {open && <Chooser key={open} post={open} setup={setup} locale={locale} onChange={onChange} />}
      <section className="lb-terms df-free" aria-label={s('怎么比', 'Terms')}>
        <Choice<Match> label={s('怎么算公平', 'Fair means')} value={match} options={[{ id: 'time', name: s('同样的出兵时间', 'Equal time') }, { id: 'heads', name: s('同样的人数', 'Equal heads') }]} onChoose={id => onChange({ ...setup, match: id })}
          tip={<>{match === 'time' ? s(`每座兵营都开 ${seconds} 秒，出多少算多少${dear ? `。A 的兵营要 ${dear[0]} 晶矿，B 的要 ${dear[1]}，贵的出兵更多` : ''}`, `Every camp works for ${seconds} s and sends what it can${dear ? `. The camp of A costs ${dear[0]} crystals and that of B ${dear[1]}, and the dearer one sends more` : ''}`) : s('两边人数一样，不管出这些人要花多久', 'As many heads on both sides, however long their camps need for them')}{unlike && s('。练兵和升级要花的晶矿没算在内', '. What drill and camp levels cost is not counted')}</>} />
        {(uneven >= .05 || better !== null) && match === 'time' && <p className="lb-hint">{s(`兵不能切成半个：按价钱算，A 现在${signed(force.a.off, 'zh')}，B ${signed(force.b.off, 'zh')}。`, `Nobody can be cut in half: by price A now has ${signed(force.a.off, 'en')}, and B ${signed(force.b.off, 'en')}. `)}
          {better !== null && <button type="button" className="fl-more" onClick={() => onChange({ ...setup, squads: better })}>{s(`敌人派 ${better} 队就公平多了`, `With ${count(better, 'enemy squad')} it is much fairer`)}</button>}</p>}
        <Choice label={s('敌人派几队', 'Enemy squads')} value={String(squads)} options={SQUADS.map(n => ({ id: String(n), name: String(n) }))} onChoose={n => onChange({ ...setup, squads: Number(n) })} />
        <Choice label={s('场地', 'Ground')} value={place} options={PLACES.map(id => ({ id, name: placeName(id, locale) }))} onChoose={id => onChange({ ...setup, place: id })} tip={place === 'road' ? s('冰川大道，两边展得开', 'The glacier road, with room to spread out') : s('浮空群岛最窄的一段，两边都是深渊，会把人掀下去', 'The narrowest stretch of the floating isles, with an abyss on both sides to be thrown into')} />
        <div className="df-choice fl-step" role="group" aria-label={s('种子', 'Seed')}><span>{s('种子', 'Seed')}</span><div>
          <input inputMode="numeric" value={typed ?? seed} aria-label={s('种子', 'Seed')} onBlur={() => setTyped(null)} onChange={event => { const text = event.target.value.replace(/\D/g, '').slice(0, 9), n = Number(text); setTyped(text); if (n >= 1 && n <= MOST_SEED) onChange({ ...setup, seed: n }) }} />
          <button type="button" onClick={() => { setTyped(null); onChange({ ...setup, seed: newSession() }) }}><Glyph name="dice" size={18} />{s('掷一个', 'Roll')}</button></div>
          <small>{s('种子就是骰子。种子不变，每次打出来都一模一样；A 和 B 遇到的敌人也一步不差', 'The seed is the dice. With the same seed every fight comes out the same, and A and B meet the enemy in exactly the same steps')}</small></div>
      </section>
      <div className="lb-foot-notes"><button type="button" className="fl-more" aria-expanded={rules} onClick={() => setRules(!rules)}><Glyph name="scale" size={16} />{s('这里和大战有什么不同', 'How this differs from a battle')}</button><button type="button" className="fl-more" onClick={onCopy}><Glyph name="swap" size={16} />{s('复制这个配置的链接', 'Copy a link to this setup')}</button></div>
      {word && <p className="fl-word" role="status" data-good={word.good || undefined}>{word.text}</p>}
      {rules && <ul className="lb-rules">{RULES.map(rule => <li key={rule.en}>{rule[locale]}</li>)}</ul>}
    </div>
    <footer className="fl-foot lb-foot"><button type="button" className="df-go" onClick={onWatch} aria-label={s(`开打：${own.name.zh}对${other.name.zh}`, `Fight: ${own.name.en} against ${other.name.en}`)}><Glyph name="swords" size={22} />{s('开打', 'Fight')}</button><button type="button" className="df-plain" onClick={onWork}><Glyph name="hourglass" size={18} />{s('不看，直接算', 'Skip to the result')}</button></footer>
  </div>
}
const signed = (off: number, locale: Locale) => Math.abs(off) < .005 ? locale === 'zh' ? '正好' : 'its exact share' : locale === 'zh' ? `${off > 0 ? '多出' : '少了'} ${percent(Math.abs(off))}` : `${percent(Math.abs(off))} ${off > 0 ? 'more' : 'less'} than its share`
