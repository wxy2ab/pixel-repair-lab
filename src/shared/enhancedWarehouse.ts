import type { Position, WarehouseCell, WarehouseTarget } from './types'

export const enhancedActions = ['U', 'D', 'L', 'R', 'S', 'u', 'd', 'l', 'r'] as const
export type EnhancedAction = typeof enhancedActions[number]
export const enhancedProgramMoves = {
  up: 'U', down: 'D', left: 'L', right: 'R', swap: 'S',
  nudge_up: 'u', nudge_down: 'd', nudge_left: 'l', nudge_right: 'r',
} as const
export type EnhancedProgramMove = keyof typeof enhancedProgramMoves
type Move = 'U' | 'D' | 'L' | 'R'
export const enhancedSuits = ['H', 'C', 'D', 'S', 'A'] as const
const clockwise: Move[] = ['U', 'R', 'D', 'L']
const arrows = ['^', '>', 'v', '<']
const arrowTiles = (prefix: string) => arrows.map(symbol => prefix + symbol)
export const enhancedRailPorts: Record<string, string> = {
  '--': 'LR', '||': 'UD', 'v>': 'DR', '<v': 'DL', '<^': 'UL', '^>': 'UR',
  '-^': 'ULR', '-v': 'DLR', '<|': 'UDL', '|>': 'UDR',
}
const rotateRail: Record<string, string> = {
  '--': '||', '||': '--', 'v>': '<v', '<v': '<^', '<^': '^>', '^>': 'v>',
  '-^': '|>', '|>': '-v', '-v': '<|', '<|': '-^',
}
export const enhancedTiles = [
  '__', '##', '00', 'OO', '~~', ...Object.keys(enhancedRailPorts), ...arrowTiles('c'), ...arrowTiles('w'),
  ...['.', 'i', 'b', 'd', 'e'].flatMap(prefix => enhancedSuits.map(suit => prefix + suit)),
  'tR', 'tG', 'tB', 'tP', 'tT', 'q0', 'q1', 'x0', 'x1',
]
export const enhancedObjects = ['__', '@1', '@2', ...enhancedSuits.map(suit => '$' + suit), '$X', ...arrowTiles('p'), 'ob']
const tileset = new Set(enhancedTiles), objectset = new Set(enhancedObjects)
export type EnhancedState = {
  width: number; height: number; tiles: string[]; objects: (string | null)[]; states: (boolean | string)[]
  active: 1 | 2; steps: number; pushes: number; fallen: boolean
}
export type EnhancedEvent = {
  kind: 'move' | 'swap' | 'tile' | 'state' | 'fall' | 'switch' | 'blast'
  from?: number; to?: number; cell?: number; object?: string
  before?: string | boolean; after?: string | boolean; via?: 'walk' | 'push' | 'ice' | 'portal' | 'exit'
}
export type EnhancedStep = {
  ok: boolean; state: EnhancedState; events: EnhancedEvent[]; pushed: boolean; loop?: boolean
}
const isPlayer = (o: string | null) => o === '@1' || o === '@2'
const isCrate = (o: string | null) => o?.[0] === '$'
const onRails = (o: string | null) => isCrate(o) || o === 'ob'
const isGoal = (tile: string) => tile[0] === '.' || tile[0] === 'i'
const isIce = (tile: string) => tile === '~~' || tile[0] === 'i'
const solid = (tile: string) => tile === '##' || 'cdqx'.includes(tile[0])
const opposite = (d: Move) => clockwise[(clockwise.indexOf(d) + 2) % 4]
const turn = (glyph: string) => glyph[0] + arrows[(arrows.indexOf(glyph[1]) + 1) % 4]

