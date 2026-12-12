import { Chess, type Move as ChessMove, type Square as WesternSquare } from 'chess.js'
import { Chess as Xiangqi, type Move as XiangqiMove, type Square as XiangqiSquare } from '@weshell/xiangqi.js'

export type RoyalKind = 'chess' | 'xiangqi'
export type Side = 'w' | 'b'
export type RoyalMove = ChessMove | XiangqiMove
type Marker = 'castle' | 'enPassant' | 'promotion' | 'screen' | 'horse' | 'elephant'

/** Mark the unobvious parts of a move, keeping the engine's list as the only legal targets. */
export function moveMarkers(kind: RoyalKind, source: string, piece: string, side: Side, legal: RoyalMove[],
  occupied: ReadonlyMap<string, Side>) {
  const markers = new Map<string, Marker>()
  if (kind === 'chess') {
    for (const move of legal) {
      if (!('san' in move)) continue
      if (move.isKingsideCastle() || move.isQueensideCastle()) markers.set(move.to, 'castle')
      else if (move.isEnPassant()) markers.set(move.to, 'enPassant')
      else if (move.isPromotion()) markers.set(move.to, 'promotion')
    }
    return markers
  }
  const file = source.charCodeAt(0), rank = Number(source[1])
  const square = (x: number, y: number) => String.fromCharCode(file + x) + (rank + y)
  if (piece === 'c') {
    for (const { to, captured } of legal) {
      if (!captured) continue
      const dx = Math.sign(to.charCodeAt(0) - file), dy = Math.sign(Number(to[1]) - rank)
      for (let i = 1; i <= 9; i++) {
        const at = square(dx * i, dy * i)
        if (at === to) break
        if (occupied.has(at)) { markers.set(at, 'screen'); break }
      }
    }
  }
  if (piece === 'n' || piece === 'b') {
    for (const dx of [-2, -1, 1, 2]) for (const dy of [-2, -1, 1, 2]) {
      if (Math.abs(dx) + Math.abs(dy) !== (piece === 'n' ? 3 : 4)) continue
      const to = square(dx, dy)
      if (!/^[a-i][0-9]$/.test(to) || occupied.get(to) === side) continue
      if (piece === 'b' && (side === 'w' ? rank + dy > 4 : rank + dy < 5)) continue
      const via = square(Math.trunc(dx / 2), Math.trunc(dy / 2))
      if (occupied.has(via)) markers.set(via, piece === 'n' ? 'horse' : 'elephant')
    }
  }
  return markers
}
export type RoyalResult = { winner?: Side; reason: 'mate' | 'trapped' | 'stalemate' | 'material' | 'repetition' | 'quiet' | 'longCheck' | 'longChase' }
export const opposite = (side: Side): Side => side === 'w' ? 'b' : 'w'
const positionKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ')
const value: Record<string, number> = { p: 100, n: 320, b: 330, r: 510, q: 925, k: 12000, c: 350, a: 160 }
function pieceValue(type: string, kind: RoyalKind) {
  if (kind === 'xiangqi' && type === 'b') return 160
  return value[type]
}

// Check new legal capture threats, including discovered attacks. Keep identities
// through the cycle so that two identical horses on different files stay distinct.
function chaseTargets(fen: string, ply: XiangqiMove, ids: Map<string, string>) {
  const fields = fen.split(' ')
  fields[1] = ply.color
  const probe = new Xiangqi(fields.join(' '), { skipValidation: true })
  fields[1] = opposite(ply.color)
  const opponent = new Xiangqi(fields.join(' '), { skipValidation: true })
  const targets = new Set<string>()
  for (const capture of probe.moves({ verbose: true })) {
    if (!capture.captured || capture.captured === 'k' || capture.piece === 'p' || capture.piece === 'k') continue
    if (capture.captured === 'p' && (ply.color === 'w' ? +capture.to[1] >= 5 : +capture.to[1] <= 4)) continue
    if (capture.piece === capture.captured && opponent.moves({ square: capture.to, verbose: true }).some(m => m.to === capture.from)) continue
    // WXF 20.6: a horse or cannon may not perpetually chase even a guarded chariot.
    if (!(capture.captured === 'r' && (capture.piece === 'c' || capture.piece === 'n'))) {
      probe.move(capture)
      const guarded = probe.moves({ verbose: true }).some(reply => reply.to === capture.to && reply.captured)
      probe.undo()
      if (guarded) continue
    }
    targets.add(ids.get(capture.to)!)
  }
  return targets
}

function perpetualChaser(cycle: XiangqiMove[], side: Side) {
  if (cycle.some(move => move.color === side && move.isCheck)) return false
  // Positions reached by the opponent matter: a piece that was threatened all
  // along is not being chased by an unrelated back-and-forth move.
  const ids = new Map<string, string>()
  for (const p of new Xiangqi(cycle[0].before).board().flat()) if (p) ids.set(p.square, p.square)
  let common: Set<string> | undefined
  for (const move of cycle) {
    const prior = move.color === side ? chaseTargets(move.before, move, ids) : undefined
    const moving = ids.get(move.from)!
    ids.delete(move.from)
    ids.set(move.to, moving)
    if (!prior) continue
    const after = chaseTargets(move.after, move, ids)
    const threats = new Set([...after].filter(id => !prior.has(id)))
    common = common ? new Set([...common].filter(id => threats.has(id))) : threats
    if (!common.size) return false
  }
  return Boolean(common?.size)
}

