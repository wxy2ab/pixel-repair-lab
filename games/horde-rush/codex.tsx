import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../../src/shared/types'
import { Glyph } from '../../src/web/minigames/horde-rush/icons'
import { UNITS } from '../../src/web/minigames/horde-rush/units'
import { volleySize } from '../../src/web/minigames/horde-rush/wrath'
import type { AchievementBook } from './achievements'
import { BOSS_COUNT, BOSS_ENTRIES, discovered, matchesBoss, type BossEntry } from './bossRecords'
import { createStage } from './bossStage'
import { chapters, mission } from './campaign'
import './codex.css'

export { BOSS_COUNT, seenBosses } from './bossRecords'
interface Props {
  lang: Locale
  book: AchievementBook
  locate(id: number): void
}
const ranks = {
  chapter: { zh: '章末首领', en: 'Chapter boss' },
  mini: { zh: '无尽小首领', en: 'Endless captain' },
  major: { zh: '无尽大首领', en: 'Endless warlord' },
}
const site = (e: BossEntry, zh: boolean) => e.level
  ? (zh ? '主线 ' : 'Mission ') + e.level
  : (zh ? '无尽 ' + e.wave + ' 波' : 'Wave ' + e.wave)
const colors = ['#f3ad58','#8bd5cf','#f19361','#8dcfff','#ff8561']
function Sealed() {
  return <svg className="codex-seal" viewBox="0 0 240 260" fill="none" aria-hidden="true">
    <g stroke="currentColor" strokeWidth="1.4"><circle cx="120" cy="125" r="105" opacity=".2"/>
      <circle cx="120" cy="125" r="99" strokeDasharray="1 8" strokeWidth="5" opacity=".32"/>
      <path d="M120 5 216 73 195 187 120 245 45 187 24 73Z" opacity=".3"/>
      <path d="M120 23 132 37 120 51 108 37Z" fill="currentColor"/>
      <path d="M120 57 186 84 177 155Q170 183 120 213Q70 183 63 155L54 84Z" fill="#091526" strokeWidth="3"/>
      <path d="M120 68 175 90 166 151Q159 177 120 200Q81 177 74 151L65 90Z" fill="currentColor" opacity=".13"/>
      <path d="M74 115 38 98 25 70 50 86 66 87M166 115 202 98 215 70 190 86 174 87" fill="#172638" strokeWidth="3"/>
      <path d="M102 123V111a18 18 0 0 1 36 0V123" strokeWidth="8"/>
      <path d="M92 121H148V155L120 173 92 155Z" fill="currentColor"/>
      <path d="M115 141a7 7 0 1 1 10 0L127 154H113Z" fill="#101b2c"/>
      <path d="M20 182H63M177 182H220M46 198H76M164 198H194" opacity=".4"/>
    </g>
  </svg>
}

function Profile({ e, lang, open, locate }: { e: BossEntry; lang: Locale; open: boolean; locate: Props['locate'] }) {
  const zh = lang === 'zh'
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<ReturnType<typeof createStage> | null>(null)
  const [paused, pause] = useState(false), [failed, fail] = useState(false)
  const [demo, play] = useState(-1), [wounded, phase] = useState(false)
  useEffect(() => {
    if (!open || !canvas.current) return
    try {
      const view = createStage(canvas.current, e, () => play(-1))
      stage.current = view
      return () => { stage.current = null; view.dispose() }
    } catch { fail(true) }
  }, [e, open])
  const name = open ? e.name[lang] : zh ? '尚未遭遇' : 'Not encountered'
  const last = e.skills[e.skills.length - 1]
  const boosted = last.fly && volleySize(last, true) !== volleySize(last, false)
  function demonstrate(index: number, low: boolean) {
    if (!stage.current) return
    pause(false)
    play(index)
    phase(low)
    stage.current.play(e.skills[index], low)
  }
  const whereabouts = e.level ? chapters[e.level / 6 - 1].title[lang] + ' · ' + mission(e.level).title[lang] : (zh ? '无尽守城' : 'Endless siege')
  const clue = e.level
    ? zh ? '主线第 ' + e.level + ' 关，第 ' + e.wave + ' 波登场。' : 'Mission ' + e.level + ', wave ' + e.wave + '.'
    : zh ? '无尽第 ' + e.wave + ' 波首次登场，每隔 20 波再次来袭。' : 'First seen on wave ' + e.wave + ', then every 20 waves.'
  return <article className="codex-profile">
    <section className="codex-display">
      <div className="codex-name"><small>{ranks[e.rank][lang]}</small><h2>{name}</h2></div>
      {open && !failed ? <>
        <canvas ref={canvas} tabIndex={0} aria-label={name + (zh ? '，拖动旋转，滚轮或双指缩放' : '. Drag to rotate, scroll or pinch to zoom')}/>
        <p className="codex-caption" aria-live="polite">{demo >= 0 ? e.skills[demo].name[lang] + (wounded ? zh ? ' · 半血以下' : ' · Below half HP' : '') :
          zh ? '拖动旋转 · 滚轮或双指缩放' : 'Drag to rotate · Scroll or pinch to zoom'}</p>
        <div className="codex-tools">
          <button aria-label={zh ? '缩小' : 'Zoom out'} onClick={() => stage.current?.zoom(.8)}><Glyph name="minus"/></button>
          <button onClick={() => stage.current?.reset()}>{zh ? '复位' : 'Reset'}</button>
          <button aria-label={zh ? '放大' : 'Zoom in'} onClick={() => stage.current?.zoom(1.25)}><Glyph name="plus"/></button>
          <button aria-label={paused ? zh ? '继续' : 'Resume' : zh ? '暂停' : 'Pause'}
            onClick={() => { stage.current?.pause(!paused); pause(!paused) }}><Glyph name={paused ? 'play' : 'pause'}/></button>
        </div>
      </> : <><Sealed/><small>{failed ? zh ? '此设备无法显示 3D 模型' : '3D view unavailable' : site(e,zh)}</small></>}
    </section>
    <section className="codex-notes">
      <div className="roll">
        <h3>{whereabouts}</h3>
        <p>{clue}</p>
        {open ? <>
          <small>{UNITS[e.kind].air ? zh ? '空中单位' : 'Flying' : zh ? '地面单位' : 'Ground'} · {UNITS[e.kind].name[lang]}</small>
          {e.skills.map((s,j) => <section key={s.k}>
            <div><strong>{s.name[lang]}</strong>
              {!failed && <button aria-pressed={demo === j && !wounded} onClick={() => demonstrate(j,false)}><Glyph name="play" size={15}/>{zh ? '演示' : 'Demo'}</button>}</div>
            <small>{zh ? '蓄力 ' + s.wind + ' 秒 · 半径 ' + s.r + ' 米' : s.wind + ' s windup · ' + s.r + ' m radius'}</small>
            <p>{s.detail[lang]}</p>
          </section>)}
          <section><div><strong>{zh ? '生命低于一半' : 'Below half health'}</strong>
            {!!boosted && !failed && <button aria-pressed={demo >= 0 && wounded} onClick={() => demonstrate(e.skills.length-1,true)}><Glyph name="play" size={15}/>{zh ? '演示' : 'Demo'}</button>}</div>
            <p>{e.phase[lang]}</p>
          </section>
          <section><strong><Glyph name="shield" size={17}/> {zh ? '防守要领' : 'Counterplay'}</strong><p>{e.counter[lang]}</p></section>
        </> : <section>
          <strong>{zh ? '收录条件' : 'How to reveal'}</strong>
          <p>{zh ? '亲眼见到首领进场即可收录。即使本场失守，也能回来研究招式。' :
            'Spot the boss on the field to reveal its moves. Your sightings survive defeat.'}</p>
          <small>{zh ? '遭遇后可查看实战模型、招式演示和防守要领。' : 'Unlock the model, attack demos and counters on first contact.'}</small>
        </section>}
      </div>
      <button className="gold" onClick={() => locate(e.level)}><Glyph name="flag"/>
        {e.level ? zh ? '在地图上查看' : 'Show on map' : zh ? '前往无尽模式' : 'Open endless mode'}</button>
    </section>
  </article>
}

