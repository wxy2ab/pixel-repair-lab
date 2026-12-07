import { lazy, Suspense, useCallback, useEffect } from 'react'
import type { Locale } from '../../shared/types'
import { Icon } from '../icons'
import { GameCover } from './GameCover'
import { openGameShelf } from './openGameShelf'
import campaigns from 'virtual:mini-game-levels'
import MiniGameCampaign, { miniGameLink, useMiniGameProgress } from './MiniGameCampaign'
import MiniGameScreen from './MiniGameScreen'
import './minigames.css'

const NumberGames = lazy(() => import('./NumberGames'))
const RoyalGames = lazy(() => import('./RoyalGames'))
const StoneGames = lazy(() => import('./StoneGames'))
const JumpGame = lazy(() => import('./JumpGame'))
const CardGames = lazy(() => import('./cards/CardGames'))
const GlyphGarden = lazy(() => import('./GlyphGarden'))
const GateLegion = lazy(() => import('./GateLegion'))
const SkyRunner = lazy(() => import('./SkyRunner'))
const OpenGamePlayer = lazy(() => import('./OpenGamePlayer'))

const games = [
  { id: '1024', zh: '1024', en: '1024', rule: ['滑动方块，合并相同的数字。', 'Slide and merge matching tiles.'] },
  { id: 'kenken', zh: '聪明格', en: 'KenKen', rule: ['让每个算笼里的数字算出目标值。', 'Meet the arithmetic target in every cage.'] },
  { id: 'sudoku', zh: '数独', en: 'Sudoku', rule: ['用 1 至 9 填满每一行、列和宫。', 'Complete every row, column and box.'] },
  { id: 'gomoku', zh: '五子棋', en: 'Gomoku', rule: ['在对手之前连成五子。', 'Build a line of five before your rival.'] },
  { id: 'chess', zh: '国际象棋', en: 'Chess', rule: ['调动棋子，将死对方的王。', 'Coordinate your pieces to deliver checkmate.'] },
  { id: 'xiangqi', zh: '中国象棋', en: 'Xiangqi', rule: ['隔河布阵，擒住对方将帅。', 'Cross the river and corner the general.'] },
  { id: 'go', zh: '围棋', en: 'Go', rule: ['在九路棋盘上围地、提子。', 'Surround territory on a nine-line board.'] },
  { id: 'halma', zh: '跳棋', en: 'Chinese checkers', rule: ['借棋子搭桥，先把全队送入对营。', 'Hop your whole team into the opposite camp.'] },
  { id: 'jump', zh: '跳一跳', en: 'Hop Along', rule: ['按住蓄力，松手跃向下一座平台。', 'Hold to charge and release to land on the next pad.'] },
  { id: 'doudizhu', zh: '斗地主', en: 'Dou Dizhu', rule: ['叫分争地主，或与另一位农民搭档出牌。', 'Bid for landlord or team up with the other farmer.'] },
  { id: 'guandan', zh: '掼蛋', en: 'Guan Dan', rule: ['巧用红心级牌，和对家从 2 打到 A。', 'Use heart wildcards to climb from 2 to ace with your partner.'] },
  { id: 'shuangkou', zh: '双扣', en: 'Shuang Kou', rule: ['与对家配合，争取包揽头两名。', 'Help your partner take the first two places.'] },
  { id: 'big-two', zh: '锄大地', en: 'Big Two', rule: ['从方块 3 起手，用单张、对子和五张牌型抢先出完。', 'Open with the three of diamonds and race to go out with singles, pairs and five-card hands.'] },
  { id: 'tractor', zh: '拖拉机（升级）', en: 'Tractor (Sheng Ji)', rule: ['与对家配合，用主牌和连对赢墩，争夺分牌与底牌。', 'Use trumps and consecutive pairs to win tricks, capture points and secure the kitty with your partner.'] },
  { id: 'glyph-garden', zh: '符花庭园', en: 'Glyph Garden', rule: ['交换相邻花朵，在步数用尽前连锁消除，达到目标分数。', 'Swap blooms and chain matches to reach the target before you run out of moves.'] },
  { id: 'gate-legion', zh: '草原军团', en: 'Gate Legion', rule: ['带队穿过算术门，在终点击败敌军。', 'Lead your squad through arithmetic gates to defeat the final army.'] },
  { id: 'sky-runner', zh: '霓虹天际跑者', en: 'Sky Runner', rule: ['在三条高架轨道间换道，收金币、躲路障。', 'Switch sky lanes, collect coins and dodge obstacles.'] },
  ...openGameShelf,
] as const
export type MiniGameId = typeof games[number]['id']

