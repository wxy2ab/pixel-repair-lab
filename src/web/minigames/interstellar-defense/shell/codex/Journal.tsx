// The notebooks of the five on the night shift. A page can be read once its writer has got there; until then it says what it waits for.
import { hush, say } from '../../desk'
import { Glyph } from '../../glyphs'
import { readSave } from '../../save'
import { VOICES } from '../../story/voices'
import { Face } from '../../talk'
import { TASKS } from '../../tasks'
import { folds } from '../../text'
import type { Desk } from '../App'
import { RACE_TONE } from '../parts'
import { DIARIES, keyOf, opened, untilText } from './diaries'

export function Journal({ desk, who, onTurn }: { desk: Desk; who?: string; onTurn: (id: string) => void }) {
  const { locale, go } = desk, s = say(locale), won = readSave().levels, { race, who: voice, book, pages } = DIARIES.find(o => o.who === who) ?? DIARIES[0], { name, post } = VOICES[voice]
  return <div className="cx-journal" style={hush({ '--race': RACE_TONE[race] })}>
    <nav aria-label={s('谁的日志', 'Whose notebook')}>{DIARIES.map(o => { const ready = o.pages.filter(page => opened(o.race, page.until, won)).length; return <button type="button" key={o.who} aria-pressed={o.who === voice} onClick={() => onTurn('diary.' + o.who)} style={hush({ '--race': RACE_TONE[o.race] })}><Face line={{ who: o.who }} /><span><b>{VOICES[o.who].name[locale]}</b><small>{s(`${ready} / ${o.pages.length} 篇`, `${ready} of ${o.pages.length} pages`)}</small></span></button> })}</nav>
    <section key={voice} data-who={voice}><header><Face line={{ who: voice, mood: 'warm' }} /><div><h2>{name[locale]}</h2><p>{post[locale]} · {book[locale]}</p></div></header>
      <ol>{pages.map(({ until, title, text }, k) => { const ready = opened(race, until, won), n = ready ? null : keyOf(race, until, won); return <li key={k} data-closed={!ready || undefined}>{ready ? <><h3>{title[locale]}</h3>{text[locale].split('\n').map((line, i) => <p key={i}>{folds(line)}</p>)}</>
        : <><div><h3>{s('这一页还没写', 'Not written yet')}</h3><p>{folds(untilText(race, until)[locale])}</p></div>{n && TASKS.includes(n) && <button type="button" className="df-plain" onClick={() => go({ at: 'map', task: n })}><Glyph name="flag" size={16} />{s('在星图上看', 'Show it on the map')}</button>}</>}</li> })}</ol></section></div>
}
