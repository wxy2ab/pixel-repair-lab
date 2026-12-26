import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import type { Locale } from '../../shared/types'
import { Icon } from '../icons'
import { GameCover } from './GameCover'
import { categories, games, groups, type Group, type MiniGameId } from './gameCatalog'
import type { OpenGame } from './openGameShelf'
import campaigns from 'virtual:mini-game-levels'
import MiniGameCampaign, { campaignProgress, freeName, miniGameLink, resumeStage, useMiniGameProgress } from './MiniGameCampaign'
import MiniGameScreen from './MiniGameScreen'
import './minigames.css'

const NumberGames = lazy(() => import('./NumberGames'))
const Minesweeper = lazy(() => import('./grid-games/Minesweeper'))
const CrystalCascade = lazy(() => import('./grid-games/CrystalCascade'))
const RoyalGames = lazy(() => import('./RoyalGames'))
const StoneGames = lazy(() => import('./StoneGames'))
const ReversiGame = lazy(() => import('./reversi/ReversiGame'))
const StrategyGame = lazy(() => import('./StrategyGame'))
const JumpGame = lazy(() => import('./JumpGame'))
const CardGames = lazy(() => import('./cards/CardGames'))
const HoldemGame = lazy(() => import('./holdem/HoldemGame'))
const BridgeGame = lazy(() => import('./bridge/BridgeGame'))
const SolitaireGame = lazy(() => import('./solitaire/SolitaireGame'))
const AllianceGame = lazy(() => import('./three-kingdoms/AllianceGame'))
const GlyphGarden = lazy(() => import('./GlyphGarden'))
const GateLegion = lazy(() => import('./GateLegion'))
const SkyRunner = lazy(() => import('./SkyRunner'))
const HeroTowers = lazy(() => import('./hero-towers/HeroTowers'))
const KingdomTowers = lazy(() => import('./kingdom-towers/Embed'))
const HordeRush = lazy(() => import('./horde-rush/HordeRush'))
const FlyingDragonLegion = lazy(() => import('./flying-dragon-legion/Embed'))
const DragonClaw = lazy(() => import('./dragon-claw/DragonClaw'))
const StarClaw = lazy(() => import('./star-claw/StarClaw'))
const InterstellarDefense = lazy(() => import('./interstellar-defense/Embed'))
const KingdomGuardian = lazy(() => import('./kingdom-guardian/Embed'))
const FireflyGlen = lazy(() => import('./firefly-glen/FireflyGlen'))
const P0nicGame = lazy(() => import('./P0nicGame'))
const OpenGamePlayer = lazy(() => import('./OpenGamePlayer'))

const fullGames: Partial<Record<MiniGameId, string>> = {
  'hero-towers': 'games/hero-towers/index.html',
  'kingdom-towers': 'games/kingdom-towers/index.html',
  'horde-rush': 'games/horde-rush/index.html',
  'flying-dragon-legion': 'games/flying-dragon-legion/index.html',
  'interstellar-defense': 'games/interstellar-defense/index.html',
  'kingdom-guardian': 'games/kingdom-guardian/index.html',
  'dragon-claw': 'games/dragon-claw/index.html',
  'star-claw': 'games/star-claw/index.html',
  'firefly-glen': 'games/firefly-glen/index.html',
}