function xiangqiRepetition(cycle: XiangqiMove[]): RoyalResult {
  const checking = (side: Side) => cycle.filter(m => m.color === side).every(m => m.isCheck)
  const redChecks = checking('w'), blackChecks = checking('b')
  if (redChecks !== blackChecks) return { winner: redChecks ? 'b' : 'w', reason: 'longCheck' }
  if (!redChecks) {
    const redChases = perpetualChaser(cycle, 'w'), blackChases = perpetualChaser(cycle, 'b')
    if (redChases !== blackChases) return { winner: redChases ? 'b' : 'w', reason: 'longChase' }
  }
  return { reason: 'repetition' }
}

export class RoyalMatch {
  readonly engine: Chess | Xiangqi
  readonly moves: RoyalMove[] = []
  private readonly keys: string[]
  constructor(readonly kind: RoyalKind, fen?: string) {
    this.engine = kind === 'chess' ? new Chess(fen) : new Xiangqi(fen)
    this.keys = [positionKey(this.engine.fen())]
  }
  legal() { return this.engine.moves({ verbose: true }) as RoyalMove[] }
  play(from: string, to: string, promotion?: string) {
    const move = this.engine.move({ from, to, promotion })
    this.moves.push(move)
    this.keys.push(positionKey(this.engine.fen()))
    return move
  }
  undo() {
    if (!this.moves.length) return
    this.engine.undo()
    this.moves.pop()
    this.keys.pop()
  }
  private repetitions() {
    return this.keys.filter(key => key === this.keys.at(-1)).length
  }
  claimable(): 'repetition' | 'quiet' | undefined {
    if (this.kind !== 'chess') return
    if (this.repetitions() >= 3) return 'repetition'
    if (this.engine.isDrawByFiftyMoves()) return 'quiet'
  }
  claimWith(move: RoyalMove): 'repetition' | 'quiet' | undefined {
    if (this.kind !== 'chess') return
    const key = positionKey(move.after)
    if (this.keys.filter(previous => previous === key).length >= 2) return 'repetition'
    if (Number(move.after.split(' ')[4]) >= 100) return 'quiet'
  }
  result(): RoyalResult | undefined {
    if (this.engine.isCheckmate()) {
      return { winner: opposite(this.engine.turn()), reason: this.engine.isCheck() ? 'mate' : 'trapped' }
    }
    if (this.engine.isStalemate()) return { reason: 'stalemate' }
    if (this.engine.isInsufficientMaterial()) return { reason: 'material' }
    const count = this.repetitions()
    if (this.kind === 'chess') {
      if (count >= 5) return { reason: 'repetition' }
      if (Number(this.engine.fen().split(' ')[4]) >= 150) return { reason: 'quiet' }
    } else {
      if (count >= 3) {
        const indices = this.keys.flatMap((key, i) => key === this.keys.at(-1) ? [i] : [])
        return xiangqiRepetition(this.moves.slice(indices.at(-3)!) as XiangqiMove[])
      }
      if (this.engine.board().flat().every(p => !p || ['k', 'a', 'b'].includes(p.type))) return { reason: 'material' }
      // Natural move count: a capture restarts it; only ten checking moves
      // from each player count towards the 100 plies (50 rounds).
      const counts = { w: 0, b: 0 }
      let quiet = 0
      for (let i = this.moves.length - 1; i >= 0; i--) {
        const move = this.moves[i] as XiangqiMove
        if (move.captured) break
        if (!move.isCheck || ++counts[move.color] <= 10) quiet++
        if (quiet >= 100) return { reason: 'quiet' }
      }
    }
  }
}

export function computerMove(match: RoyalMatch): RoyalMove | undefined {
  const board = match.engine, options = match.legal(), side = board.turn()
  let best: RoyalMove | undefined, bestScore = -Infinity
  for (const option of options) {
    board.move(option)
    try {
      const replies = board.moves({ verbose: true }) as RoyalMove[]
      if (!replies.length && (match.kind === 'xiangqi' || board.isCheck())) return option
      const promotion = 'promotion' in option ? option.promotion : undefined
      const gain = (option.captured ? pieceValue(option.captured, match.kind) : 0) + (promotion ? value[promotion] - value.p : 0)
      let risk = 0
      for (const reply of replies) {
        if (!reply.captured) continue
        let loss = pieceValue(reply.captured, match.kind)
        board.move(reply)
        try {
          if (board.isAttacked(reply.to as XiangqiSquare & WesternSquare, side)) loss -= pieceValue(reply.piece, match.kind)
        } finally { board.undo() }
        risk = Math.max(risk, loss)
      }
      const x = option.to.charCodeAt(0) - 97, y = Number(option.to[1])
      const center = match.kind === 'chess' ? 3.5 : 4
      const advance = (y - Number(option.from[1])) * (side === 'w' ? 1 : -1)
      const development = (option.piece === 'n' || option.piece === 'p' ? advance * 4 : 0) - Math.abs(x - center) * 2
      const repeats = match.moves.filter(m => m.from === option.from && m.to === option.to).length
      const score = gain - risk + development + (board.isCheck() ? 8 : 0) - repeats * 18 + (option.flags.includes('k') ? 18 : 0)
      if (score > bestScore) { bestScore = score; best = option }
    } finally { board.undo() }
  }
  return best
}
