// The shift book: every scene that has been seen, and a page for every task that has been won.
import { say, hush } from '../desk'
import { Glyph } from '../glyphs'
import { TALES } from '../levels'
import { SCENES, SCRIPTS } from '../story'
import type { SceneId } from '../story/types'
import { lit, storyOf, TASK_COUNT, taskOf, type Won } from '../tasks'
import { Lines } from '../talk'
import { folds } from '../text'
import type { Desk } from './App'
import { RACE_TONE } from './parts'
import { progress } from './progress'
import type { Chapter } from './router'
import { chapterName, tasksOf } from './StarMap'

/** Whether the story has got as far as a scene. Whoever has won battles before the scenes were made has got there too. */
export function reached(won: Won, id: SceneId): boolean {
  if (id === 'prologue' || id.startsWith('open-')) return true
  if (id === 'finale') return !!won[TASK_COUNT]
  const race = TALES.find(o => id.endsWith(o.race))!.race
  return id.startsWith('end-') ? !!won[storyOf(race)[9]] : lit(won, race)
}
export function Stories({ desk, id }: { desk: Desk; id?: string }) {
  const { locale, go, play, fight } = desk, s = say(locale), { won } = progress(), chapters: Chapter[] = ['lessons', ...TALES.map(o => o.race), 'gate'], chapter = chapters.find(o => o === id) ?? chapters[0], race = TALES.find(o => o.race === chapter)?.race
  const scenes: SceneId[] = race ? [`open-${race}`, `end-${race}`, `after-${race}`] : chapter === 'gate' ? ['finale'] : ['prologue']
  return <div className="fl-stories"><nav className="fl-chapters">{chapters.map(o => <button type="button" key={o} aria-pressed={o === chapter} onClick={() => go({ at: 'archive', shelf: 'story', id: o })}>{chapterName(o, locale)}</button>)}</nav>
    <section style={race && hush({ '--race': RACE_TONE[race] })}><ul className="fl-scenes">{scenes.filter(o => SCENES.has(o)).map(o => { const ready = reached(won, o); return <li key={o}><button type="button" disabled={!ready} onClick={() => play([o])}><Glyph name="eye" size={20} /><span><b>{ready ? SCENES.get(o)!.title[locale] : s('还没到这一幕', 'Not there yet')}</b>{ready && <small>{SCENES.get(o)!.brief[locale]}</small>}</span></button></li> })}</ul>
      <ol className="fl-pages">{tasksOf(chapter).map(n => { const task = taskOf(n), script = SCRIPTS.get(n), done = !!won[n]; return <li key={n} data-done={done || undefined}><h3>{task.name[locale]}</h3>
        {done && script ? <><p className="df-page"><Glyph name="book" size={20} /><span><b>{script.page.item[locale]}</b>{folds(script.page.note[locale])}</span></p><details><summary>{s('重读战前简报', 'Read the briefing again')}</summary><Lines lines={script.brief} locale={locale} /></details></> : <p className="df-note">{s('打赢这一关，值夜簿上就会多一页', 'Win this battle to add a page to the shift book')}</p>}
        <button type="button" className="df-plain" onClick={() => fight(n)}>{done ? s('再打一次', 'Fight it again') : s('去打', 'Go there')}</button></li> })}</ol></section></div>
}
