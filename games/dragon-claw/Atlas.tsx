import { useLayoutEffect, useRef, useState } from 'react'
import type { Locale } from '../../src/shared/types'
import { campaignInfo, campaignLevel } from '../../src/web/minigames/dragon-claw/campaign'
import { generalFor } from '../../src/web/minigames/dragon-claw/generals'
import { mapSecret, missionReward } from '../../src/web/minigames/dragon-claw/honors'
import { getLevel, TWISTS } from '../../src/web/minigames/dragon-claw/levels'
import { mapById } from '../../src/web/minigames/dragon-claw/maps'
import { readSave } from '../../src/web/minigames/dragon-claw/save'
import type { Side } from '../../src/web/minigames/dragon-claw/types'
import { Portrait } from './Portrait'
import atlas from './art/atlas.webp'
import './atlas.css'

type Spot = readonly [number, number]
const position = ([x, y]: Spot) => ({ left: x + '%', top: y + '%' })
// Five campaign banners, then one branch from each of battles two and four.
// Drawn from the Legion's side. The counteroffensive approaches from the east.
const roads: Spot[][] = [
  [[16,59],[39,60],[55,45],[74,57],[86,28],[46,80],[65,21]],
  [[15,45],[34,28],[46,52],[67,38],[85,19],[13,16],[76,72]],
  [[17,74],[37,52],[57,64],[75,45],[88,20],[25,24],[81,77]],
  [[11,46],[32,62],[51,43],[71,62],[88,35],[46,82],[57,19]],
  [[18,29],[33,55],[57,39],[69,63],[88,19],[16,78],[87,82]],
]
const chapters = ['I', 'II', 'III', 'IV', 'V']
const secrets: Record<number, { at: Spot; id: string; zh: string; en: string; d: string }> = {
  1: { at: [40,10], id: 'north', zh: '北辰', en: 'North Star', d: 'M16 1 19 13 30 16 19 19 16 31 13 19 2 16 13 13Z M5 5 12 9 10 12Z M26 5 22 12 20 10Z' },
  3: { at: [7,82], id: 'whale', zh: '白鲸', en: 'White whale', d: 'M2 18Q3 10 12 11Q23 13 25 18Q26 10 22 7L27 9L31 6L29 17Q26 25 13 25Q4 24 2 18ZM7 17L9 17M10 8Q10 3 5 4M12 8Q12 4 16 4' },
  5: { at: [57,11], id: 'nest', zh: '归巢', en: 'Homecoming', d: 'M3 17Q16 21 29 17L24 25L8 25Z M8 17Q6 9 11 7Q15 5 16 17 M17 17Q18 4 22 6Q26 9 24 17' },
}

// Cut metal silhouettes stay readable on both cool and warm parts of the chart.
const marks = {
  banner: 'M8 3H11V6Q18 2 23 7L33 5L29 12L32 18Q26 21 20 18Q16 16 11 19V33H8Z',
  horse: 'M5 31Q21 24 16 15L9 22L4 19L6 14L14 6L13 2L18 6L24 5L31 11L26 10L32 17L28 16L32 25L27 22L29 31Z M13 11H16L13 14Z',
  bridge: 'M2 26V11H7V14Q18 5 29 14V11H34V26H29V20Q18 9 7 20V26Z M2 29Q7 26 12 29T22 29T32 29V32Q26 29 22 32T12 32T2 32Z',
  castle: 'M3 31V8H6V12H9V8H12V16H14V6H17V9H20V6H23V16H25V8H28V12H30V8H33V31H22V25A4 4 0 0 0 14 25V31Z',
  dragon: 'M3 18L7 8L17 13L20 5L20 10L29 4L26 10L32 15L30 19L24 17L21 21Q23 28 30 24Q25 33 16 30Q8 28 13 17L6 14Z M23 12L25 14L26 12Z',
  swords: 'M4 2L11 6L26 22L30 18L33 21L29 25L34 30L30 34L25 29L21 33L18 30L22 26L6 10Z M32 2L30 10L23 17L19 13L25 6Z M13 19L17 23L14 26L18 30L15 33L11 29L6 34L2 30L7 25L3 21L6 18L10 22Z',
}
type Mark = keyof typeof marks
function Metal({ mark }: { mark: Mark }) {
  return <svg viewBox="0 0 36 36" aria-hidden><path fill="currentColor" fillRule="evenodd" d={marks[mark]} /></svg>
}