export default function MiniGames({ hash, locale }: { hash: string; locale: Locale }) {
  const zh = locale === 'zh'
  const route = /^#minigames\/([\w-]+)(?:\/([1-9]\d*))?$/.exec(hash)
  const current = games.find(game => game.id === route?.[1])
  const levels = current && campaigns[current.id]
  const stage = levels?.find(item => item.scenario === Number(route?.[2]))
  const next = stage && levels?.[levels.indexOf(stage) + 1]
  const { recent, cleared, remember, complete } = useMiniGameProgress()
  useEffect(() => { if (stage) remember(stage.game, stage.id) }, [stage, remember])
  const onComplete = useCallback(() => { if (stage) complete(stage.id) }, [stage, complete])
  const mode = stage ? { level: stage.scenario, onComplete } : {}
  function galleryGame(game: typeof games[number]) {
    const list = campaigns[game.id]
    const last = list?.find(level => level.id === recent[game.id]) ?? list?.[0]
    return <a key={game.id} className="mini-card" href={miniGameLink(game.id, last)} aria-label={game[locale]}>
      {'layout' in game || game.id === 'glyph-garden' || game.id === 'gate-legion' || game.id === 'sky-runner'
        ? <img className="mini-cover mini-cover-art" loading="lazy" src={import.meta.env.BASE_URL + 'minigames/opengame/' + game.id + '.webp'} alt="" />
        : <GameCover game={game.id} />}
      <div className="mini-card-copy"><h2>{game[locale]}</h2><p>{game.rule[zh ? 0 : 1]}</p>
        <small className="mini-card-progress">{list ? (zh ? '已通关 ' : 'Cleared ') + list.filter(item => cleared.has(item.id)).length + ' / ' + list.length
          : zh ? '无尽模式' : 'Endless play'}</small><Icon name="next" /></div>
    </a>
  }
  if (!current || (route?.[2] && !stage)) return <section className="mini-hub">
    <header className="mini-hub-heading"><Icon name="gamepad" size={30} /><h1>{zh ? '小游戏' : 'Mini games'}</h1></header>
    <div className="mini-cards">{games.map(galleryGame)}</div>
  </section>
  const campaign = levels && <MiniGameCampaign locale={locale} game={current.id} levels={levels} selected={stage} recent={recent[current.id]} cleared={cleared} />
  const nextHref = next && miniGameLink(current.id, next)
  const loading = <p className="loading" role="status">{zh ? '正在打开游戏…' : 'Opening game…'}</p>
  return <section className="mini-workbench" data-level={stage?.scenario} key={stage?.id ?? current.id}>
    <a className="mini-back" href="#minigames"><Icon name="previous" />{zh ? '返回小游戏' : 'All mini games'}</a>
    {'layout' in current ? <>
      <h1>{current[locale]}</h1>{campaign}
      <Suspense fallback={loading}><OpenGamePlayer game={current} locale={locale} nextHref={nextHref} {...mode} /></Suspense>
    </> : <MiniGameScreen title={current[locale]} locale={locale} level={stage?.scenario} campaign={campaign}
      cleared={Boolean(stage && cleared.has(stage.id))} nextHref={nextHref}>
      <Suspense fallback={loading}><ClassicGame id={current.id} locale={locale} seed={stage?.seed} nextHref={nextHref} {...mode} /></Suspense>
    </MiniGameScreen>}
  </section>
}

function ClassicGame({ id, seed, nextHref, ...props }: {
  id: Exclude<MiniGameId, typeof openGameShelf[number]['id']>; locale: Locale; level?: number; seed?: number; nextHref?: string; onComplete?: () => void
}) {
  if (id === '1024' || id === 'sudoku' || id === 'kenken') return <NumberGames game={id} {...props} />
  if (id === 'glyph-garden') return <GlyphGarden {...props} nextHref={nextHref} />
  if (id === 'gate-legion') return <GateLegion {...props} />
  if (id === 'sky-runner') return <SkyRunner {...props} />
  if (id === 'chess' || id === 'xiangqi') return <RoyalGames game={id} {...props} />
  if (id === 'doudizhu' || id === 'guandan' || id === 'shuangkou' || id === 'big-two' || id === 'tractor') return <CardGames game={id} seed={seed} {...props} />
  return id === 'jump' ? <JumpGame {...props} /> : <StoneGames game={id} {...props} />
}
