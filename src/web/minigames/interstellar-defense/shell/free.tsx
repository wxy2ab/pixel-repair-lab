// The page before a free battle: who against whom, where, under which sky and against which kind of opponent. The first four questions are
// all one needs; the rest unfolds.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Locale } from '../../../../shared/types'
import { Icon } from '../../../icons'
import { BANDS } from '../bands'
import { Terrain } from '../cards'
import { codeOf, MOST_SEED, rulesOfCode } from '../codes'
import { DOCTRINES } from '../commander'
import { RACES } from '../content'
import { say } from '../desk'
import { Glyph, skyGlyph } from '../glyphs'
import { LAYOUTS, MAPS } from '../maps'
import { newSession, standard, type FreeRules } from '../plan'
import { readSave, type FreeSetup } from '../save'
import { SKIES } from '../sky'
import { clock } from '../text'
import { Lineup } from './Lineup'
import { Choice, copy, Head, RaceChoice } from './parts'

/** What was chosen last time, as far as there is such a thing; a fixed seed never comes back by itself. */
export function rulesOf({ race, foe, map, band, layout, sky, doctrine }: FreeSetup & Partial<FreeRules>): FreeRules {
  return { race, foe, map, band, layout: Number.isInteger(layout) && layout! >= 0 && layout! < LAYOUTS ? layout! : null, sky: SKIES.find(o => o.id === sky)?.id ?? 'none', doctrine: DOCTRINES.find(o => o.id === doctrine)?.id ?? 'any' }
}
const any = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]

