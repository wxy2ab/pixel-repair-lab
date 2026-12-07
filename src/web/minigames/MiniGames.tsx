import { lazy, Suspense } from 'react'
import type { Locale } from '../../shared/types'
import { Icon } from '../icons'
import { GameCover } from './GameCover'
import './minigames.css'

const NumberGames = lazy(() => import('./NumberGames'))
const RoyalGames = lazy(() => import('./RoyalGames'))
const StoneGames = lazy(() => import('./StoneGames'))
const JumpGame = lazy(() => import('./JumpGame'))
const CardGames = lazy(() => import('./cards/CardGames'))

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
] as const
export type MiniGameId = typeof games[number]['id']

export default function MiniGames({ hash, locale }: { hash: string; locale: Locale }) {
  const zh = locale === 'zh'
  const current = games.find(game => hash === '#minigames/' + game.id)
  if (!current) return <section className="mini-hub">
    <header className="mini-hub-heading"><Icon name="gamepad" size={30} /><h1>{zh ? '小游戏' : 'Mini games'}</h1></header>
    <div className="mini-cards">{games.map(game =>
      <a key={game.id} className="mini-card" href={'#minigames/' + game.id} aria-label={game[locale]}>
        <GameCover game={game.id} />
        <div className="mini-card-copy"><h2>{game[locale]}</h2><p>{game.rule[zh ? 0 : 1]}</p><Icon name="next" /></div>
      </a>)}</div>
  </section>
  const { id } = current
  return <section className="mini-workbench" key={id}>
    <a className="mini-back" href="#minigames"><Icon name="previous" />{zh ? '返回小游戏' : 'All mini games'}</a>
    <h1>{current[locale]}</h1>
    <Suspense fallback={<p className="loading" role="status">{zh ? '正在打开游戏…' : 'Opening game…'}</p>}>
      {id === '1024' || id === 'sudoku' || id === 'kenken' ? <NumberGames game={id} locale={locale} />
        : id === 'chess' || id === 'xiangqi' ? <RoyalGames game={id} locale={locale} />
        : id === 'doudizhu' || id === 'guandan' || id === 'shuangkou' ? <CardGames game={id} locale={locale} />
        : id === 'jump' ? <JumpGame locale={locale} /> : <StoneGames game={id} locale={locale} />}
    </Suspense>
  </section>
}