export function createEnhancedState(design: string): EnhancedState {
  if (typeof design !== 'string') throw new Error('Enhanced design must be a string.')
  const rows = design.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')
  const width = rows[0].length / 4
  if (!Number.isInteger(width) || width < 1 || width > 20 || rows.length > 20) {
    throw new Error('Enhanced board must be a 1–20 by 1–20 rectangle with four characters per cell.')
  }
  const state: EnhancedState = { width, height: rows.length, tiles: [], objects: [], states: [], active: 1, steps: 0, pushes: 0, fallen: false }
  for (let y = 0; y < rows.length; y++) {
    if (rows[y].length !== width * 4) throw new Error(`Enhanced row ${y + 1} does not match the board width.`)
    for (let x = 0; x < width; x++) {
      const tile = rows[y].slice(x * 4, x * 4 + 2), object = rows[y].slice(x * 4 + 2, x * 4 + 4)
      if (!tileset.has(tile) || !objectset.has(object)) throw new Error(`Unknown enhanced cell "${tile + object}" at (${x}, ${y}).`)
      if (solid(tile) && object !== '__' && object[0] !== 'p') throw new Error(`Object on solid tile at (${x}, ${y}).`)
      state.tiles.push(tile)
      state.objects.push(object === '__' ? null : object)
      state.states.push(tile === '00' && isPlayer(object))
    }
  }
  if (state.objects.filter(o => o === '@1').length !== 1 || state.objects.filter(o => o === '@2').length > 1) {
    throw new Error('Enhanced board needs exactly one @1 and at most one @2.')
  }
  if (!state.tiles.some(isGoal)) throw new Error('Enhanced board needs a crate target.')
  for (const suit of enhancedSuits) {
    const required = state.tiles.filter(t => isGoal(t) && t[1] === suit).length
    if (required > state.objects.filter(o => o === '$' + suit).length) throw new Error('Missing matching crate for target ' + suit + '.')
  }
  return state
}

export function encodeEnhancedDesign(s: EnhancedState): string {
  const rows: string[] = []
  for (let y = 0; y < s.height; y++) {
    const start = y * s.width
    rows.push(s.tiles.slice(start, start + s.width).map((t, x) => t + (s.objects[start + x] ?? '__')).join(''))
  }
  return rows.join('\n')
}
export function enhancedRemaining(s: EnhancedState): number {
  return s.tiles.reduce((n, tile, i) => n + Number(isGoal(tile) && s.objects[i] !== '$' + tile[1]), 0)
}
export function isEnhancedSolved(s: EnhancedState): boolean {
  return !s.fallen && s.tiles.some(isGoal) && enhancedRemaining(s) === 0
}
/** A crate or bomb on this cell cannot leave under its own push while pinned. */
export function enhancedPinned(board: Pick<EnhancedState, 'tiles' | 'width'>, i: number): boolean {
  const { tiles, width } = board
  if (i < 0 || i >= tiles.length || tiles[i][0] === 't') return false
  return tiles[i - width] === 'cv' || tiles[i + width] === 'c^'
    || (i % width > 0 && tiles[i - 1] === 'c>') || (i % width < width - 1 && tiles[i + 1] === 'c<')
}
export function enhancedProjection(s: EnhancedState): { tiles: string[]; start: Position; boxes: WarehouseCell[]; targets: WarehouseTarget[] } {
  const position = (i: number): Position => ({ x: i % s.width, y: Math.floor(i / s.width) })
  const colored = (id: string) => id[1] === 'H' ? { color: 'red' as const } : id[1] === 'D' ? { color: 'blue' as const } : {}
  const boxes: WarehouseCell[] = [], targets: WarehouseTarget[] = [], tiles: string[] = []
  for (let y = 0; y < s.height; y++) {
    let row = ''
    for (let x = 0; x < s.width; x++) {
      const i = y * s.width + x, t = s.tiles[i], o = s.objects[i]
      row += solid(t) ? '#' : '.'
      if (o?.[0] === '$') boxes.push(o === '$X' ? { x, y, type: 'blocker' } : { x, y, ...colored(o) })
      if (isGoal(t)) targets.push({ x, y, ...colored(t) })
    }
    tiles.push(row)
  }
  return { tiles, start: position(s.objects.indexOf('@' + s.active)), boxes, targets }
}