export function FreePage({ locale, first, back, note, onStart, onWatch, onUnit }: { locale: Locale; first: FreeRules; back?: { label: string; go: () => void }; /** What has to be known before a battle of one's own begins. */ note?: ReactNode; onStart: (rules: FreeRules) => void; /** Two generals instead of the player; `own` is the manner of the first one. */ onWatch?: (rules: FreeRules, own: string) => void; /** Opens the page of a soldier in the codex; the settings are to be there again afterwards. */ onUnit?: (id: string, rules: FreeRules) => void }) {
  const s = say(locale), [rules, setRules] = useState(first), [more, setMore] = useState(!standard(first)), [watching, setWatching] = useState(false), [own, setOwn] = useState('any'), [level, setLevel] = useState(BANDS[BANDS.length - 2].id), [shown, setShown] = useState(() => Math.floor(Math.random() * LAYOUTS)), [code, setCode] = useState(''), [word, setWord] = useState<{ good: boolean; text: string } | null>(null)
  const start = useRef<HTMLButtonElement>(null), change = (part: Partial<FreeRules>) => { setRules({ ...rules, ...part }); setWord(null) }
  const band = BANDS.find(b => b.id === (watching ? level : rules.band)) ?? BANDS[0], map = MAPS.find(m => m.id === rules.map) ?? MAPS[0], sky = SKIES.find(o => o.id === rules.sky), doctrine = DOCTRINES.find(o => o.id === rules.doctrine), best = readSave().best[band.id], custom = !standard(rules)
  // A layout that goes with the seed is known as soon as the seed is.
  const layout = rules.layout ?? (rules.seed !== undefined ? rules.seed % LAYOUTS : shown)
  useEffect(() => { start.current?.focus({ preventScroll: true }) }, [])
  const dice = () => { change({ race: any(RACES).id, foe: any(RACES).id, map: any(MAPS).id, ...more && { sky: any(['none' as const, ...SKIES.map(o => o.id)]), doctrine: any(['any', ...DOCTRINES.map(o => o.id)]) } }); setShown(Math.floor(Math.random() * LAYOUTS)) }
  const take = () => { const next = rulesOfCode(code); if (next) { setRules(next); setMore(true); setWord({ good: true, text: s('对战码读好了，设置都换成了那一局的', 'The code has been read, and all settings are those of that battle') }) } else setWord({ good: false, text: s('这不是有效的对战码。检查一下有没有抄错', 'This is not a valid battle code. Check it for a typing error') }) }
  const share = async () => { const seed = rules.seed ?? newSession(), text = codeOf(rules, seed); setCode(text); setRules({ ...rules, seed }); setWord(await copy(text) ? { good: true, text: s('对战码复制好了。用它开局，双方每次都从同样的局面开始', 'The code has been copied. Whoever uses it starts from exactly the same battle') } : { good: false, text: s('没能写进剪贴板，请手动复制下面的对战码', 'It could not be copied. Please copy the code below by hand') }) }
  const manners = useMemo(() => [{ id: 'any', name: s('随机', 'Any') }, ...DOCTRINES.map(({ id, name }) => ({ id, name: name[locale] }))], [locale]) // eslint-disable-line react-hooks/exhaustive-deps
  return <main className="interstellar fl-page fl-free" data-testid="interstellar-free"><Head title={watching ? s('旁观两位副官', 'Watch two aides') : s('自由对战', 'Free battle')} sub={watching ? s('两边都由 AI 指挥，各看各的雷达。看到一半也能接手练习', 'Both sides are led by an AI, each with its own radar. You can take over at any point, for practice') : s('任选两族、地图和难度。攻下敌方核心就赢', 'Pick two races, a map and a difficulty. Take the enemy core to win')} back={back}>
      {onWatch && <button type="button" aria-pressed={watching} onClick={() => setWatching(!watching)}><Glyph name={watching ? 'swords' : 'eye'} size={18} /><span>{watching ? s('自己来打', 'Play it myself') : s('让 AI 打，我看着', 'Watch the AI')}</span></button>}
      <button type="button" onClick={dice}><Glyph name="dice" size={18} /><span>{s('随机配置', 'Surprise me')}</span></button></Head>
    <div className="fl-free-body">
      <figure className="fl-field"><Terrain map={map.id} layout={layout} /><figcaption><b>{map.name[locale]}</b><span>{map.tip[locale]}</span><small>{rules.layout === null && rules.seed === undefined ? s('每局的地形布局不同，图上是其中一种', 'The layout changes every time, this is one of them') : s(`布局 ${layout + 1} / ${LAYOUTS}`, `Layout ${layout + 1} of ${LAYOUTS}`)}</small></figcaption></figure>
      <div className="df-free">
        <RaceChoice label={watching ? s('蓝方', 'Blue side') : s('你的种族', 'Your race')} value={rules.race} side={0} locale={locale} onChoose={race => change({ race })} />
        <RaceChoice label={watching ? s('红方', 'Red side') : s('对手种族', 'Enemy race')} value={rules.foe} side={1} locale={locale} onChoose={foe => change({ foe })} />
        <Choice label={s('地图', 'Map')} value={map.id} options={MAPS.map(({ id, name }) => ({ id, name: name[locale] }))} onChoose={id => { change({ map: id }); setShown(Math.floor(Math.random() * LAYOUTS)) }} />
        <Choice label={watching ? s('双方水平', 'Both play as') : s('难度', 'Difficulty')} value={band.id} options={BANDS.map(({ id, name }) => ({ id, name: name[locale] }))} onChoose={id => { if (watching) setLevel(id); else change({ band: id }) }} tip={(watching ? s('两位副官水平一样。水平越高，越会看雷达换编', 'Both aides play equally well. The better they are, the more they answer what the radar shows') : band.tip[locale]) + (best && !watching && !custom ? s(`。最快 ${clock(best)}`, `. Best ${clock(best)}`) : '')} />
        <button type="button" className="fl-more" aria-expanded={more} onClick={() => setMore(!more)}><Icon name="next" size={16} />{s('地形布局、天象、对手打法、对战码', 'Layout, sky, style of the opponent, battle code')}</button>
        {more && <>
          <div className="df-choice fl-step" role="group" aria-label={s('布局', 'Layout')}><span>{s('布局', 'Layout')}</span><div><button type="button" aria-pressed={rules.layout === null} onClick={() => change({ layout: null })}>{s('每局不同', 'Changes every time')}</button>
            <button type="button" className="fl-notch" aria-label={s('上一种布局', 'Previous layout')} onClick={() => change({ layout: (layout + LAYOUTS - 1) % LAYOUTS })}><Icon name="previous" size={18} /></button><output>{rules.layout === null ? '–' : rules.layout + 1} / {LAYOUTS}</output>
            <button type="button" className="fl-notch" aria-label={s('下一种布局', 'Next layout')} onClick={() => change({ layout: (layout + 1) % LAYOUTS })}><Icon name="next" size={18} /></button></div></div>
          <Choice label={s('天象', 'Sky')} value={rules.sky} options={[{ id: 'none' as const, name: s('平静', 'Quiet') }, ...SKIES.map(o => ({ id: o.id, name: o.name[locale], glyph: skyGlyph(o.id) }))]} tip={sky?.tip[locale]} onChoose={id => change({ sky: id })} />
          {watching && <Choice label={s('蓝方打法', 'Blue plays')} value={own} options={manners} tip={DOCTRINES.find(o => o.id === own)?.tip[locale]} onChoose={setOwn} />}
          <Choice label={watching ? s('红方打法', 'Red plays') : s('对手打法', 'It plays')} value={rules.doctrine} options={manners} tip={doctrine?.tip[locale]} onChoose={id => change({ doctrine: id })} />
          <div className="df-choice fl-step" role="group" aria-label={s('种子', 'Seed')}><span>{s('种子', 'Seed')}</span><div><button type="button" aria-pressed={rules.seed === undefined} onClick={() => change({ seed: undefined })}>{s('每局随机', 'Random')}</button>
            <input inputMode="numeric" value={rules.seed ?? ''} placeholder={s('填一个数，每次开局都一样', 'A number, for the same start every time')} aria-label={s('固定种子', 'Fixed seed')} onChange={event => { const n = Number(event.target.value.replace(/\D/g, '').slice(0, 9)); change({ seed: n >= 1 && n <= MOST_SEED ? n : undefined }) }} /></div>
            <small>{s('固定种子后，对手的运气、地形和补给都和上次一样', 'With a fixed seed the opponent’s luck, the land and all supplies are the same as last time')}</small></div>
          <div className="df-choice fl-step fl-code" role="group" aria-label={s('对战码', 'Battle code')}><span>{s('对战码', 'Code')}</span><div><input value={code} spellCheck={false} autoCapitalize="characters" placeholder="5L1-00000-0000-0000" aria-label={s('对战码', 'Battle code')} onChange={event => setCode(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') take() }} />
            <button type="button" disabled={!code.trim()} onClick={take}>{s('读入', 'Use it')}</button><button type="button" onClick={() => void share()}>{s('复制这一局', 'Copy this battle')}</button></div></div>
          {custom && !watching && <p className="df-note">{s('改过布局、天象、打法或种子的是自定义局：照常打，战绩另记，不进最快纪录，也不算成就', 'With a layout, sky, style or seed of your own it is a custom battle: it plays as always, is recorded apart, and counts for no best times and no honours')}</p>}</>}
        {word && <p className="fl-word" role="status" data-good={word.good || undefined}>{word.text}</p>}
        {!watching && note}
      </div>
      <Lineup own={rules.race} foe={rules.foe} locale={locale} watching={watching} onUnit={onUnit && (id => onUnit(id, rules))} />
    </div>
    <footer className="fl-foot"><button type="button" ref={start} className="df-go" onClick={() => watching ? onWatch?.({ ...rules, band: level }, own) : onStart(rules)}><Glyph name={watching ? 'eye' : 'swords'} size={22} />{watching ? s('开始观战', 'Start watching') : s('开战', 'To battle')}</button></footer>
  </main>
}
