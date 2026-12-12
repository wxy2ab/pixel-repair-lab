import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Locale } from '../../../shared/types'
import { playGameSound } from '../../challengeSound'
import { actor, advise, campaignSetup, heroes, leader, visiblePreview, regions, relation, rounds, seats,
  tactics, teamScore, verdict, type Move, type Play } from './council'
import { advance, openSession, resumeSession, saveSession } from './session'
import { Emblem, Portrait, Town } from './Art'
import { useCouncilMotion } from './motion'
import './alliance.css'

type Props = { locale: Locale; level?: number; seed?: number; onComplete?: () => void; nextHref?: string }
type Panel = 'help' | 'new' | 'log' | 'restart'
const randomSeed = () => Math.floor(Math.random() * 0xffffffff) + 1

export default function AllianceGame({ locale, level, seed, onComplete, nextHref }: Props) {
  const zh = locale === 'zh', lang = zh ? 0 : 1
  const t = (cn: string, en: string) => zh ? cn : en
  const setup = campaignSetup(level ?? 1)
  const [saved] = useState(() => resumeSession(level, seed))
  const [session, setSession] = useState(() => saved ?? openSession(seed ?? randomSeed(), setup.region, setup.hero))
  const { state: s } = session
  const [index, select] = useState(0)
  const [skill, activate] = useState(false)
  const [hint, setHint] = useState<number>()
  const [auto, setAuto] = useState(false)
  const [paused, pause] = useState(!!saved && actor(s) !== 0 && s.phase === 'play')
  const [speed, setSpeed] = useState(1)
  const motion = useCouncilMotion(s, speed, saved?.state)
  const [panel, setPanel] = useState<Panel>()
  const [nextHero, chooseHero] = useState(s.heroes[0])
  const [nextMap, chooseMap] = useState(s.region)
  const dialog = useRef<HTMLDialogElement>(null)
  const playing = s.phase === 'play', finished = s.phase === 'finished'
  const who = actor(s), human = playing && who === 0 && !paused && !auto
  const region = regions[s.region], hero = heroes[s.heroes[0]]
  const names = s.heroes.map(n => heroes[n][lang])
  const cityName = (i: number) => region[4 + i][lang]
  const name = (i: number) => i === 0 ? t('你', 'You') : names[i]
  const describe = (p: Play) => {
    const bonus = p.skill ? ' · ' + heroes[s.heroes[p.actor]][lang + 2] : ''
    return name(p.actor) + ' · ' + tactics[p.card][lang] + bonus + ' → ' + cityName(p.city) + ' +' + p.gain
  }
  const outcome = verdict(s)
  const labels = { self: t('你', 'You'), unknown: t('未明', 'Hidden'), ally: t('盟友', 'Ally'), rival: t('对手', 'Rival') }
  const draw = (move: Move | null) => {
    const next = advance(session, move)
    if (next === session) return
    if (move) motion.prepare(move, who)
    const end = next.state.phase === 'finished'
    playGameSound(end ? verdict(next.state) === 'won' ? 'win' : 'lose' : next.state.phase === 'tally' ? 'park' : move?.skill ? 'upgrade' : 'pick')
    setSession(next)
    setHint(undefined); select(0); activate(false)
    if (end) setAuto(false)
  }
  useLayoutEffect(() => { saveSession(session, level) }, [session, level])
  useEffect(() => {
    if (finished && outcome === 'won') onComplete?.()
  }, [finished, outcome, onComplete])
  useEffect(() => {
    if (finished || paused || panel || (!auto && (!playing || who === 0))) return
    const timer = window.setTimeout(() => draw(playing ? advise(s) : null), (playing ? 1050 : 2000) / speed)
    return () => window.clearTimeout(timer)
  }, [s, speed, auto, paused, panel])
  useEffect(() => {
    const hide = () => { if (document.hidden) { pause(true); setAuto(false) } }
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [])
  useLayoutEffect(() => {
    const el = dialog.current
    if (!el) return
    if (panel && !el.open) el.showModal()
    else if (!panel) el.close()
  }, [panel])

  function restart(fresh: boolean) {
    setSession(fresh ? openSession(randomSeed(), nextMap, nextHero) : openSession(s.seed, s.region, s.heroes[0]))
    select(0); activate(false); setHint(undefined); pause(false); setAuto(false); setPanel(undefined)
  }
  function suggest() {
    const best = advise(s)
    select(best.index); activate(best.skill); setHint(best.city)
  }

  const card = s.hands[0][index], last = s.plays.at(-1)
  const clue = s.revealed[0] ? t('盟友', 'Ally') + ' · ' + name(s.ally[0])
    : t('已知对手', 'Known rival') + ' · ' + name(s.rival[0])
  const teamTotal = teamScore(s, 0), enemyTotal = teamScore(s, s.rival[0])
  const turnText = paused ? t('已暂停', 'Paused') : auto ? t('托管中', 'Auto')
    : human ? t('选手牌，再点城市', 'Pick a card, then a city') : name(who) + t(' 正在出牌', ' is playing')
  const buttons = {
    help: t('玩法', 'Rules'), new: t('选将换图', 'New match'), restart: t('重开', 'Restart'), log: t('战报', 'Log'),
  }
  return <div className="sg-game" ref={motion.table} lang={locale} data-phase={s.phase} data-turn={who} data-round={s.round} data-region={s.region}>
    <div className="sg-tools">
      <strong>{region[lang]} · {zh ? '第 ' + s.round + ' / ' + rounds + ' 轮' : 'Round ' + s.round + ' / ' + rounds}</strong>
      <div>
        <button onClick={() => setPanel('help')}>{buttons.help}</button>
        <button onClick={() => setPanel('log')}>{buttons.log}</button>
        {!finished && <button data-action="pause" onClick={() => pause(!paused)}>{paused ? t('继续', 'Resume') : t('暂停', 'Pause')}</button>}
        {!finished && <button data-action="speed" aria-label={t('电脑速度', 'Play speed')} onClick={() => setSpeed(speed === 4 ? 1 : speed * 2)}>{speed}×</button>}
        <button data-action="reset" onClick={() => setPanel('restart')}>{buttons.restart}</button>
        {!level && <button onClick={() => setPanel('new')}>{buttons.new}</button>}
      </div>
    </div>
    <div className="sg-field">
      <div className="sg-remark">
        <strong>{clue}</strong>
        <span>{s.revealed[0] ? t('我方 ', 'Us ') + teamTotal + ' ∶ ' + enemyTotal + t(' 对方', ' Them') :
          t('打出探报可提前查明盟友，第三轮自动揭晓。', 'Scout now or learn your ally in round 3.')}</span>
      </div>
      <div className="sg-seats">
        {seats.map(n => {
          const rel = relation(s, n)
          return <div key={n} className="sg-seat" data-current={playing && who === n} data-team={rel}>
            <Portrait hero={s.heroes[n]} />
            <div><b>{names[n]}</b><small>{labels[rel]}</small></div>
            <span title={t('已得印数', 'Seals won')}><i aria-hidden="true">印</i> {s.scores[n]}</span>
          </div>
        })}
      </div>
      <div className="sg-message" aria-live="polite">
        <b>{playing ? turnText : finished ? t('四轮已毕', 'Council closed') : t('本轮结算', 'Round results')}</b>
        <span>{last && s.turn ? describe(last) : t('每轮各出两张。各城声望最高者得印。', 'Play twice per round. Most influence in each city wins its seals.')}</span>
      </div>
      <div className="sg-cities">
        {s.cities.map((city, i) => {
          const top = leader(city)
          const prediction = human ? visiblePreview(s, { city: i, index, skill }) : undefined
          const target = human && card === 'rumor' ? leader(city, 0) : -1
          const uncertain = skill && s.heroes[0] === 5 && !s.revealed[0]
          const delta = target >= 0 && prediction ? prediction.cities[i].points[target] - city.points[target] : 0
          return <button className="sg-city" key={i} data-city={i} disabled={!human} data-hint={hint === i}
            onClick={() => draw({ city: i, index, skill })}>
            <Town index={i} />
            <span className="sg-city-top"><b>{cityName(i)}</b><span>{city.seals} {t('印', city.seals === 1 ? 'seal' : 'seals')}</span></span>
            <span className="sg-influence">{seats.map(n => <span key={n} data-leading={n === top} data-team={relation(s, n)}>
              <small title={name(n)}>{n ? names[n].slice(0, zh ? 1 : 3) : name(n)}</small><b>{city.points[n]}</b>
            </span>)}</span>
            <span className="sg-claim">{human ? <>
              {hint === i && t('建议 ', 'Try ')}{target >= 0 && !uncertain ? name(target) + ' ' + (delta < 0 ? '−' : '+') + Math.abs(delta) + ' · ' : ''}
              {t('你', 'You')} +{prediction?.gain}
            </> : top < 0 ? t('无人进驻', 'Unclaimed') : name(top) + (playing ? t(' 领先', ' leads') : t(' 得印', ' wins'))}</span>
          </button>
        })}
      </div>
      <div className="sg-law">{region[lang + 2]}</div>
    </div>
    {playing ? <>
      <div className="sg-hand">
        {s.hands[0].map((kind, i) => <button key={i} data-card={kind} aria-pressed={i === index}
          disabled={!human} title={tactics[kind][lang + 2]} onClick={() => { select(i); setHint(undefined) }}>
          <Emblem card={kind}/><b>{tactics[kind][lang]}</b>
        </button>)}
        <button type="button" className="sg-skill" data-action="skill" aria-pressed={skill} disabled={!human || s.spent[0]}
          onClick={() => { activate(!skill); setHint(undefined) }}>
          <small>{s.spent[0] ? t('已用', 'Spent') : skill ? t('待发动', 'Armed') : t('限一次', 'Once')}</small>
          <b>{hero[lang+2]}</b>
        </button>
      </div>
      <div className="sg-orders">
        <div><p><b>{tactics[card][lang]}</b>{tactics[card][lang+2]}</p>
          <p><b>{hero[lang+2]}</b>{hero[lang+4]}</p></div>
        <div><button data-action="hint" disabled={!human} onClick={suggest}>{t('提示', 'Hint')}</button>
          <button data-action="auto" aria-pressed={auto} onClick={() => { setAuto(!auto); pause(false); setHint(undefined) }}>
            {auto ? t('接管', 'Take over') : t('托管', 'Auto')}</button></div>
      </div>
    </> : <div className="sg-result" role="status">
      <div><strong>{finished ? (outcome === 'won' ? t('我方胜利', 'Victory') : outcome === 'draw' ? t('势均力敌', 'Draw') : t('对方胜利', 'Defeat')) +
        ' · ' + teamTotal + ' ∶ ' + enemyTotal : t('本轮得印', 'Seals this round')}</strong>
        <p>{s.results.at(-1)?.winners.map((winner, i) => winner < 0 ? cityName(i) + t(' 无主', ' unclaimed') :
          cityName(i) + ' ' + name(winner) + ' +' + s.cities[i].seals).join(' · ')}</p>
      </div>
      <div>
        {finished ? <>
          <button onClick={() => restart(!level)}>{level ? t('再试一次', 'Replay') : t('再来一局', 'Play again')}</button>
          {level && outcome === 'won' && <a href={nextHref ?? '#minigames'}>{nextHref ? t('下一关', 'Next level') : t('回大厅', 'All games')}</a>}
        </> : <button className="sg-next" data-action="next" onClick={() => { pause(false); draw(null) }}>{t('下一轮', 'Next round')} →</button>}
      </div>
    </div>}
    {last && s.turn > 0 && <div className="sg-air" aria-hidden="true">
      <div className="sg-flight" data-tactic={last.card} data-skill={last.skill}>
        <Emblem card={last.card}/><b>{tactics[last.card][lang]}</b>
      </div>
    </div>}
    <dialog className="sg-dialog" ref={dialog} onCancel={() => setPanel(undefined)} aria-label={panel && buttons[panel]}>
      {panel && <>
        <header><h2>{buttons[panel]}</h2><button onClick={() => setPanel(undefined)}>{t('关闭', 'Close')}</button></header>
        {panel === 'help' && <>
          <p>{t('四人分两盟。四轮后，你和盟友的总印数超过另一方即获胜，同分为平局。每人起手只认识一位对手。', 'Two teams of two. After four rounds, win by collecting more seals with your ally than the other team. Ties draw. Each player initially knows one rival.')}</p>
          <p>{t('每轮发五张牌，按座位顺序各出一张，走两圈。先选牌，再点城市，立即结算。轮末每座城由声望最高者取印，同分时率先达到该值者胜。无人进驻的城不计分。', 'Each round everyone gets five cards and takes two turns in seat order. Select a card, then tap a city to commit. The highest influence there wins its seals. First to reach a tied score wins. Empty cities award nothing.')}</p>
          <p>{t('印数跨轮保留。换轮时声望归零，重发手牌，先手顺移。技能整局只可用一次，在选城前点亮。第三轮开始时亮明阵营。', 'Seals carry forward. Each round resets influence, redeals hands and rotates the first player. Arm your skill before choosing a city, once per match. Teams are revealed at round three.')}</p>
          <h3>{t('本局武将', 'Warlords')}</h3>
          {s.heroes.map((n, i) => <p key={n}><b>{names[i]} · {heroes[n][lang+2]} {s.spent[i] && t('（已用）', '(spent)')}</b> {heroes[n][lang+4]}</p>)}
          <h3>{t('计策', 'Tactics')}</h3>
          {Object.values(tactics).map(a => <p key={a[0]}><b>{a[lang]}</b> {a[lang+2]}</p>)}
        </>}
        {panel === 'log' && <>
          {!s.plays.length && <p>{t('尚未出牌。', 'No plays yet.')}</p>}
          {s.plays.map((p, i) => <div key={i}>{i%8===0 && <h3>{t('第 ','Round ') + (i/8+1) + t(' 轮','')}</h3>}
            <p>{describe(p)}</p>
            {i%8===7 && <p><b>{s.results[Math.floor(i/8)].winners.map((n,j) =>
              cityName(j)+' '+(n<0 ? '—' : name(n) + ' +' + s.results[Math.floor(i/8)].values[j])).join(' · ')}</b></p>}
          </div>)}
        </>}
        {panel === 'new' && <>
          <div className="sg-choices">{heroes.map((h, i) => <button key={i} aria-pressed={nextHero===i} onClick={() => chooseHero(i)}><Portrait hero={i}/>{h[lang]}</button>)}</div>
          <p>{heroes[nextHero][lang+2]} · {heroes[nextHero][lang+4]}</p>
          <div className="sg-choices">{regions.map((r, i) => <button key={i} aria-pressed={nextMap===i} onClick={() => chooseMap(i)}>{r[lang]}</button>)}</div>
          <p>{regions[nextMap][lang+2]}</p>
        </>}
        {(panel === 'new' || panel === 'restart') && <>
          <p>{panel === 'new' ? t('另开一局会替换当前对局。', 'Starting a new match replaces the current one.') :
            t('放弃当前进度，按相同的手牌和阵营重新开始？', 'Discard progress and replay with the same deals and teams?')}</p>
          <button className="sg-next" onClick={() => restart(panel === 'new')}>{panel === 'new' ? t('另开一局','Start match') : t('确认重开','Restart match')}</button>
        </>}
      </>}
    </dialog>
  </div>
}
