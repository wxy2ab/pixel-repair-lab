import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import type { Locale } from '../../shared/types'
import { Icon } from '../icons'
import { GameCover } from './GameCover'
import { openGameShelf } from './openGameShelf'
import campaigns from 'virtual:mini-game-levels'
import MiniGameCampaign, { freeName, miniGameLink, resumeStage, useMiniGameProgress } from './MiniGameCampaign'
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
const HordeRush = lazy(() => import('./horde-rush/HordeRush'))
const FlyingDragonLegion = lazy(() => import('./flying-dragon-legion/Embed'))
const DragonClaw = lazy(() => import('./dragon-claw/DragonClaw'))
const StarClaw = lazy(() => import('./star-claw/StarClaw'))
const InterstellarDefense = lazy(() => import('./interstellar-defense/Embed'))
const FireflyGlen = lazy(() => import('./firefly-glen/FireflyGlen'))
const P0nicGame = lazy(() => import('./P0nicGame'))
const OpenGamePlayer = lazy(() => import('./OpenGamePlayer'))

const games = [
  { id: '1024', zh: '1024', en: '1024', rule: ['滑动方块，合并相同的数字。', 'Slide and merge matching tiles.'] },
  { id: 'kenken', zh: '聪明格', en: 'KenKen', rule: ['让每个算笼里的数字算出目标值。', 'Meet the arithmetic target in every cage.'] },
  { id: 'sudoku', zh: '数独', en: 'Sudoku', rule: ['用 1 至 9 填满每一行、列和宫。', 'Complete every row, column and box.'] },
  { id: 'minesweeper', zh: '扫雷', en: 'Minesweeper', rule: ['看数字找出地雷，翻开所有安全格。', 'Read the clues, flag the mines and uncover every safe tile.'] },
  { id: 'crystal-cascade', zh: '晶格落块', en: 'Crystal Cascade', rule: ['旋转晶块，填满整行，挑战经典或连锁模式。', 'Rotate falling crystals and fill rows in Classic or Cascade mode.'] },
  { id: 'gomoku', zh: '五子棋', en: 'Gomoku', rule: ['在对手之前连成五子。', 'Build a line of five before your rival.'] },
  { id: 'reversi', zh: '黑白棋', en: 'Reversi', rule: ['在不规则棋盘上夹住对手的棋子，结束时棋子多的一方获胜。', 'Bracket your rival’s discs on irregular boards and finish with the most discs.'] },
  { id: 'chess', zh: '国际象棋', en: 'Chess', rule: ['调动棋子，将死对方的王。', 'Coordinate your pieces to deliver checkmate.'] },
  { id: 'xiangqi', zh: '中国象棋', en: 'Xiangqi', rule: ['隔河布阵，擒住对方将帅。', 'Cross the river and corner the general.'] },
  { id: 'go', zh: '围棋', en: 'Go', rule: ['在九路棋盘上围地、提子。', 'Surround territory on a nine-line board.'] },
  { id: 'halma', zh: '跳棋', en: 'Chinese checkers', rule: ['借棋子搭桥，先把全队送入对营。', 'Hop your whole team into the opposite camp.'] },
  { id: 'mistvale', zh: '雾河战记', en: 'Mistvale', rule: ['占领村庄，招募部队，带领老兵穿越三界。', 'Capture villages and lead veterans across three realms.'] },
  { id: 'jianghan', zh: '江汉春秋', en: 'Jianghan Chronicles', rule: ['经营城池，调度粮草，在江汉九郡结盟或征战。', 'Govern cities, manage grain and forge alliances or wage war across nine commanderies.'] },
  { id: 'jump', zh: '跳一跳', en: 'Hop Along', rule: ['按住蓄力，松手跃向下一座平台。', 'Hold to charge and release to land on the next pad.'] },
  { id: 'doudizhu', zh: '斗地主', en: 'Dou Dizhu', rule: ['叫分争地主，或与另一位农民搭档出牌。', 'Bid for landlord or team up with the other farmer.'] },
  { id: 'guandan', zh: '掼蛋', en: 'Guan Dan', rule: ['巧用红心级牌，和对家从 2 打到 A。', 'Use heart wildcards to climb from 2 to ace with your partner.'] },
  { id: 'shuangkou', zh: '双扣', en: 'Shuang Kou', rule: ['与对家配合，争取包揽头两名。', 'Help your partner take the first two places.'] },
  { id: 'big-two', zh: '锄大地', en: 'Big Two', rule: ['从方块 3 起手，用单张、对子和五张牌型抢先出完。', 'Open with the three of diamonds and race to go out with singles, pairs and five-card hands.'] },
  { id: 'tractor', zh: '拖拉机（升级）', en: 'Tractor (Sheng Ji)', rule: ['与对家配合，用主牌和连对赢墩，争夺分牌与底牌。', 'Use trumps and consecutive pairs to win tricks, capture points and secure the kitty with your partner.'] },
  { id: 'bridge', zh: '桥牌', en: 'Bridge', rule: ['与搭档叫牌定约，算准赢墩，争取完成定约或击败庄家。', 'Bid with your partner, then make your contract or defeat the declarer.'] },
  { id: 'spider', zh: '蜘蛛纸牌', en: 'Spider Solitaire', rule: ['整理十列牌，把同一花色从 K 到 A 连成八组。', 'Build eight complete suited runs from king down to ace.'] },
  { id: 'three-kingdoms', zh: '三国暗盟', en: 'Three Kingdoms · Secret Pact', rule: ['探明盟友，施展武将计策，四轮争夺三城金印。', 'Find your ally and use your special skill to win seals in three cities.'] },
  { id: 'freecell', zh: '空当接龙', en: 'FreeCell', rule: ['借四个空当调动红黑相间的牌列，同花色从 A 到 K 归位。', 'Use four free cells to sort alternating runs and build each suit up from ace to king.'] },
  { id: 'holdem', zh: '德州扑克', en: "Texas Hold’em", rule: ['看底牌和公共牌，选择跟注、加注或弃牌。', 'Read your hole cards and the board to decide when to call, raise or fold.'] },
  { id: 'glyph-garden', zh: '符花庭园', en: 'Glyph Garden', rule: ['交换相邻花朵，在步数用尽前连锁消除，达到目标分数。', 'Swap blooms and chain matches to reach the target before you run out of moves.'] },
  { id: 'gate-legion', zh: '草原军团', en: 'Gate Legion', rule: ['带队穿过算术门，在终点击败敌军。', 'Lead your squad through arithmetic gates to defeat the final army.'] },
  { id: 'sky-runner', zh: '霓虹天际跑者', en: 'Sky Runner', rule: ['在三条高架轨道间换道，收金币、躲路障。', 'Switch sky lanes, collect coins and dodge obstacles.'] },
  { id: 'hero-towers', zh: '英雄塔防', en: 'Hero Towers', rule: ['跟随艾琳点亮烽火，征战 20 章故事，或在随机地图上迎战无尽大军。', 'Light the beacons with Aileen across 20 chapters, or face endless armies on random maps.'] },
  { id: 'horde-rush', zh: '军团塔防', en: 'Legion TD', rule: ['成千上万的敌军列队狂奔，冲向魔法核心。随处建塔、开兵营，学会守塔、包抄和伏击，再趁乱集火、擂鼓、唤出民团。', 'Thousands of runners charge the magic core in step. Build anywhere, teach your army to hold, flank and ambush, and call for fire, drums and militia in the thick of it.'] },
  { id: 'flying-dragon-legion', zh: '飞龙军团', en: 'Flying Dragon Legion', rule: ['指挥骑兵冲过双桥，跟随飞龙越过城墙，在山谷中夺取敌方核心。', 'Lead a charge across the twin bridges. Ride with your dragons and take the enemy keep.'] },
  { id: 'dragon-claw', zh: '龙爪军团', en: 'Dragon Claw Legion', rule: ['率领蓝方攻城或红方守城，建兵营、养飞龙，用千军万马的兵海攻下敌方核心。', 'Storm the city in blue or hold it in red. Raise camps and dragons and flood the enemy core.'] },
  { id: 'star-claw', zh: '星爪军团', en: 'Star Claw Legion', rule: ['几千名星际士兵隔空对射，兵营自动出兵。争夺散布各处的资源点，攻下敌方核心。', 'Thousands of star soldiers trade fire while your camps keep them coming. Contest the places scattered across the map and take the enemy core.'] },
  { id: 'interstellar-defense', zh: '星际保卫战', en: 'Interstellar Defense', rule: ['五个种族，五十种兵，兵兵有克星。架起雷达看清敌军派了什么，换上克制他们的部队，再把对手撞下悬崖。', 'Five races, fifty kinds of troops, and every one has its nemesis. Raise a radar, see what the enemy sends, answer with what beats it, and throw them off the cliff.'] },
  { id: 'firefly-glen', zh: '萤谷小镇', en: 'Firefly Glen', rule: ['守护云海上的微缩小镇。收集萤火虫的光，用细雨、暖阳和清风实现心愿，看几间小屋长成五座云岛上的城市，大树高过所有屋顶，四季之神也会来送祝福。', 'Look after a tiny town above the clouds. Gather firefly light, grant wishes with rain, sun and wind, and see a few cottages become a city on five isles under a giant tree, blessed by the spirits of the four seasons.'] },
  { id: 'p0nic', zh: '公司修罗场生存', en: 'P0NIC', rule: ['在办公室中抵御一波波敌人，搭配武器与道具生存下去。', 'Survive waves of enemies in the office with weapons and upgrades.'] },
  ...openGameShelf,
] as const
export type MiniGameId = typeof games[number]['id']
const groups = {
  all: ['全部', 'All'], full: ['完整游戏', 'Full Games'], puzzle: ['益智', 'Puzzles'], board: ['棋类', 'Board games'],
  cards: ['牌类', 'Cards'], action: ['动作', 'Action'], favorites: ['收藏', 'Favorites'],
} as const
type Group = keyof typeof groups
const fullGames: Partial<Record<MiniGameId, string>> = {
  'hero-towers': 'games/hero-towers/index.html',
  'horde-rush': 'games/horde-rush/index.html',
  'flying-dragon-legion': 'games/flying-dragon-legion/index.html',
  'interstellar-defense': 'games/interstellar-defense/index.html',
  'dragon-claw': 'games/dragon-claw/index.html',
  'firefly-glen': 'games/firefly-glen/index.html',
}
const categories: Record<MiniGameId, Exclude<Group, 'all' | 'favorites' | 'full'>> = {
  minesweeper: 'puzzle', 'crystal-cascade': 'puzzle',
  '1024': 'puzzle', sudoku: 'puzzle', kenken: 'puzzle', 'glyph-garden': 'puzzle', 'sort-stack': 'puzzle', 'merge-bakery': 'puzzle', 'firefly-glen': 'puzzle',
  gomoku: 'board', reversi: 'board', go: 'board', chess: 'board', xiangqi: 'board', halma: 'board', mistvale: 'board', jianghan: 'board',
  doudizhu: 'cards', guandan: 'cards', shuangkou: 'cards', 'big-two': 'cards', tractor: 'cards',
  bridge: 'cards', spider: 'cards', 'three-kingdoms': 'cards', freecell: 'cards', holdem: 'cards',
  jump: 'action', 'gate-legion': 'action', 'sky-runner': 'action', 'hero-towers': 'action', 'horde-rush': 'action', 'dragon-claw': 'action', 'flying-dragon-legion': 'action', 'star-claw': 'action', 'interstellar-defense': 'action', 'lantern-hop': 'action', 'castle-crush': 'action',
  'tilt-temple': 'action', 'slime-swell': 'action', 'rooftop-roast': 'action', 'starlight-bastion': 'action', cinderwatch: 'action', p0nic: 'action',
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
  if (game.id === 'flying-dragon-legion') return <img className="mini-cover mini-cover-art" loading="lazy"
    src={new URL('../../../games/flying-dragon-legion/cover.png', import.meta.url).href} alt="" />
  if (game.id === 'interstellar-defense') return <img className="mini-cover mini-cover-art" loading="lazy"
    src={new URL('../../../games/interstellar-defense/cover.webp', import.meta.url).href} alt="" />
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
    const full = (game.id === 'dragon-claw' || game.id === 'flying-dragon-legion' || game.id === 'interstellar-defense' || game.id === 'firefly-glen') && group !== 'full' ? undefined : fullGames[game.id]
    const free = list && freeGames.has(game.id)
    const last = list && !free ? resumeStage(list, recent[game.id], cleared) : undefined
    const count = list?.filter(item => cleared.has(item.id)).length ?? 0
    const pinned = favorites.has(game.id)
    const label = (pinned ? (zh ? '取消收藏 ' : 'Unpin ') : (zh ? '收藏 ' : 'Pin ')) + game[locale]
    const progress = count === list?.length ? (zh ? '全部通关' : 'All cleared') : (zh ? '已通关' : 'Cleared')
    return <article key={game.id} className="mini-card-wrap">
      <a className="mini-card" href={full ? fullLink(game.id) : miniGameLink(game.id, last)}
        onClick={full ? () => rememberFull(game.id) : undefined} aria-label={game[locale]}>
        {cover(game)}
        <div className="mini-card-copy">
          <h2>{game[locale]}</h2>
          {group === 'full' && game.id === 'hero-towers' && <b>{zh ? '烽火之誓' : 'Oath of the Beacons'}</b>}
          {group === 'full' && game.id === 'horde-rush' && <b>{zh ? '烽火归途' : 'Road of Embers'}</b>}
          {group === 'full' && game.id === 'dragon-claw' && <b>{zh ? '断流之誓' : 'Oath of the Sundering'}</b>}
          {group === 'full' && game.id === 'firefly-glen' && <b>{zh ? '风来的那天' : 'The Day the Wind Came'}</b>}
          {group === 'full' && game.id === 'firefly-glen' && <p>{zh ? '翻过六年绘本，重访河边长椅。把小镇和居民的往事一起带进无尽时光。' : 'Turn six years of pages, revisit a riverside bench and carry your neighbours’ stories into endless play.'}</p>}
          <p>{game.rule[zh ? 0 : 1]}</p>
          {group === 'full' && game.id === 'dragon-claw' && <p>{zh ? '从两军视角走完十章战役，识破敌将调兵，在无尽远征中选择下一处战场。' :
            'Play both sides of a ten-chapter war, read enemy maneuvers and choose your route on an endless expedition.'}</p>}
          {group === 'full' && game.id === 'hero-towers' && <p>{zh ? '挑战支线任务，收集首领图鉴，在成就殿领取奖励。' :
            'Take on side quests, fill your boss codex and claim rewards in the Hall of Achievements.'}</p>}
          {group === 'full' && game.id === 'horde-rush' && <p>{zh ? '从双桥镇启程，收集战旗和首领图鉴，挑战十道军令与无尽大军。' :
            'Collect banners and boss records, master ten trials and defend against an endless army.'}</p>}
          <small className="mini-card-progress">{game.id === 'horde-rush' && (zh ? '经典版 · ' : 'Classic · ')}{free && !full && freeName(game.id, zh) + ' · '}{list ? progress + ' ' + count + ' / ' + list.length
            : game.id === 'p0nic' || game.id === 'jianghan' ? freeName(game.id, zh) : zh ? '无尽模式' : 'Endless play'}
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
    {current.id === 'horde-rush' && <a className="mini-back" href={fullLink(current.id)} onClick={() => rememberFull(current.id)}>{zh ? '打开军团塔防独立版' : 'Open standalone Legion TD'}<Icon name="next" /></a>}
    {current.id === 'firefly-glen' && <a className="mini-back" href={fullLink(current.id)} onClick={() => rememberFull(current.id)}>{zh ? '打开萤谷小镇独立版' : 'Open standalone Firefly Glen'}<Icon name="next" /></a>}
    {current.id === 'flying-dragon-legion' && <a className="mini-back" href={fullLink(current.id)} onClick={() => rememberFull(current.id)}>{zh ? '打开飞龙军团独立版' : 'Open standalone Flying Dragon Legion'}<Icon name="next" /></a>}
    {current.id === 'interstellar-defense' && <a className="mini-back" href={fullLink(current.id)} onClick={() => rememberFull(current.id)}>{zh ? '打开星际保卫战独立版' : 'Open standalone Interstellar Defense'}<Icon name="next" /></a>}
    {current.id === 'dragon-claw' && <a className="mini-back" href={fullLink(current.id)} onClick={() => rememberFull(current.id)}>{zh ? '打开龙爪军团独立版' : 'Open standalone Dragon Claw Legion'}<Icon name="next" /></a>}
    {'layout' in current ? <>
      <h1>{current[locale]}</h1>{campaign}
      <Suspense fallback={loading}><OpenGamePlayer game={current} locale={locale} stage={stage} nextHref={nextHref} onComplete={mode.onComplete} /></Suspense>
    </> : <MiniGameScreen title={classicTitle} locale={locale} level={stage?.scenario} campaign={campaign} cardWins={cardTable ? cardWins : undefined}
      supportsLandscape={cardTable || categories[current.id] === 'board' || current.id === 'minesweeper' || current.id === 'crystal-cascade'
        || current.id === 'hero-towers' || current.id === 'horde-rush' || current.id === 'dragon-claw' || current.id === 'flying-dragon-legion' || current.id === 'star-claw' || current.id === 'interstellar-defense' || current.id === 'firefly-glen' || current.id === 'p0nic'}
      cleared={Boolean(stage && cleared.has(stage.id))} nextHref={nextHref}>
      <Suspense fallback={loading}><ClassicGame id={current.id} title={classicTitle} locale={locale} seed={stage?.seed} nextHref={nextHref} {...mode} /></Suspense>
    </MiniGameScreen>}
  </section>
}

function ClassicGame({ id, title, seed, nextHref, ...props }: {
  id: Exclude<MiniGameId, typeof openGameShelf[number]['id']>; title: string; locale: Locale; level?: number; seed?: number; nextHref?: string; onComplete?: () => void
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
  if (id === 'horde-rush') return <HordeRush {...props} nextHref={nextHref} />
  if (id === 'flying-dragon-legion') return <FlyingDragonLegion {...props} nextHref={nextHref} />
  if (id === 'dragon-claw') return <DragonClaw {...props} nextHref={nextHref} />
  if (id === 'star-claw') return <StarClaw {...props} nextHref={nextHref} />
  if (id === 'interstellar-defense') return <InterstellarDefense {...props} nextHref={nextHref} />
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