const loops = Symbol('mechanism loop')
const portalCache = new WeakMap<string[], number[]>()
function portals(tiles: string[]): number[] {
  let cells = portalCache.get(tiles)
  if (!cells) {
    cells = ['tR', 'tG', 'tB', 'tP', 'tT'].flatMap(color => tiles.flatMap((tile, cell) => tile === color ? [cell] : []))
    portalCache.set(tiles, cells)
  }
  return cells
}
class Transition {
  readonly state: EnhancedState
  readonly events: EnhancedEvent[] = []
  private pending: number[] = []
  private effects = 0
  pushed = false
  constructor(private readonly original: EnhancedState, private readonly trace: boolean) {
    this.state = { ...original, objects: original.objects.slice() }
  }
  emit(event: EnhancedEvent) { if (this.trace) this.events.push(event) }
  at(cell: number, d: Move): number {
    const { width, height } = this.state
    if (cell < 0) return -1
    if (d === 'U') return cell >= width ? cell - width : -1
    if (d === 'D') return cell < (height - 1) * width ? cell + width : -1
    if (d === 'L') return cell % width ? cell - 1 : -1
    return cell % width < width - 1 ? cell + 1 : -1
  }
  private limit() { if (++this.effects > Math.max(128, this.state.tiles.length * 3)) throw loops }
  private tile(cell: number, after: string) {
    const before = this.state.tiles[cell]
    if (before !== after) {
      if (this.state.tiles === this.original.tiles) this.state.tiles = this.state.tiles.slice()
      this.state.tiles[cell] = after
      this.emit({ kind: 'tile', cell, before, after })
    }
  }
  private latch(cell: number, after: boolean | string) {
    const before = this.state.states[cell]
    if (before !== after) {
      if (this.state.states === this.original.states) this.state.states = this.state.states.slice()
      this.state.states[cell] = after
      this.emit({ kind: 'state', cell, before, after })
    }
  }
  private gate(suit: string) {
    const { tiles, objects, states } = this.state
    const plates = tiles.flatMap((t, i) => t === 'b' + suit ? [i] : [])
    if (tiles.some((t, i) => t === 'e' + suit && objects[i])) return
    const pressed = plates.length > 0 && plates.every(i => objects[i] !== null)
    const changed: number[] = []
    for (let i = 0; i < tiles.length; i++) {
      if ((tiles[i] === 'd' + suit || tiles[i] === 'e' + suit) && states[i] !== pressed) {
        this.tile(i, (tiles[i][0] === 'd' ? 'e' : 'd') + suit)
        this.latch(i, pressed)
        changed.push(i)
      }
    }
    this.pending.push(...changed)
  }
  private permits(source: number, dest: number, d: Move, object: string) {
    if (!onRails(object)) return true
    const a = enhancedRailPorts[this.state.tiles[source]], b = enhancedRailPorts[this.state.tiles[dest]]
    return !enhancedPinned(this.state, source) &&
      (!a || a.includes(d)) && (!b || b.includes(opposite(d)))
  }
  private canMove(from: number, d: Move, canPush: boolean) {
    const { tiles, objects } = this.state
    const actor = objects[from], to = this.at(from, d)
    if (!actor || to < 0 || solid(tiles[to])) return false
    if (isPlayer(actor)) {
      const arrow = arrows[clockwise.indexOf(d)]
      if (tiles[from][0] === 'w' && tiles[from][1] !== arrow) return false
      if (tiles[to] === 'w' + arrows[clockwise.indexOf(opposite(d))]) return false
    }
    if (!this.permits(from, to, d, actor)) return false
    const obstacle = objects[to]
    if (!obstacle) return true
    if (!canPush || !isPlayer(actor) || isPlayer(obstacle)) return false
    const dest = this.at(to, d)
    return dest >= 0 && !solid(tiles[dest]) && !objects[dest] && this.permits(to, dest, d, obstacle)
  }
  private mate(cell: number) {
    return this.state.tiles.findIndex((t, i) => i !== cell && t === this.state.tiles[cell])
  }
  private portal(cell: number, incoming: Move) {
    const { tiles, objects } = this.state
    const object = objects[cell], dest = this.mate(cell)
    if (!object || dest < 0 || objects[dest]) return
    this.limit()
    // Avoid entering a neighboring portal whose rider can already exit onto
    // this route. Both riders keep waiting when the exits would depend on each other.
    const reserved = new Set<Move>()
    for (const d of clockwise) {
      const neighbor = this.at(dest, d)
      if (neighbor < 0 || tiles[neighbor][0] !== 't') continue
      const peer = this.mate(neighbor)
      if (peer < 0 || !objects[peer]) continue
      const couldExit = clockwise.some(dir => {
        if (objects[neighbor]) return this.canMove(neighbor, dir, true)
        const landing = this.at(neighbor, dir)
        return landing >= 0 && !solid(tiles[landing]) && !objects[landing]
      })
      if (couldExit) reserved.add(d)
    }
    objects[cell] = null
    objects[dest] = object
    const first = clockwise.indexOf(incoming)
    for (let n = 0; n < 4; n++) {
      const d = clockwise[(first + n) % 4]
      if (reserved.has(d) || !this.canMove(dest, d, true)) continue
      this.emit({ kind: 'move', object, from: cell, to: dest, via: 'portal' })
      this.move(dest, d, true, 'exit')
      return
    }
    objects[cell] = object
    objects[dest] = null
  }
  private wake(changed: number) {
    const { tiles, objects } = this.state
    // A portal exit needs room for the rider and possibly a pushed box.
    // Changes one or two squares along either axis can free a waiting rider.
    for (const cell of portals(tiles)) {
      if (objects[cell] === '@' + this.state.active) continue
      const dx = Math.abs(cell % this.state.width - changed % this.state.width)
      const dy = Math.abs(Math.floor(cell / this.state.width) - Math.floor(changed / this.state.width))
      if (!((dx === 0 && (dy === 1 || dy === 2)) || (dy === 0 && (dx === 1 || dx === 2)))) continue
      const peer = this.mate(cell)
      if (peer >= 0 && objects[peer]) this.portal(peer, 'U')
      else if (objects[cell]) this.portal(cell, 'U')
    }
  }
  private losePlayer(cell: number, object: string) {
    if (object === '@' + this.state.active) {
      const other = this.state.active === 1 ? 2 : 1
      const to = this.state.objects.indexOf('@' + other)
      if (to < 0) this.state.fallen = true
      else { this.state.active = other; this.emit({ kind: 'swap', from: cell, to }) }
    }
  }
  private contact(cell: number, entered: boolean, d: Move) {
    const { tiles, states, objects } = this.state
    const t = tiles[cell], o = objects[cell]
    if (t === '00') {
      if (states[cell]) { this.tile(cell, 'OO'); this.latch(cell, false) }
      else if (entered && isPlayer(o)) this.latch(cell, true)
    } else if (entered && t === 'OO' && !states[cell] && o) {
      if (isCrate(o)) this.latch(cell, o)
      objects[cell] = null
      this.emit({ kind: 'fall', object: o, cell })
      if (isPlayer(o)) this.losePlayer(cell, o)
    } else if (entered && isIce(t) && o) this.move(cell, d, false, 'ice')
    else if (entered && t[0] === 't' && o) this.portal(cell, d)
    else if (t[0] === 'b' && Boolean(states[cell]) !== entered) { this.latch(cell, entered); this.gate(t[1]) }
    else if (t[0] === 'd' || t[0] === 'e') this.gate(t[1])
  }
  move(from: number, d: Move, canPush: boolean, via: 'walk' | 'ice' | 'exit'): boolean {
    if (!this.canMove(from, d, canPush)) return false
    this.limit()
    const { objects, tiles } = this.state
    const to = this.at(from, d), ahead = this.at(to, d)
    const actor = objects[from]!, cargo = objects[to]
    const enteringIce = isIce(tiles[to]), aheadIce = ahead >= 0 && isIce(tiles[ahead])
    if (cargo) {
      objects[ahead] = cargo
      this.emit({ kind: 'move', from: to, to: ahead, object: cargo, via: 'push' })
    }
    objects[from] = null
    objects[to] = actor
    this.emit({ kind: 'move', from, to, object: actor, via })
    if (via === 'walk') this.pushed = Boolean(cargo)
    this.contact(from, false, d)
    const actorSlides = !(enteringIce && isCrate(cargo))
    if (aheadIce && actorSlides) this.contact(to, true, d)
    if (cargo) this.contact(ahead, true, d)
    if (!aheadIce && actorSlides) this.contact(to, true, d)
    this.drainChanges()
    if (cargo) this.wake(ahead)
    this.wake(to)
    this.wake(from)
    return true
  }
  private drainChanges() {
    while (this.pending.length) {
      const changes = this.pending
      this.pending = []
      for (const cell of changes) this.wake(cell)
    }
  }
  nudge(from: number, d: Move) {
    if (this.canMove(from, d, true)) return false
    const cell = this.at(from, d)
    if (cell < 0) return false
    const { tiles, objects } = this.state
    const object = objects[cell]
    if (object?.[0] === 'p') {
      objects[cell] = turn(object)
      this.emit({ kind: 'switch', cell, before: object, after: objects[cell]! })
      const changed = tiles.flatMap((t, i) => t[0] === 'c' ? [i] : [])
      for (const i of changed) this.tile(i, turn(tiles[i]))
      for (const i of changed) this.wake(i)
      return true
    }
    if (tiles[cell] === 'q0' || tiles[cell] === 'q1') {
      this.tile(cell, tiles[cell] === 'q0' ? 'q1' : 'q0')
      for (let i = 0; i < tiles.length; i++) if (rotateRail[tiles[i]] && !onRails(objects[i])) this.tile(i, rotateRail[tiles[i]])
      for (const at of portals(tiles).slice().sort((a, b) => a - b)) {
        if (objects[at] && objects[at] !== '@' + this.state.active) {
          const peer = this.mate(at)
          this.portal(peer >= 0 && objects[peer] ? peer : at, 'U')
        }
      }
      this.drainChanges()
      return true
    }
    if (tiles[cell] !== 'x0') return false
    this.tile(cell, 'x1')
    const blast = new Set<number>()
    for (let i = 0; i < objects.length; i++) if (objects[i] === 'ob') {
      blast.add(i)
      for (const dir of clockwise) {
        const adj = this.at(i, dir)
        if (adj >= 0 && tiles[adj] !== '##') blast.add(adj)
      }
    }
    const released: string[] = []
    for (const i of blast) {
      const o = objects[i], t = tiles[i]
      if (o && (isPlayer(o) || isCrate(o) || o === 'ob')) {
        objects[i] = null
        if (isPlayer(o)) this.losePlayer(i, o)
        if (isCrate(o) && o !== '$X') this.state.fallen = true
      }
      if (t[0] === 'b') { if (this.state.states[i] && !objects[i]) { this.latch(i, false); released.push(t[1]) } }
      else if (t !== '##' && t !== 'OO' && t[0] !== '.' && t[0] !== 'q' && t[0] !== 'x') {
        this.tile(i, t === '00' ? 'OO' : t[0] === 'i' ? '.' + t[1] : '__')
        this.latch(i, false)
      }
      this.emit({ kind: 'blast', cell: i, object: o ?? undefined })
    }
    for (const suit of released) this.gate(suit)
    return true
  }
}

export function stepEnhanced(original: EnhancedState, action: EnhancedAction, recordEvents = true): EnhancedStep {
  const unchanged = { ok: false, state: original, events: [], pushed: false }
  if (original.fallen || !enhancedActions.includes(action)) return unchanged
  const transition = new Transition(original, recordEvents)
  const s = transition.state, from = s.objects.indexOf('@' + s.active)
  if (from < 0) return unchanged
  try {
    if (action === 'S') {
      const active = s.active === 1 ? 2 : 1
      const to = s.objects.indexOf('@' + active)
      if (to < 0) return unchanged
      s.active = active
      transition.emit({ kind: 'swap', from, to })
    } else {
      const d = action.toUpperCase() as Move
      if (action !== d) { if (!transition.nudge(from, d)) return unchanged }
      else {
        if (!transition.move(from, d, true, 'walk')) return unchanged
        s.steps++
        if (transition.pushed) s.pushes++
      }
    }
    return { ok: true, state: s, events: transition.events, pushed: transition.pushed }
  } catch (error) {
    if (error !== loops) throw error
    return { ...unchanged, loop: true }
  }
}
