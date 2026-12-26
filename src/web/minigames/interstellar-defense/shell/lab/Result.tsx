// What came out of the two trials, side by side, and how much of it one may believe.
import { Fragment, useEffect, useReducer, useRef, useState } from 'react'
import { Icon } from '../../../../icons'
import type { Locale } from '../../../../../shared/types'
import { BEATS } from '../../counters'
import { UNITS } from '../../content'
import { Balance, hush, say } from '../../desk'
import { Glyph, raceGlyph } from '../../glyphs'
import { better, campOf, jobsOf, margin, seedsAfter, spreadOf, THROWS, type Outcome, type Setup, type Who } from '../../lab'
import type { Text } from '../../types'
import { Portrait } from '../codex/faces'
import { Letter, Versus } from './bits'
import { Curves, Flows, Throws, Two } from './charts'
import { pairOf, useWork } from './outcomes'
import { lookOf } from './Show'
import { capital, castOf, castText, DUEL, endOf, giftOf, killsOf, nameOf, NOBODY_DID, numbersOf, oneThrow, RULES, tableOf, tricksOf, twins, verdictOf, type Pair } from './words'

const WHO = ['a', 'b'] as const
const signed = (v: number) => `${v >= 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}%`
const middle = (list: readonly number[]) => { const all = [...list].sort((a, b) => a - b), n = all.length; return n % 2 ? all[n >> 1] : (all[n / 2 - 1] + all[n / 2]) / 2 }

/** Something that is being worked out, and how to call it off. */
export function Progress({ share, label, locale, onStop }: { share: number; label: string; locale: Locale; onStop: () => void }) {
  return <div className="lb-progress"><p role="status">{label}</p><i role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)} style={hush({ '--share': share })} /><button type="button" className="df-plain" onClick={onStop}><Icon name="close" size={16} />{say(locale)('停下', 'Stop')}</button></div>
}

/** Who held the ground, and what is left of both sides. */
function Ending({ outcome, who, setup, best, locale, onWatch }: { outcome: Outcome; who: Who; setup: Setup; best: boolean; locale: Locale; onWatch: () => void }) {
  const s = say(locale), { word, line, tone } = endOf(outcome)
  const side = (k: 0 | 1) => { const { heads, born, left, strength, rest } = outcome.sides[k]; return <p data-side={k}><span>{k ? s('敌人', 'Enemy') : s('自己', 'Own')}</span><i style={hush({ '--share': Math.min(1, rest / strength) })} /><b>{s(`剩 ${left} / ${heads}`, `${left} of ${heads}`)}{born > 0 && <small> +{born}</small>}</b></p> }
  return <section className="lb-ending" data-tone={tone} data-best={best || undefined}><h3><Letter post={who} locale={locale} /><span>{nameOf(setup, who)[locale]}</span>{best && <em>{s('更好', 'Better')}</em>}</h3>
    <p className="lb-word"><b>{word[locale]}</b><span>{line[locale]}</span></p>{side(0)}{side(1)}
    <button type="button" className="fl-more" onClick={onWatch}><Glyph name="eye" size={17} />{s('看这一场', 'Watch it')}</button></section>
}

