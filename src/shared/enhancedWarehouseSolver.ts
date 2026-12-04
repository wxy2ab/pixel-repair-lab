import { createEnhancedState, enhancedRailPorts as railPorts, isEnhancedSolved, stepEnhanced, type EnhancedAction, type EnhancedState } from './enhancedWarehouse'

export type EnhancedSolveOptions = {
  maxStates?: number; maxMs?: number; signal?: AbortSignal
  reference?: string; initial?: EnhancedState | string
}
export type EnhancedSolveResult = { status: 'solved' | 'unsolvable' | 'limit'; actions: string; expanded: number }

const moves = ['U', 'D', 'L', 'R'] as const
const isTarget = (t: string) => t[0] === '.' || t[0] === 'i'
const isPlayer = (o: string | null) => o?.startsWith('@')
const getState = (s: EnhancedState | string) => typeof s === 'string' ? createEnhancedState(s) : s

export function replayEnhanced(initial: EnhancedState, actions: string): EnhancedState | null {
  let state = initial
  for (const action of actions) {
    const next = stepEnhanced(state, action as EnhancedAction, false)
    if (!next.ok || next.state.fallen) return null
    state = next.state
  }
  return state
}

function neighbors(s: EnhancedState): number[][] {
  return s.tiles.map((_, i) => [
    i >= s.width ? i - s.width : -1, i < s.width * (s.height - 1) ? i + s.width : -1,
    i % s.width ? i - 1 : -1, i % s.width + 1 < s.width ? i + 1 : -1,
  ])
}

function railPush(tiles: string[], from: number, to: number, d: number): boolean {
  return (!railPorts[tiles[from]] || railPorts[tiles[from]].includes(moves[d])) &&
    (!railPorts[tiles[to]] || railPorts[tiles[to]].includes(moves[d ^ 1]))
}

// Remove magnetic locks and all but the two uniquely colored crates. Keep both
// people, their walking space and fixed rail ports. Reverse walking and pushing
// distances in this easier puzzle are a lower bound for the actual room.
function dualWalkingBound(s: EnhancedState, adjacent: number[][], budget: number, stopped: () => boolean) {
  const cells: number[] = [], ids = new Int16Array(s.tiles.length).fill(-1)
  function include(at: number) {
    if (at < 0 || ids[at] >= 0 || s.tiles[at] === '##' || s.tiles[at][0] === 'c') return
    ids[at] = cells.length
    cells.push(at)
  }
  include(s.objects.indexOf('@1'))
  include(s.objects.indexOf('@2'))
  for (let i = 0; i < cells.length; i++) {
    if (cells.length ** 4 > 524288) return null
    adjacent[cells[i]].forEach(include)
  }
  const size = cells.length
  const goals = cells.filter(i => isTarget(s.tiles[i]) && s.tiles.indexOf(s.tiles[i]) === s.tiles.lastIndexOf(s.tiles[i]) &&
    s.objects.filter(o => o === '$' + s.tiles[i][1]).length === 1).slice(0, 2)
  if (goals.length !== 2) return null
  const [aGoal, bGoal] = goals.map(at => ids[at]), boxes = goals.map(at => '$' + s.tiles[at][1])
  const adjacentIds = cells.map(at => adjacent[at].map(next => next < 0 ? -1 : ids[next]))
  const canPush = cells.map(at => adjacent[at].map((next, d) => next >= 0 && railPush(s.tiles, at, next, d)))
  const dist = new Int32Array(size ** 4).fill(-1), queue = new Uint32Array(dist.length)
  let tail = 0
  const key = (p: number, q: number, a: number, b: number) => ((Math.min(p, q) * size + Math.max(p, q)) * size + a) * size + b
  function add(p: number, q: number, a: number, b: number, cost: number) {
    const k = key(p, q, a, b)
    if (dist[k] < 0) { dist[k] = cost; queue[tail++] = k }
  }
  for (let p = 0; p < size; p++) for (let q = p + 1; q < size; q++) {
    if (p !== aGoal && q !== aGoal && p !== bGoal && q !== bGoal) add(p, q, aGoal, bGoal, 0)
  }
  for (let head = 0; head < tail; head++) {
    if (head % 512 === 0 && (tail > budget || stopped())) return null
    let k = queue[head]
    const cost = dist[k] + 1, b = k % size
    k = Math.floor(k / size)
    const a = k % size
    k = Math.floor(k / size)
    const q = k % size, p = Math.floor(k / size)
    for (const actor of [p, q]) {
      const other = actor === p ? q : p
      for (let d = 0; d < 4; d++) {
        const prev = adjacentIds[actor][d ^ 1], next = adjacentIds[actor][d]
        if (prev < 0 || prev === other || prev === a || prev === b) continue
        add(prev, other, a, b, cost)
        if (canPush[actor][d] && (next === a || next === b)) {
          add(prev, other, next === a ? actor : a, next === b ? actor : b, cost)
        }
      }
    }
  }
  return (state: EnhancedState) => {
    const d = dist[key(ids[state.objects.indexOf('@1')], ids[state.objects.indexOf('@2')],
      ids[state.objects.indexOf(boxes[0])], ids[state.objects.indexOf(boxes[1])])]
    return d >= 0 ? d : Infinity
  }
}