export function Codex({lang, book, locate}: Props) {
  const zh = lang === 'zh'
  const [rank, group] = useState(''), [state, filter] = useState(''), [search, find] = useState('')
  const seen = discovered(book)
  const [choice, select] = useState(() => BOSS_ENTRIES.find(e => seen.has(e.key))?.key ?? BOSS_ENTRIES[0].key)
  const shown = BOSS_ENTRIES.filter(e => (!rank || e.rank === rank) && (!state || seen.has(e.key) === (state === 'seen')) && matchesBoss(e,seen.has(e.key),search))
  const current = shown.find(e => e.key === choice) ?? shown[0]
  return <section className="panel rush-codex">
    <div className="codex-filters">
      <strong>{zh ? '已遭遇' : 'Seen'}　{seen.size} / {BOSS_COUNT}</strong>
      <select aria-label={zh ? '首领类型' : 'Boss rank'} value={rank} onChange={e => group(e.target.value)}>
        <option value="">{zh ? '全部首领' : 'All bosses'}</option>
        {Object.entries(ranks).map(([id, name]) => <option key={id} value={id}>{name[lang]}</option>)}
      </select>
      <select aria-label={zh ? '遭遇状态' : 'Sightings'} value={state} onChange={e => filter(e.target.value)}>
        <option value="">{zh ? '全部状态' : 'Any status'}</option>
        <option value="seen">{zh ? '已遭遇' : 'Seen'}</option>
        <option value="hidden">{zh ? '未遭遇' : 'Unseen'}</option>
      </select>
      <input type="search" aria-label={zh ? '搜索首领' : 'Search bosses'} placeholder={zh ? '名称、招式或编号' : 'Name, skill or number'} value={search} onChange={e => find(e.target.value)}/>
    </div>
    {current ? <div className="codex-content">
      <div className="codex-list roll">
        {shown.map(e => <button key={e.key} data-boss={e.key} aria-pressed={e === current} onClick={() => select(e.key)}>
          <span style={{color: seen.has(e.key) ? colors[BOSS_ENTRIES.findIndex(o=>o.kind===e.kind)] : undefined}}>
            <Glyph name={!seen.has(e.key) ? 'lock' : e.level ? 'flag' : 'horde'} size={22}/></span>
          <span><small>{site(e,zh)}</small>{seen.has(e.key) ? e.name[lang] : ranks[e.rank][lang]}</span>
        </button>)}
      </div>
      <Profile key={current.key} e={current} open={seen.has(current.key)} lang={lang} locate={locate}/>
    </div> : <div className="codex-empty"><p>{zh ? '没有符合条件的首领。' : 'No matching bosses.'}</p>
      <button className="plain" onClick={() => { group(''); filter(''); find('') }}>{zh ? '清除筛选' : 'Clear filters'}</button></div>}
  </section>
}