/** What the special ability of everybody did. */
function Tricks({ pair, side, locale }: { pair: Pair; side: 0 | 1; locale: Locale }) {
  const s = say(locale), { setup } = pair
  return <Two>{who => {
    const team = setup[side ? 'foe' : who], { race } = campOf(team), own = pair[who].sides[side], foe = pair[who].sides[1 - side], list = tricksOf(own, foe, team.rank), gift = giftOf(own, foe, race)
    return <><h4><Letter post={who} locale={locale} />{side ? s('敌人', 'The enemy') : nameOf(setup, who)[locale]}</h4>{list.length || gift ? <ul className="lb-tricks">{list.map(({ type, name, gives, facts }) => <li key={type}><Portrait unit={UNITS[type]} level={team.level} side={side} /><p><b>{UNITS[type].name[locale]}{s('·', ', ')}{name[locale]}</b><small>{gives[locale]}</small><span>{capital(joined(facts))[locale]}</span></p></li>)}
      {gift && <li><span className="lb-gift"><Glyph name={raceGlyph(race.id)} size={30} /></span><p><b>{race.name[locale]}{s('·', ', ')}{gift.name[locale]}</b><small>{gift.gives[locale]}</small><span>{capital(joined(gift.facts))[locale]}</span></p></li>}</ul> : <p className="df-note">{s('这队人没有绝活', 'Nobody in this squad has a trick')}</p>}</>
  }}</Two>
}
/** Who has felled whom. */
function Felled({ pair, side, locale }: { pair: Pair; side: 0 | 1; locale: Locale }) {
  const s = say(locale), { setup } = pair, mine = (who: Who) => setup[side ? 'foe' : who].level, theirs = (who: Who) => setup[side ? who : 'foe'].level
  return <Two>{who => {
    const list = killsOf(pair[who], side)
    return <><h4><Letter post={who} locale={locale} />{side ? s('敌人打倒的', 'Felled by the enemy') : s('自己打倒的', 'Felled by your squad')}</h4>{list.length ? <ul className="lb-kills">{list.map(({ by, heads, foes }) => <li key={by}><p>{by < 0 ? <Glyph name="warning" size={22} /> : <Portrait unit={UNITS[by]} level={mine(who)} side={side} />}<b>{by < 0 ? NOBODY_DID[locale] : UNITS[by].name[locale]}</b><em>{heads}</em></p>
      <span>{foes.map(({ type, heads: n }) => <span key={type}><Portrait unit={UNITS[type]} level={theirs(who)} side={side ? 0 : 1} />{UNITS[type].name[locale]} ×{n}</span>)}</span></li>)}</ul> : <p className="df-note">{s('一个也没有', 'Nobody')}</p>}</>
  }}</Two>
}