function cover(game: typeof games[number]) {
  if (game.id === 'p0nic') return <img className="mini-cover mini-cover-art" loading="lazy"
    src={import.meta.env.BASE_URL + 'open-games/p0nic/icon-512.png'} alt="" />
  if (game.id === 'mistvale') return <img className="mini-cover mini-cover-art" loading="lazy"
    src={import.meta.env.BASE_URL + 'games/mistvale/art/valley.png'} alt="" />
  if (game.id === 'jianghan') return <img className="mini-cover mini-cover-art" loading="lazy"
    src={import.meta.env.BASE_URL + 'games/jianghan/art/title.webp'} alt="" />
  if (game.id === 'cinderwatch') return <img className="mini-cover mini-cover-art" loading="lazy"
    src={import.meta.env.BASE_URL + 'minigames/cinderwatch/cover.svg'} alt="" />
  if (game.id === 'horde-rush') return <img className="mini-cover mini-cover-art" loading="lazy"
    src={new URL('../../../games/horde-rush/art/hero.webp', import.meta.url).href} alt="" />
  if (game.id === 'hero-towers') return <img className="mini-cover mini-cover-art" loading="lazy"
    src={new URL('../../../games/hero-towers/art/keyart.webp', import.meta.url).href} alt="" />
  if (game.id === 'kingdom-towers') return <img className="mini-cover mini-cover-art" loading="lazy"
    src={new URL('../../../games/kingdom-towers/cover.webp', import.meta.url).href} alt="" />
  if (game.id === 'flying-dragon-legion') return <img className="mini-cover mini-cover-art" loading="lazy"
    src={new URL('../../../games/flying-dragon-legion/cover.png', import.meta.url).href} alt="" />
  if (game.id === 'interstellar-defense') return <img className="mini-cover mini-cover-art" loading="lazy"
    src={new URL('../../../games/interstellar-defense/cover.webp', import.meta.url).href} alt="" />
  if (game.id === 'kingdom-guardian') return <img className="mini-cover mini-cover-art" loading="lazy"
    src={new URL('../../../games/kingdom-guardian/cover.webp', import.meta.url).href} alt="" />
  if (game.id === 'dragon-claw') return <img className="mini-cover mini-cover-art" loading="lazy"
    src={new URL('../../../games/dragon-claw/art/ford.webp', import.meta.url).href} alt="" />
  if (game.id === 'star-claw') return <img className="mini-cover mini-cover-art" loading="lazy"
    src={`${import.meta.env.BASE_URL}minigames/star-claw/cover.webp`} alt="" />
  if (game.id === 'firefly-glen') return <img className="mini-cover mini-cover-art" loading="lazy"
    src={import.meta.env.BASE_URL + 'minigames/' + game.id + '/cover.webp'} alt="" />
  return 'layout' in game || game.id === 'glyph-garden' || game.id === 'gate-legion' || game.id === 'sky-runner'
    ? <img className="mini-cover mini-cover-art" loading="lazy" src={import.meta.env.BASE_URL + 'minigames/opengame/' + game.id + '.webp'} alt="" />
    : <GameCover game={game.id} />
}