function Road({ from, to, done, branch, bend }: { from: Spot; to: Spot; done: boolean; branch: boolean; bend: number }) {
  const x = from[0] * 15, y = from[1] * 10, ex = to[0] * 15, ey = to[1] * 10
  const mx = (x + ex) / 2, my = (y + ey) / 2
  const path = 'M' + x + ' ' + y + 'Q' + mx + ' ' + (my + bend) + ' ' + ex + ' ' + ey
  return <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={path} stroke="#39281e" strokeWidth={branch ? 8 : 15} opacity=".75" />
    <path d={path} stroke="#ffedbf" strokeWidth={branch ? 5 : 10} />
    <path d={path} stroke={done ? 'var(--atlas-road)' : '#644a30'} strokeDasharray={done ? undefined : '10 12'} strokeWidth={branch ? 4 : 7} />
    {!branch && <path d="M-8 -11L6 0L-8 11" stroke="#55341e" strokeWidth="7"
      transform={'translate(' + mx + ' ' + (my + bend / 2) + ') rotate(' + Math.atan2(ey - y, ex - x) * 180 / Math.PI + ')'} />}
  </g>
}
export function Atlas({ locale, side, select, back, initial }: {
  locale: Locale; side: Side; select: (n: number) => void; back: () => void; initial?: number
}) {
  const zh = locale === 'zh', [records] = useState(() => readSave().levels)
  const base = 6 + 25 * side
  const line = Array.from({ length: 25 }, (_, i) => base + i)
  const optional = Array.from({ length: 10 }, (_, i) => (i < 5 ? 56 : 66) + 5 * side + i % 5)
  const done = (n: number) => !!records[n]?.stars
  const total = line.filter(done).length
  const stars = [...line, ...optional].reduce((sum, n) => sum + (records[n]?.stars ?? 0), 0)
  const [n, point] = useState(initial && (line.includes(initial) || optional.includes(initial)) ? initial : line.find(k => !done(k)) ?? base + 24)
  const spec = campaignLevel(n), info = campaignInfo(n), last = records[n], chapter = info.chapter - 1
  const start = base + chapter * 5
  const missions = [...line.slice(chapter * 5, chapter * 5 + 5), optional[chapter], optional[chapter + 5]]
  const [a,b,c,d,e,f,g] = roads[chapter]
  const spots = side ? [e,d,c,b,a,g,f] : [a,b,c,d,e,f,g]
  const active = spots[missions.indexOf(n)]
  const secret = secrets[info.chapter]
  const [found, reveal] = useState(false)
  const book = useRef<HTMLDivElement>(null)
  const lens = useRef<HTMLDivElement>(null)
  const color = ([x,y]: Spot) => {
    if (lens.current) lens.current.style.maskImage = 'radial-gradient(circle at ' + x + '% ' + y + '%, #000 5%, transparent 27%)'
  }
  useLayoutEffect(() => {
    color(active)
    reveal(false)
    book.current?.scrollTo(0, 0)
  }, [n, active])
  const available = done(n) || !info.unlock || done(info.unlock)
  const foe = generalFor(spec), field = mapById.get(spec.config.map)!, twist = spec.config.twist
  const tag = (k: number) => k < 56 ? ((k - base + 1) % 5 === 0 ? zh ? '会战' : 'Grand battle' : zh ? '主线' : 'Story')
    : k < 66 ? zh ? '支线' : 'Side mission' : zh ? '挑战' : 'Trial'
  const number = (k: number) => k < 56 ? k - base + 1 : (k - 56) % 10 + 1
  const mark = (i: number, k: number): Mark => {
    if (i === 0) return 'banner'
    if (i === 4) return 'castle'
    if (i === 5) return 'horse'
    if (i === 6) return 'swords'
    const map = getLevel(k).config.map
    return ['bridges', 'isles', 'lava', 'marsh'].includes(map) ? 'bridge' : ['bones','lake'].includes(map) ? 'dragon' : i === 2 ? 'castle' : 'horse'
  }
  const cleared = missions.slice(0,5).filter(done).length
  const frontier = 20 + cleared * 12
  return <div className="dc-atlas" data-side={side}>
    <header>
      <button className="da-back" onClick={back}>‹　{zh ? '返回' : 'Back'}</button>
      <div className="da-banner"><Metal mark="banner" />{side ? zh ? '赤城守军' : 'Scarlet Guard' : zh ? '龙爪军团' : 'Dragon Claw Legion'} <small>{total}/25</small></div>
      <nav aria-label={zh ? '选择章节' : 'Chapters'}>
        {chapters.map((roman, i) => {
          const five = line.slice(i * 5, i * 5 + 5)
          const title = campaignInfo(five[0]).title[locale]
          return <button key={roman} aria-pressed={chapter === i} aria-label={(zh ? '第' + (i+1) + '章 ' : 'Chapter ' + roman + ' ') + title}
            onClick={() => point(five.find(k => !done(k)) ?? five[4])}>
            <b>{roman}</b><span>{title}</span>
            <i style={{ width: five.filter(done).length * 20 + '%' }} />
          </button>
        })}
      </nav>
      <strong className="da-score">★ {stars}<small> / 105</small></strong>
    </header>
    <div className="da-land" onPointerMove={event => {
      if (event.pointerType === 'touch') return
      const box = event.currentTarget.getBoundingClientRect()
      color([(event.clientX-box.left)/box.width*100, (event.clientY-box.top)/box.height*100])
    }} onPointerLeave={() => color(active)}>
      <img className="da-chart" src={atlas} alt="" />
      <div className="da-lens" ref={lens}><img src={atlas} alt="" /></div>
      <div className="da-camps" style={{ background: 'linear-gradient(90deg,#1466aa55,transparent ' + (side ? 100-frontier : frontier) + '%,#be462855)' }} />
      <svg className="da-roads" viewBox="0 0 1500 1000" preserveAspectRatio="none" aria-hidden>
        {[1,3].map((i,j) => <Road key={i} from={spots[i]} to={spots[5+j]} done={done(missions[5+j])} branch bend={0}/>)}
        {[0,1,2,3].map(i => <Road key={i} from={spots[i]} to={spots[i+1]} done={done(start+i+1)} branch={false} bend={i%2 ? 65 : -50}/>)}
      </svg>
      {missions.map((k, i) => {
        const page = campaignInfo(k), name = campaignLevel(k).name[locale], locked = !done(k) && !!page.unlock && !done(page.unlock)
        const rating = records[k]?.stars ?? 0
        return <button key={k} className="da-pin" data-kind={page.kind} data-locked={locked} data-done={!!rating} aria-pressed={k === n}
          style={position(spots[i])} onFocus={() => color(spots[i])}
          onClick={() => { reveal(false); point(k); color(spots[i]) }}
          aria-label={tag(k) + ' ' + number(k) + ' ' + name + (locked ? (zh ? ' 未开放' : ' Locked') : '')}>
          <span className="da-medal"><Metal mark={mark(i,k)}/>
            {locked && <svg className="da-lock" viewBox="0 0 20 20" aria-hidden>
              <rect x="3" y="8" width="14" height="11" rx="2" fill="currentColor"/><path d="M6 9V6A4 4 0 0 1 14 6V9" fill="none" stroke="currentColor" strokeWidth="3"/>
            </svg>}
          </span>
          <span className="da-tag"><b>{i < 5 ? number(k) : tag(k)}</b><span>{name}</span></span>
          {rating > 0 && <span className="da-stars">{'★'.repeat(rating)}{'☆'.repeat(3-rating)}</span>}
        </button>
      })}
      {secret && <button className="da-secret" style={position(secret.at)} aria-label={secret[locale]} onFocus={() => color(secret.at)}
        onClick={() => { mapSecret(secret.id); reveal(true); color(secret.at) }}>
        <svg viewBox="0 0 32 32" aria-hidden><path d={secret.d} stroke="currentColor" fill="#fff9dc" strokeWidth="1.25" strokeLinejoin="round"/></svg>
        {found && <span role="status">✦ {secret[locale]}</span>}
      </button>}
      <div className="da-caption"><span>{zh ? '第' + info.chapter + '章' : 'Chapter ' + chapters[chapter]}</span>　{info.title[locale]}　<small>{cleared} / 5</small></div>
    </div>
    <aside>
      <div ref={book} className="da-book">
        <small className="da-kicker">{tag(n)}　{String(number(n)).padStart(2, '0')}　·　{info.title[locale]}</small>
        <h1>{spec.name[locale]}</h1>
        <div className="da-meta">{field.name[locale]}　·　{zh ? field.lanes.length + ' 路' : field.lanes.length + (field.lanes.length === 1 ? ' lane' : ' lanes')}
          {twist && '　·　' + TWISTS[twist].name[locale]}</div>
        {last && <div className="da-best">{'★'.repeat(last.stars)}{'☆'.repeat(3-last.stars)}　{zh ? '最快' : 'Best'} {Math.floor(last.seconds/60)}:{String(Math.floor(last.seconds%60)).padStart(2,'0')}</div>}
        <div className="da-general"><div><Portrait general={foe}/></div><div><small>{foe.title[locale]}</small><strong>{foe.name[locale]}</strong></div></div>
        <p>{available ? info.story[locale] : foe.opening[locale]}</p>
        <h2>{zh ? '作战目标' : 'Orders'}</h2>
        <p>{info.objective[locale]}</p>
        {n >= 56 && <div className="da-prize">✦　{zh ? '首胜奖励' : 'First win'}　{missionReward(n)?.name[locale]}</div>}
        {last && <><h2>{zh ? '战后纪事' : 'Aftermath'}</h2><p>{info.epilogue[locale]}</p></>}
      </div>
      <footer>
        {available ? <button className="dl-gold" onClick={() => select(n)}>{last ? zh ? '重温战役' : 'Replay' : zh ? '战前简报' : 'Review orders'}　›</button>
          : <button className="dl-plain" onClick={() => point(info.unlock)}>{zh ? '先通关 ' : 'Clear '}{getLevel(info.unlock).name[locale]}　›</button>}
      </footer>
    </aside>
  </div>
}