function samePosition(a: EnhancedState, b: EnhancedState) {
  return a.width === b.width && a.height === b.height && a.active === b.active && a.fallen === b.fallen &&
    a.tiles.every((t, i) => t === b.tiles[i] && a.objects[i] === b.objects[i] && a.states[i] === b.states[i])
}

/** A bounded local search from the actual gameplay state, including every mechanism latch. */
export function solveEnhancedWarehouse(input: string | EnhancedState, options: EnhancedSolveOptions = {}): EnhancedSolveResult {
  const start = getState(input), deadline = performance.now() + (options.maxMs ?? 8500)
  const max = Math.min(options.maxStates ?? 180000, Math.max(1000, Math.floor(16000000 / start.tiles.length)))
  const stopped = () => !!options.signal?.aborted || performance.now() >= deadline
  let expanded = 0
  const result = (status: EnhancedSolveResult['status'], actions = '') => ({ status, actions, expanded })
  if (isEnhancedSolved(start)) return result('solved')
  if (start.fallen) return result('unsolvable')
  if (stopped() || max < 1) return result('limit')
  if (options.reference) {
    let suffix = options.reference
    if (options.initial) {
      let history: EnhancedState | null = getState(options.initial)
      for (let i = 0; i < suffix.length && history; i++) {
        if (samePosition(start, history)) { suffix = suffix.slice(i); break }
        history = replayEnhanced(history, suffix[i])
        if ((i & 127) === 127 && stopped()) return result('limit')
      }
    }
    let verified: EnhancedState | null = start
    for (let i = 0; i < suffix.length; i++) {
      verified = replayEnhanced(verified, suffix[i])
      if (!verified) break
      if (isEnhancedSolved(verified)) return result('solved', suffix.slice(0, i + 1))
      if ((i & 127) === 127 && stopped()) return result('limit')
    }
  }
  const adj = neighbors(start)
  const dual = start.objects.includes('@1') && start.objects.includes('@2')
  const hasNudge = start.objects.some(o => o?.[0] === 'p') || start.tiles.some(t => t[0] === 'q' || t === 'x0')
  const fastTravel = start.tiles.some(t => t[0] === 't' || t[0] === 'i' || t === '~~')
  const blast = start.tiles.includes('x0'), valve = start.tiles.some(t => t[0] === 'q')
  const walkable = (at: number) => at >= 0 && start.tiles[at] !== '##' &&
    !(!blast && start.tiles[at][0] === 'c') && !'qx'.includes(start.tiles[at][0])
  const goals = start.tiles.flatMap((t, i) => isTarget(t) ? [i] : [])
  const tables = fastTravel || blast ? [] : goals.map(goal => {
    const distances = new Int16Array(start.tiles.length).fill(-1), queue = [goal]
    distances[goal] = 0
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head]
      for (let d = 0; d < 4; d++) {
        const prev = adj[cell][d ^ 1]
        if (!walkable(prev) || !walkable(adj[prev][d ^ 1]) || distances[prev] >= 0) continue
        if (!valve && !railPush(start.tiles, prev, cell, d)) continue
        distances[prev] = distances[cell] + 1
        queue.push(prev)
      }
    }
    return { box: '$' + start.tiles[goal][1], distances }
  })
  const dualMagnet = dual && start.tiles.some(t => t[0] === 'c') &&
    start.tiles.every(t => t === '__' || t === '##' || t[0] === 'c' || t[0] === '.' || !!railPorts[t])
  const walking = dualMagnet ? dualWalkingBound(start, adj, max, stopped) : null
  function estimate(s: EnhancedState) {
    let bound = 0
    for (const { box, distances } of tables) {
      let best = Infinity
      for (let i = s.objects.indexOf(box); i >= 0; i = s.objects.indexOf(box, i + 1)) {
        if (distances[i] >= 0) best = Math.min(best, distances[i])
      }
      bound += best
    }
    return walking ? Math.max(bound, walking(s)) : bound
  }
  const plain = !dual && start.tiles.every(t => ['##', '__', 'OO'].includes(t) || t[0] === '.' || !!railPorts[t]) &&
    start.objects.every(o => !o || o === '@1' || o === '@2' || o[0] === '$')
  // Within this static room arbitrary walking changes nothing but the active cell.
  function region(s: EnhancedState, collect: boolean) {
    const actor = s.objects.indexOf('@' + s.active), queue = [actor], paths: (string | undefined)[] = []
    paths[actor] = ''
    let lowest = actor
    const pushes: string[] = []
    for (let head = 0; head < queue.length; head++) {
      const at = queue[head]
      for (let d = 0; d < 4; d++) {
        const next = adj[at][d]
        if (next < 0 || paths[next] !== undefined || s.tiles[next] === '##') continue
        if (s.objects[next]) {
          const dest = adj[next][d]
          if (collect && dest >= 0 && s.tiles[dest] !== '##' && (!s.objects[dest] || dest === actor) &&
            railPush(s.tiles, next, dest, d)) pushes.push(paths[at]! + moves[d])
        } else if (s.tiles[next] !== 'OO' || s.states[next]) {
          paths[next] = collect ? paths[at]! + moves[d] : ''
          queue.push(next)
          lowest = Math.min(lowest, next)
        }
      }
    }
    return { lowest, pushes }
  }
  const dynamic = start.tiles.flatMap((t, i) => (blast || ['00', 'OO', '~~'].includes(t) || 'cbdexqi'.includes(t[0]) ||
    valve && railPorts[t]) ? [i] : [])
  // Pack occupied cells and the mutable terrain/latches. Counters never
  // influence the next move in this ruleset. Player identities obey the same rules.
  function key(s: EnhancedState) {
    let k = plain ? String(region(s, false).lowest) : dual && !dualMagnet ? '' : String(s.objects.indexOf('@' + s.active))
    for (let i = 0; i < s.objects.length; i++) {
      const obj = s.objects[i]
      if (obj && !(plain && isPlayer(obj))) k += String.fromCharCode(i + 256) + (isPlayer(obj) ? '@' : obj)
    }
    for (const i of dynamic) if (s.tiles[i] !== start.tiles[i] || s.states[i] !== start.states[i]) {
      k += String.fromCharCode(i + 1024) + s.tiles[i] + String(s.states[i])
    }
    return k
  }
  type Node = { parent: number; move: string; cost: number; key: string; state: EnhancedState }
  const seen = new Map<string, number>(), parents: number[] = [], incoming: string[] = []
  const buckets = new Map<number, { index: number; node: Node }[]>()
  let first = Infinity
  // Steps are the primary score. At equal walking cost prefer shorter input
  // sequences; in a finite search no simple route can contain 2*max extra inputs.
  const stepUnit = plain || !(hasNudge || dual) ? 1 : 2 * max + 1
  const weight = plain ? 3 : stepUnit
  const enqueue = (node: Node, bound: number) => {
    const i = parents.push(node.parent) - 1
    incoming.push(node.move)
    const priority = node.cost + weight * bound
    const bucket = buckets.get(priority)
    if (bucket) bucket.push({ index: i, node })
    else buckets.set(priority, [{ index: i, node }])
    first = Math.min(first, priority)
    seen.set(node.key, node.cost)
  }
  const initialBound = estimate(start)
  if (!Number.isFinite(initialBound)) return result('unsolvable')
  enqueue({ parent: -1, move: '', state: start, cost: 0, key: key(start) }, initialBound)
  const reached = (index: number) => {
    const route: string[] = []
    for (let i = index; parents[i] !== -1; i = parents[i]) route.push(incoming[i])
    return result('solved', route.reverse().join(''))
  }
  let capped = false
  while (buckets.size) {
    if ((expanded & 31) === 0 && stopped()) return result('limit')
    if (!buckets.has(first)) {
      first = Infinity
      for (const priority of buckets.keys()) first = Math.min(first, priority)
    }
    const bucket = buckets.get(first)!, { index, node } = bucket.pop()!
    if (!bucket.length) buckets.delete(first)
    if (seen.get(node.key) !== node.cost) continue
    expanded++
    if (isEnhancedSolved(node.state)) return reached(index)
    const state = node.state
    const tryAction = (action: string, next: EnhancedState) => {
      if (next.fallen) return
      const steps = next.steps - state.steps
      const freeInputs = stepUnit === 1 ? 0 : action.length - steps
      const k = key(next), cost = node.cost + (plain ? 1 : steps * stepUnit + freeInputs)
      if ((seen.get(k) ?? Infinity) <= cost) return
      const dist = estimate(next)
      if (Number.isFinite(dist)) enqueue({ parent: index, move: action, state: next, cost, key: k }, dist)
    }
    if (plain) {
      for (const action of region(state, true).pushes) {
        const next = replayEnhanced(state, action)
        if (next) tryAction(action, next)
      }
    } else {
      const other = state.active === 1 ? 2 : 1
      const actors = dual && state.objects.includes('@' + other) ? [state, { ...state, active: other as 1 | 2 }] : [state]
      for (const actor of actors) {
        const pos = actor.objects.indexOf('@' + actor.active), swap = actor === state ? '' : 'S'
        for (let d = 0; d < 4; d++) {
          const at = adj[pos][d]
          if (at < 0) continue
          let a: EnhancedAction = moves[d]
          let next = stepEnhanced(actor, a, false)
          if (!next.ok && hasNudge && (actor.objects[at]?.[0] === 'p' || actor.tiles[at][0] === 'q' || actor.tiles[at] === 'x0')) {
            a = moves[d].toLowerCase() as EnhancedAction
            next = stepEnhanced(actor, a, false)
          }
          if (next.loop) capped = true
          if (next.ok) tryAction(swap + a, next.state)
        }
      }
    }
    if (parents.length >= max) return result('limit')
  }
  return result(capped ? 'limit' : 'unsolvable')
}