export default function MiniGames({ hash, locale }: { hash: string; locale: Locale }) {
  const zh = locale === 'zh'
  const fullLink = (id: MiniGameId) => import.meta.env.BASE_URL + fullGames[id] + '?lang=' + locale + '&from=minigames'
  const route = /^#minigames\/([\w-]+)(?:\/([1-9]\d*))?$/.exec(hash)
  const current = games.find(game => game.id === route?.[1])
  const levels = current && campaigns[current.id]
  const stage = levels?.find(item => item.scenario === Number(route?.[2]))
  const next = stage && levels?.[levels.indexOf(stage) + 1]
  const { recent, cleared, remember, rememberFull, complete, lastGame, lastFree, lastFull, freeGames, favorites, toggleFavorite } = useMiniGameProgress()
  const [category, setCategory] = useState<Exclude<Group, 'full'>>('all')
  const group = hash === '#minigames/full' ? 'full' : category
  function selectGroup(next: Group) {
    if (next === 'full') window.location.hash = '#minigames/full'
    else {
      if (group === 'full') window.location.hash = '#minigames'
      setCategory(next)
    }
  }
  const valid = !route?.[2] || Boolean(stage)
  useEffect(() => { if (valid && current) remember(current.id, stage?.id) }, [valid, current, stage, remember])
  const cardTable = current && categories[current.id] === 'cards'
  const [cardWins, countWin] = useState(0)
  const onComplete = useCallback(() => {
    if (stage) complete(stage.id)
    if (cardTable) countWin(n => n + 1)
  }, [stage, complete, cardTable])
  const mode = stage ? { level: stage.scenario, onComplete } : cardTable ? { onComplete } : {}
  function galleryGame(game: typeof games[number]) {
    const list = campaigns[game.id]
    // Keep the quick battle on the original action shelf as well as the classic link on Full Games.
    const full = (game.id === 'dragon-claw' || game.id === 'flying-dragon-legion' || game.id === 'star-claw' || game.id === 'interstellar-defense' || game.id === 'kingdom-guardian' || game.id === 'firefly-glen') && group !== 'full' ? undefined : fullGames[game.id]
    const free = list && freeGames.has(game.id)
    const last = list && !free ? resumeStage(list, recent[game.id], cleared) : undefined
    const { count, text: progress } = campaignProgress(game.id, list, cleared, zh)
    const pinned = favorites.has(game.id)
    const label = (pinned ? (zh ? '取消收藏 ' : 'Unpin ') : (zh ? '收藏 ' : 'Pin ')) + game[locale]
    return <article key={game.id} className="mini-card-wrap">
      <a className="mini-card" href={full ? fullLink(game.id) : miniGameLink(game.id, last)}
        onClick={full ? () => rememberFull(game.id) : undefined} aria-label={game[locale]}>
        {cover(game)}
        <div className="mini-card-copy">
          <h2>{game[locale]}</h2>
          {group === 'full' && game.id === 'hero-towers' && <b>{zh ? '烽火之誓' : 'Oath of the Beacons'}</b>}
          {group === 'full' && game.id === 'kingdom-towers' && <b>{zh ? '众塔长明' : 'The Towers Stand'}</b>}
          {group === 'full' && game.id === 'horde-rush' && <b>{zh ? '烽火归途' : 'Road of Embers'}</b>}
          {group === 'full' && game.id === 'dragon-claw' && <b>{zh ? '断流之誓' : 'Oath of the Sundering'}</b>}
          {group === 'full' && game.id === 'interstellar-defense' && <b>{zh ? '五盏灯' : 'Five Lights'}</b>}
          {group === 'full' && game.id === 'star-claw' && <b>{zh ? '五族星图' : 'Five Races, One Star Chart'}</b>}
          {group === 'full' && game.id === 'firefly-glen' && <b>{zh ? '风来的那天' : 'The Day the Wind Came'}</b>}
          {group === 'full' && game.id === 'firefly-glen' && <p>{zh ? '翻过六年绘本，重访河边长椅。把小镇和居民的往事一起带进无尽时光。' : 'Turn six years of pages, revisit a riverside bench and carry your neighbours’ stories into endless play.'}</p>}
          <p>{game.rule[zh ? 0 : 1]}</p>
          {group === 'full' && game.id === 'dragon-claw' && <p>{zh ? '从两军视角走完十章战役，识破敌将调兵，在无尽远征中选择下一处战场。' :
            'Play both sides of a ten-chapter war, read enemy maneuvers and choose your route on an endless expedition.'}</p>}
          {group === 'full' && game.id === 'interstellar-defense' && <p>{zh ? '点亮五族的灯，走完 80 个任务的战役。守无尽的门，翻军团档案，回放每一场胜负。' :
            'Light the lamps of five peoples in a campaign of 80 tasks, keep an endless watch, browse the legion archive and replay every battle.'}</p>}
          {group === 'full' && game.id === 'star-claw' && <p>{zh ? '在星图上打完五族 55 场战役，率一支舰队远征，或者看两军 AI 对决。战斗随时能存。' :
            'Fight 55 battles across the star chart, lead an expedition or watch two AI armies clash. Save in the middle of any battle.'}</p>}
          {group === 'full' && game.id === 'hero-towers' && <p>{zh ? '挑战支线任务，收集首领图鉴，在成就殿领取奖励。' :
            'Take on side quests, fill your boss codex and claim rewards in the Hall of Achievements.'}</p>}
          {group === 'full' && game.id === 'kingdom-towers' && <p>{zh ? '同一场远征，换了全新的战场：兵将一招一式都看得清，塔会结冰、贴封条、被巨石压住。' :
            'The same campaign on a battlefield built anew: every stroke can be followed, and towers freeze over, are sealed or lie under rubble.'}</p>}
          {group === 'full' && game.id === 'horde-rush' && <p>{zh ? '从双桥镇启程，收集战旗和首领图鉴，挑战十道军令与无尽大军。' :
            'Collect banners and boss records, master ten trials and defend against an endless army.'}</p>}
          <small className="mini-card-progress">{game.id === 'horde-rush' && (zh ? '经典版 · ' : 'Classic · ')}{free && !full && freeName(game.id, zh) + ' · '}{progress}
            {list && <progress value={count} max={list.length} aria-hidden="true" />}
          </small>
          {group === 'full' ? <span className="mini-full-play">{zh ? '进入完整游戏' : 'Play full game'}<Icon name="next" /></span> : <Icon name="next" />}</div>
      </a>
      {full && <a className="mini-classic" href={miniGameLink(game.id, last)}>{zh ? '经典选关' : 'Classic levels'}</a>}
      <button type="button" className="mini-favorite" onClick={() => toggleFavorite(game.id)} title={label} aria-label={label} aria-pressed={pinned}>
        <Icon name="pin" size={19} />
      </button>
    </article>
  }
  if (!current || !valid) {
    const last = games.find(game => game.id === lastGame)
    const list = campaigns[lastGame]
    const resumeFull = last && lastFull && fullGames[last.id]
    const resume = list && !lastFree && !resumeFull ? resumeStage(list, recent[lastGame], cleared) : undefined
    const visible = games.filter(({ id }) => group === 'all' || group === categories[id]
      || (group === 'full' && fullGames[id]) || (group === 'favorites' && favorites.has(id)))
    return <section className="mini-hub">
      <header className="mini-hub-heading"><Icon name="gamepad" size={30} /><h1>{zh ? '小游戏' : 'Mini games'}</h1>
        {last && <a className="mini-continue" href={resumeFull ? fullLink(last.id) : miniGameLink(last.id, resume)}>
          <span>{zh ? '接着玩' : 'Continue'}</span>
          <strong>{resume?.title[locale] ?? last[locale]}</strong>
          {resumeFull ? (zh ? '完整游戏' : 'Full game') :
            !resume && (list || last.id === 'p0nic' || last.id === 'jianghan' ? freeName(last.id, zh) : zh ? '无尽模式' : 'Endless play')}
          <Icon name="next" />
        </a>}
      </header>
      <div className="mini-groups" role="group" aria-label={zh ? '游戏分类' : 'Game categories'}>
        {(Object.keys(groups) as Group[]).map(key => <button type="button" key={key} onClick={() => selectGroup(key)}
          aria-pressed={group === key}>{key === 'favorites' && <Icon name="pin" />}{groups[key][zh ? 0 : 1]}</button>)}
      </div>
      <div className="mini-cards" data-group={group}>{visible.map(galleryGame)}</div>
      {!visible.length && <p className="mini-empty">{zh ? '点游戏封面上的图钉，就能在这里找到它。' : 'Use the pin on a game cover to save it here.'}</p>}
    </section>
  }
  const campaign = levels && <MiniGameCampaign locale={locale} game={current.id} levels={levels} selected={stage} recent={recent[current.id]} cleared={cleared} />
  const classicTitle = current.id === 'horde-rush' ? (zh ? '酷跑塔防' : 'Horde Rush') : current[locale]
  const nextHref = next && miniGameLink(current.id, next)
  const loading = <p className="loading" role="status">{zh ? '正在打开游戏…' : 'Opening game…'}</p>
  return <section className="mini-workbench" data-level={stage?.scenario} key={stage?.id ?? current.id}>
    <a className="mini-back" href="#minigames"><Icon name="previous" />{zh ? '返回小游戏' : 'All mini games'}</a>
    {current.id === 'hero-towers' && <a className="mini-back" href={fullLink(current.id)} onClick={() => rememberFull(current.id)}>{zh ? '打开英雄塔防独立版' : 'Open standalone Hero Towers'}<Icon name="next" /></a>}
    {current.id === 'kingdom-towers' && <a className="mini-back" href={fullLink(current.id)} onClick={() => rememberFull(current.id)}>{zh ? '打开王国塔防独立版' : 'Open standalone Kingdom Towers'}<Icon name="next" /></a>}
    {current.id === 'horde-rush' && <a className="mini-back" href={fullLink(current.id)} onClick={() => rememberFull(current.id)}>{zh ? '打开军团塔防独立版' : 'Open standalone Legion TD'}<Icon name="next" /></a>}
    {current.id === 'firefly-glen' && <a className="mini-back" href={fullLink(current.id)} onClick={() => rememberFull(current.id)}>{zh ? '打开萤谷小镇独立版' : 'Open standalone Firefly Glen'}<Icon name="next" /></a>}
    {current.id === 'flying-dragon-legion' && <a className="mini-back" href={fullLink(current.id)} onClick={() => rememberFull(current.id)}>{zh ? '打开飞龙军团独立版' : 'Open standalone Flying Dragon Legion'}<Icon name="next" /></a>}
    {current.id === 'interstellar-defense' && <a className="mini-back" href={fullLink(current.id)} onClick={() => rememberFull(current.id)}>{zh ? '打开星际保卫战独立版' : 'Open standalone Interstellar Defense'}<Icon name="next" /></a>}
    {current.id === 'kingdom-guardian' && <a className="mini-back" href={fullLink(current.id)} onClick={() => rememberFull(current.id)}>{zh ? '打开王国守护独立版' : 'Open standalone Kingdom Guardian'}<Icon name="next" /></a>}
    {current.id === 'dragon-claw' && <a className="mini-back" href={fullLink(current.id)} onClick={() => rememberFull(current.id)}>{zh ? '打开龙爪军团独立版' : 'Open standalone Dragon Claw Legion'}<Icon name="next" /></a>}
    {current.id === 'star-claw' && <a className="mini-back" href={fullLink(current.id)} onClick={() => rememberFull(current.id)}>{zh ? '打开星爪军团独立版' : 'Open standalone Star Claw Legion'}<Icon name="next" /></a>}
    {'layout' in current ? <>
      <h1>{current[locale]}</h1>{campaign}
      <Suspense fallback={loading}><OpenGamePlayer game={current} locale={locale} stage={stage} nextHref={nextHref} onComplete={mode.onComplete} /></Suspense>
    </> : <MiniGameScreen title={classicTitle} locale={locale} level={stage?.scenario} campaign={campaign} cardWins={cardTable ? cardWins : undefined}
      supportsLandscape={cardTable || categories[current.id] === 'board' || current.id === 'minesweeper' || current.id === 'crystal-cascade'
        || current.id === 'hero-towers' || current.id === 'kingdom-towers' || current.id === 'horde-rush' || current.id === 'dragon-claw' || current.id === 'flying-dragon-legion' || current.id === 'star-claw' || current.id === 'interstellar-defense' || current.id === 'kingdom-guardian' || current.id === 'firefly-glen' || current.id === 'p0nic'}
      cleared={Boolean(stage && cleared.has(stage.id))} nextHref={nextHref}>
      <Suspense fallback={loading}><ClassicGame id={current.id} title={classicTitle} locale={locale} seed={stage?.seed} nextHref={nextHref} {...mode} /></Suspense>
    </MiniGameScreen>}
  </section>
}