/** Eight more throws of the dice. */
function Seeds({ setup, base, open, locale, onStart, onSeed, onReady }: { setup: Setup; /** The seed of the fight the others are put beside. */ base: number; open: boolean; locale: Locale; onStart: () => void; onSeed: (seed: number) => void; onReady: () => void }) {
  const s = say(locale), seeds = seedsAfter(base), all = [base, ...seeds], [halted, setHalted] = useState(false), work = useWork(jobsOf(setup, all), open && !halted)
  const list = all.map(seed => ({ seed, pair: pairOf({ ...setup, seed }) })), pairs = list.slice(1).flatMap(o => o.pair ? [o.pair] : []), ready = pairs.length === THROWS, cast = castOf(pairs)
  useEffect(() => { if (ready) onReady() }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps
  return <section className="lb-panel lb-seeds"><h3><Glyph name="dice" size={18} />{ready ? s('另外 8 个种子', 'Eight more seeds') : s('一场只是一把骰子', 'One fight is one throw')}</h3>
    {!open ? <><p>{s('换几把骰子再打，看看 A 和 B 各赢几场，结果差多少。', 'Other dice may end it differently. Eight more show how often A and B do better, and how far the results spread.')}</p><button type="button" className="df-go" onClick={onStart}><Glyph name="dice" size={20} />{s('再试 8 个种子', 'Try 8 more seeds')}</button></> : <>
      {ready ? <p className="lb-cast" role="status">{castText(setup, cast)[locale]}</p> : work.failed ? <p className="fl-word" role="alert">{s('有一场算不出来。', 'One of the fights could not be worked out. ')}<button type="button" className="fl-more" onClick={work.again}>{s('再试一次', 'Try again')}</button></p>
        : halted ? <p className="lb-halted">{s(`停在第 ${pairs.length} 个，还差 ${THROWS - pairs.length} 个，先不下结论。`, `Stopped after ${pairs.length}, with ${THROWS - pairs.length} to go. Too early to tell. `)}<button type="button" className="fl-more" onClick={() => setHalted(false)}>{s('接着算', 'Go on')}</button></p>
        : <Progress share={work.share} label={s(`正在打第 ${Math.min(THROWS, pairs.length + 1)} 个种子，共 ${THROWS} 个`, `Seed ${Math.min(THROWS, pairs.length + 1)} of ${THROWS}`)} locale={locale} onStop={() => setHalted(true)} />}
      <Throws list={list} now={setup.seed} locale={locale} onOpen={onSeed} />
      {ready && <table className="lb-spread"><thead><tr><th scope="col">{s('8 场里', 'Of 8')}</th><th scope="col">{s('守住', 'Held')}</th><th scope="col">{s('更好', 'Better')}</th><th scope="col">{s('最差', 'Worst')}</th><th scope="col">{s('中间', 'Middle')}</th><th scope="col">{s('最好', 'Best')}</th></tr></thead><tbody>{WHO.map(who => { const o = spreadOf(pairs.map(pair => pair[who])); return <tr key={who}><th scope="row"><Letter post={who} locale={locale} /><span className="lb-only">{who.toUpperCase()}</span></th><td>{o.won}</td><td>{cast[who]}</td><td>{signed(o.least)}</td><td>{signed(o.middle)}</td><td>{signed(o.most)}</td></tr> })}</tbody></table>}
      {ready && <small className="lb-aside">{s('百分数是自己剩下的兵力减去敌人剩下的', 'The percentages are what your own side had left, minus what the enemy had left')}</small>}
    </>}</section>
}
/** What whole battles say about the two. */
function Measured({ setup, gap, locale }: { setup: Setup; gap: number; locale: Locale }) {
  const s = say(locale), { a, b, text, why, how } = tableOf(setup, gap), value = { a, b }
  return <section className="lb-panel lb-table" data-how={how}><h3><Glyph name="radar" size={18} />{s('大战里怎么说', 'What whole battles say')}</h3>
    <ul>{WHO.map(who => <li key={who}><Letter post={who} locale={locale} /><span>{campOf(setup[who]).crew.name[locale]}</span><Balance value={value[who]} locale={locale} /><b>{`${value[who] < 0 ? '−' : '+'}${Math.abs(value[who]).toFixed(2)}`}</b></li>)}</ul>
    <small>{s(`对${nameOf(setup, 'foe').zh}的克制值，来自克制表。0 是不分上下，过了 ±${BEATS} 才算克制或被克制`, `Against ${nameOf(setup, 'foe').en}, from the measured table. 0 is even, and beyond ±${BEATS} one beats the other`)}</small>
    <p><b>{text[locale]}{s('。', '.')}</b></p>{why.length > 0 && <><p>{s('为什么会这样：', 'How that can be:')}</p><ul className="lb-why">{why.map(o => <li key={o.en}>{o[locale]}</li>)}</ul></>}<p className="lb-duel-note">{DUEL[locale]}</p></section>
}

export function Result({ setup, base, open, locale, word, onWatch, onSetup, onCopy, onSeeds, onSeed, onStop }: { setup: Setup; base: number; open: boolean; locale: Locale; word: { good: boolean; text: string } | null; onWatch: (who: Who) => void; onSetup: () => void; onCopy: () => void; onSeeds: () => void; onSeed: (seed: number) => void; onStop: () => void }) {
  const s = say(locale), work = useWork(jobsOf(setup)), pair = pairOf(setup), [, again] = useReducer((n: number) => n + 1, 0), head = useRef<HTMLHeadingElement>(null), ready = !!pair
  useEffect(() => { if (ready) head.current?.focus({ preventScroll: true }) }, [ready, setup.seed])
  const tools = <p className="lb-tools"><button type="button" className="df-plain" onClick={onSetup}><Icon name="sliders" size={17} />{s('改设置', 'Change the setup')}</button><button type="button" className="df-plain" onClick={onCopy}><Glyph name="swap" size={17} />{s('复制链接', 'Copy a link')}</button></p>
  if (!pair) return <div className="lb-result"><Versus setup={setup} locale={locale} />{work.failed ? <p className="fl-word" role="alert">{s('这两场算不出来。', 'These fights could not be worked out. ')}<button type="button" className="fl-more" onClick={work.again}>{s('再试一次', 'Try again')}</button><button type="button" className="fl-more" onClick={onStop}>{s('回到设置', 'Back to the setup')}</button></p>
    : <Progress share={work.share} label={s('正在打这两场', 'Fighting both fights')} locale={locale} onStop={onStop} />}</div>
  const { a, b } = pair, verdict = verdictOf(pair), who = better(a, b), look = lookOf(setup), seeds = seedsAfter(base).flatMap(seed => { const one = open && pairOf({ ...setup, seed }); return one ? [margin(one.b) - margin(one.a)] : [] })
  // The table is held against all the seeds as soon as there are several of them.
  const gap = seeds.length === THROWS ? middle(seeds) : margin(b) - margin(a)
  return <div className="lb-result">
    <header className="lb-verdict"><Versus setup={setup} locale={locale} />
      <h2 ref={head} tabIndex={-1}>{halves(verdict.head[locale]).map((half, k) => <Fragment key={half}>{k > 0 && s('', ' ')}<span>{half}</span></Fragment>)}</h2>{verdict.why && <p className="lb-because">{sentence(verdict.why[locale], locale)}</p>}{verdict.more && <p>{s('还有：', 'Also: ')}{verdict.more[locale]}{s('。', '.')}</p>}
      <p className="df-note">{oneThrow(setup.seed)[locale]}{s('。', '.')}</p>{tools}{word && <p className="fl-word" role="status" data-good={word.good || undefined}>{word.text}</p>}</header>
    <div className="lb-two lb-endings">{WHO.map(one => <Ending key={one} outcome={pair[one]} who={one} setup={setup} best={who === one} locale={locale} onWatch={() => onWatch(one)} />)}</div>
    <aside className="lb-honest">{!twins(setup) && <Seeds key={base} setup={setup} base={base} open={open} locale={locale} onStart={onSeeds} onSeed={onSeed} onReady={again} />}<Measured setup={setup} gap={gap} locale={locale} /></aside>
    <div className="lb-facts">
      <section><h3>{s('兵力怎么掉下去的', 'How both sides shrank')}</h3><Curves pair={pair} locale={locale} /></section>
      <section><h3>{s('自己打出的伤害去哪了', 'Where your damage went')}</h3><Flows pair={pair} side={0} locale={locale} /></section>
      <section><h3>{s('敌人打来的伤害去哪了', 'Where the damage of the enemy went')}</h3><Flows pair={pair} side={1} locale={locale} /></section>
      <section><h3>{s('绝活起了什么作用', 'What the tricks did')}</h3>{look && <p className="df-note">{look[locale]}{s('。', '.')}</p>}<Tricks pair={pair} side={0} locale={locale} /><details><summary>{s('敌人的绝活', 'Those of the enemy')}</summary><Tricks pair={pair} side={1} locale={locale} /></details></section>
      <section><h3>{s('谁打倒了谁', 'Who felled whom')}</h3><Felled pair={pair} side={0} locale={locale} /><Felled pair={pair} side={1} locale={locale} /></section>
      <section><details className="lb-numbers"><summary>{s('全部数字', 'All the numbers')}</summary><div>{numbersOf(pair).map(({ title, rows }) => <table key={title.en}><thead><tr><th scope="col">{title[locale]}</th><th scope="col">A</th><th scope="col">B</th></tr></thead><tbody>{rows.map(({ name, a: x, b: y }) => <tr key={name.en}><th scope="row">{name[locale]}</th><td>{x[locale]}</td><td>{y[locale]}</td></tr>)}</tbody></table>)}</div></details>
        <details><summary>{s('这里和大战有什么不同', 'How this differs from a battle')}</summary><ul className="lb-rules">{RULES.map(rule => <li key={rule.en}>{rule[locale]}</li>)}</ul></details></section>
    </div>
  </div>
}
/** A long heading breaks between its halves, and neither in the middle of a name nor inside brackets. */
const halves = (text: string) => text.split(/(?<=[，,])(?![^（(]*[）)])\s*/)
const joined = (list: readonly Text[]): Text => ({ zh: list.map(o => o.zh).join('，'), en: list.map(o => o.en).join(', ') })
const sentence = (text: string, locale: Locale) => locale === 'zh' ? text + '。' : text.charAt(0).toUpperCase() + text.slice(1) + '.'