function ClassicGame({ id, title, seed, nextHref, ...props }: {
  id: Exclude<MiniGameId, OpenGame['id']>; title: string; locale: Locale; level?: number; seed?: number; nextHref?: string; onComplete?: () => void
}) {
  if (id === '1024' || id === 'sudoku' || id === 'kenken') return <NumberGames game={id} {...props} />
  if (id === 'minesweeper') return <Minesweeper {...props} />
  if (id === 'crystal-cascade') return <CrystalCascade {...props} />
  if (id === 'reversi') return <ReversiGame {...props} nextHref={nextHref} />
  if (id === 'mistvale' || id === 'jianghan') return <StrategyGame id={id} title={title} nextHref={nextHref} {...props} />
  if (id === 'glyph-garden') return <GlyphGarden {...props} nextHref={nextHref} />
  if (id === 'gate-legion') return <GateLegion {...props} nextHref={nextHref} />
  if (id === 'sky-runner') return <SkyRunner {...props} nextHref={nextHref} />
  if (id === 'hero-towers') return <HeroTowers {...props} nextHref={nextHref} />
  if (id === 'kingdom-towers') return <KingdomTowers {...props} nextHref={nextHref} />
  if (id === 'horde-rush') return <HordeRush {...props} nextHref={nextHref} />
  if (id === 'flying-dragon-legion') return <FlyingDragonLegion {...props} nextHref={nextHref} />
  if (id === 'dragon-claw') return <DragonClaw {...props} nextHref={nextHref} />
  if (id === 'star-claw') return <StarClaw {...props} nextHref={nextHref} />
  if (id === 'interstellar-defense') return <InterstellarDefense {...props} nextHref={nextHref} />
  if (id === 'kingdom-guardian') return <KingdomGuardian {...props} nextHref={nextHref} />
  if (id === 'firefly-glen') return <FireflyGlen {...props} nextHref={nextHref} />
  if (id === 'p0nic') return <P0nicGame {...props} />
  if (id === 'chess' || id === 'xiangqi') return <RoyalGames game={id} {...props} />
  if (id === 'three-kingdoms') return <AllianceGame {...props} seed={seed} nextHref={nextHref} />
  if (id === 'holdem') return <HoldemGame {...props} seed={seed} nextHref={nextHref} />
  if (id === 'bridge') return <BridgeGame {...props} seed={seed} nextHref={nextHref} />
  if (id === 'spider' || id === 'freecell') return <SolitaireGame game={id} {...props} seed={seed} nextHref={nextHref} />
  if (id === 'doudizhu' || id === 'guandan' || id === 'shuangkou' || id === 'big-two' || id === 'tractor') return <CardGames game={id} seed={seed} {...props} />
  return id === 'jump' ? <JumpGame {...props} nextHref={nextHref} /> : <StoneGames game={id} {...props} />
}
