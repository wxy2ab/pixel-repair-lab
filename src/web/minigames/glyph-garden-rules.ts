import { arcadeRandom } from './arcadeRandom'

export const GARDEN_SIZE = 7
export const GARDEN_TARGET = 2200
export const GARDEN_MOVES = 24
export const ORCHID_SCORE = 900
const cells = GARDEN_SIZE * GARDEN_SIZE
const maxFrozenCells = 4
const originalGarden = { target: GARDEN_TARGET, moves: GARDEN_MOVES, orchidScore: ORCHID_SCORE,
  flower: 0, harvest: 0, orders: 0, fourOrders: [] as number[], beds: [] as number[], bedGoal: 0, doubleFrostTurn: 18, seed: undefined as number | undefined }

export function gardenCourse(level: number) {
  const tier = Math.floor((level - 1) / 10)
  const seed = Math.imul(level, 15485863) + 1283
  const random = arcadeRandom(seed + 3817)
  const bedGoal = tier === 1 || tier >= 3 ? tier : 0
  const beds = new Set<number>()
  if (bedGoal) {
    while (beds.size < bedGoal + 3) beds.add(Math.floor(random() * cells))
  }
  const withinChapter = (level - 1) % 10
  const orders = 12 + 3 * tier + Math.max(tier > 0 ? 1 : 0, Math.floor(withinChapter / 2))
  return { target: 8000 + 300 * (level - 1), moves: orders + 8 + tier, orchidScore: 800 - tier * 100,
    orders, fourOrders: tier >= 3 ? [7, 16] : tier >= 1 ? [7] : [],
    flower: (level + tier) % (tier === 4 ? 5 : 4), harvest: tier >= 2 ? 3 * tier + 1 + level % 3 : 0,
    beds: [...beds], bedGoal, doubleFrostTurn: tier >= 3 ? 14 : 18, seed }
}

/** Use the four opening species so every order can be planned before the orchid unlocks. */
export function gardenOrderFlower(course: typeof originalGarden, orderIndex: number) {
  return (course.flower + orderIndex) % 4
}

export function gardenOrderLength(course: typeof originalGarden, orderIndex: number) {
  return course.fourOrders.includes(orderIndex) ? 4 : 3
}

export type GardenItem = 'bomb' | 'laser' | 'vortex' | 'steps'

export interface GardenState {
  course: typeof originalGarden
  ordersFilled: number
  harvested: number
  bedsLeft: number[]
  refills: number
  board: number[]
  score: number
  moves: number
  turnsPlayed: number
  frost: number[]
  thawed: number[]
  frostAdded: number[]
  frostPending: boolean
  chain: number
  matched: number[]
  falls: number[]
  gain: number
  turnGain: number
  longest: number
  reshuffled: boolean
  inventory: Record<GardenItem, number>
  activeItem: GardenItem | null
  lastReward: GardenItem | null
  rewards: GardenItem[]
  stepsRescued: boolean
  status: 'playing' | 'won' | 'lost'
}

const flowerMilestones = [{ turn: 5, species: 5 }, { turn: 8, species: 6 }, { turn: 16, species: 7 }]

export function gardenSpecies(state: Pick<GardenState, 'turnsPlayed' | 'course' | 'score'>) {
  let species = state.score >= state.course.orchidScore ? 5 : 4
  for (const bloom of flowerMilestones) if (state.turnsPlayed >= bloom.turn) species = bloom.species
  return species
}

interface GardenMilestone { turn: number; species?: number; frost?: number; layers?: number }

function frostWave(turn: number, course: typeof originalGarden) {
  if (turn < 6 || (turn - 6) % 4 !== 0) return undefined
  return { turn, frost: turn >= 14 ? 2 : 1, layers: turn >= course.doubleFrostTurn ? 2 : 1 }
}

export function gardenNextMilestone(state: GardenState): GardenMilestone | null {
  if (state.status !== 'playing') return null
  const species = gardenSpecies(state)
  for (let turn = state.turnsPlayed + 1; ; turn++) {
    const bloom = flowerMilestones.find(entry => entry.turn === turn && entry.species > species)
    const frost = frostWave(turn, state.course)
    if (bloom || frost) return { ...bloom, ...frost, turn }
  }
}

function visitGardenRuns(board: readonly number[], minimum: number, visit: (start: number, stride: number, length: number) => void) {
  for (let line = 0; line < GARDEN_SIZE; line++) {
    for (const stride of [1, GARDEN_SIZE]) {
      const first = stride === 1 ? line * GARDEN_SIZE : line
      let start = 0
      for (let k = 1; k <= GARDEN_SIZE; k++) {
        if (k < GARDEN_SIZE && board[first + k * stride] === board[first + start * stride]) continue
        if (k - start >= minimum) visit(first + start * stride, stride, k - start)
        start = k
      }
    }
  }
}

export function gardenMatches(board: readonly number[], minimum = 3) {
  const matches = new Set<number>()
  visitGardenRuns(board, minimum, (start, stride, length) => {
    for (let k = 0; k < length; k++) matches.add(start + k * stride)
  })
  return [...matches]
}

export function gardenComboReward(board: readonly number[]): GardenItem | null {
  let lines = 0
  let longest = 0
  visitGardenRuns(board, 3, (_start, _stride, length) => {
    lines++
    longest = Math.max(longest, length)
  })
  if (lines < 2) return longest >= 5 ? 'bomb' : null
  if (longest >= 5) return 'steps'
  return longest === 4 ? 'vortex' : 'laser'
}

export function gardenNeighbors(a: number, b: number) {
  if (a < 0 || b < 0 || a >= cells || b >= cells) return false
  return Math.abs(Math.floor(a / GARDEN_SIZE) - Math.floor(b / GARDEN_SIZE)) +
    Math.abs(a % GARDEN_SIZE - b % GARDEN_SIZE) === 1
}

function swapped(board: readonly number[], a: number, b: number) {
  const next = [...board]
  next[a] = board[b]
  next[b] = board[a]
  return next
}

/** The input is settled, so a valid swap must create a line through an exchanged flower. */
export function findGardenMove(board: readonly number[], flower?: number, minimum = 3, frost?: readonly number[]): [number, number] | undefined {
  for (let a = 0; a < cells; a++) {
    for (const b of [a + 1, a + GARDEN_SIZE]) {
      if (!gardenNeighbors(a, b) || board[a] === board[b] || frost?.[a] || frost?.[b]) continue
      const next = swapped(board, a, b)
      if (gardenMatches(next, minimum).some(i => flower === undefined || next[i] === flower)) return [a, b]
    }
  }
}

export function gardenHasMove(board: readonly number[], frost?: readonly number[]) {
  return findGardenMove(board, undefined, 3, frost) !== undefined
}

function newBoard(species: number, random: () => number, frost?: readonly number[]) {
  const kinds = Array.from({ length: species }, (_, kind) => kind)
  for (let attempt = 0; attempt <= 8; attempt++) {
    const board: number[] = []
    for (let i = 0; i < cells; i++) {
      const row = Math.floor(i / GARDEN_SIZE), col = i % GARDEN_SIZE
      // After a series of unlucky boards, seed a swappable 2-by-3 patch and fill around it.
      if (attempt === 8 && row < 2 && col < 3) {
        board.push((row + col) % 2)
        continue
      }
      const allowed = kinds.filter(k =>
        !(col >= 2 && board[i - 1] === k && board[i - 2] === k) &&
        !(row >= 2 && board[i - GARDEN_SIZE] === k && board[i - 2 * GARDEN_SIZE] === k))
      board.push(allowed[Math.floor(random() * allowed.length)])
    }
    if (gardenHasMove(board, frost)) return board
  }
  // Both edge pairs of rows have five independent winning swaps. At most four cells are frozen.
  return Array.from({ length: cells }, (_, i) => {
    const row = Math.floor(i / GARDEN_SIZE), col = i % GARDEN_SIZE
    return row < 2 || row >= GARDEN_SIZE - 2 ? (row + col) % 2 : 2 + (row + col) % (species - 2)
  })
}

export function startGarden(random = Math.random, level?: number): GardenState {
  const course = level ? gardenCourse(level) : originalGarden
  const layout = course.seed === undefined ? random : arcadeRandom(course.seed)
  return { course, ordersFilled: 0, harvested: 0, bedsLeft: course.beds, refills: 0, board: newBoard(4, layout), score: 0, moves: course.moves, chain: 0, matched: [],
    turnsPlayed: 0, frost: Array<number>(cells).fill(0), thawed: [], frostAdded: [], frostPending: false,
    falls: [], gain: 0, turnGain: 0, longest: 0, reshuffled: false, status: 'playing',
    inventory: { bomb: 0, laser: 0, vortex: 0, steps: 0 }, activeItem: null, lastReward: null, rewards: [], stepsRescued: false }
}

export function swapFlowers(state: GardenState, a: number, b: number): GardenState {
  if (state.status !== 'playing' || !state.moves || state.matched.length || !gardenNeighbors(a, b) || state.board[a] === state.board[b] || state.frost[a] || state.frost[b]) return state
  const board = swapped(state.board, a, b)
  const matched = gardenMatches(board)
  if (!matched.length) return state
  const { course } = state
  let ordersFilled = state.ordersFilled
  if (ordersFilled < course.orders) {
    const orderFlower = gardenOrderFlower(course, ordersFilled)
    const minimum = gardenOrderLength(course, ordersFilled)
    const qualifying = minimum === 3 ? matched : gardenMatches(board, minimum)
    if (qualifying.some(i => board[i] === orderFlower)) ordersFilled++
  }
  const turnsPlayed = state.turnsPlayed + 1
  return { ...state, board, moves: state.moves - 1, ordersFilled, turnsPlayed,
    thawed: [], frostAdded: [], frostPending: Boolean(frostWave(turnsPlayed, course)),
    matched, chain: 1, falls: [], gain: 0, turnGain: 0, reshuffled: false,
    activeItem: null, lastReward: null, rewards: [], stepsRescued: false }
}

/** Prefer the requested order, then unfinished tile and harvest goals. Never look ahead at the seeded refills. */
export function gardenHint(state: GardenState) {
  const { course } = state
  const bedsNeeded = Math.max(0, course.bedGoal - (course.beds.length - state.bedsLeft.length))
  const flowersNeeded = Math.max(0, course.harvest - state.harvested)
  const options: { cells: [number, number]; fillsOrder: boolean; beds: number; flowers: number; blooms: number }[] = []
  for (let a = 0; a < cells; a++) {
    for (const b of [a + 1, a + GARDEN_SIZE]) {
      const swap = swapFlowers(state, a, b)
      if (swap === state) continue
      const fillsOrder = swap.ordersFilled > state.ordersFilled
      const beds = Math.min(bedsNeeded, swap.matched.filter(i => state.bedsLeft.includes(i)).length)
      const flowers = Math.min(flowersNeeded, swap.matched.filter(i => swap.board[i] === course.flower).length)
      const blooms = swap.matched.length
      options.push({ cells: [a, b], fillsOrder, beds, flowers, blooms })
    }
  }
  options.sort((a, b) => Number(b.fillsOrder) - Number(a.fillsOrder) || b.beds - a.beds || b.flowers - a.flowers || b.blooms - a.blooms)
  return options.at(0)
}

export function gardenItemCells(board: readonly number[], item: GardenItem, cell: number): number[] {
  if (item === 'steps' || !Number.isInteger(cell) || cell < 0 || cell >= cells) return []
  const row = Math.floor(cell / GARDEN_SIZE)
  const col = cell % GARDEN_SIZE
  const matched: number[] = []
  for (let i = 0; i < cells; i++) {
    const dx = Math.abs(i % GARDEN_SIZE - col)
    const dy = Math.abs(Math.floor(i / GARDEN_SIZE) - row)
    if ((item === 'bomb' && dx <= 1 && dy <= 1) ||
        (item === 'laser' && (dx === 0 || dy === 0)) ||
        (item === 'vortex' && board[i] === board[cell])) matched.push(i)
  }
  return matched
}

export function useGardenItem(state: GardenState, item: GardenItem, cell?: number): GardenState {
  if (state.status !== 'playing' || state.matched.length || !(state.inventory[item] > 0)) return state
  const inventory = { ...state.inventory, [item]: state.inventory[item] - 1 }
  const feedback = { falls: [], gain: 0, turnGain: 0, reshuffled: false, lastReward: null, rewards: [], stepsRescued: false, thawed: [], frostAdded: [] }
  if (item === 'steps') return { ...state, ...feedback, inventory, activeItem: null, moves: state.moves + 2 }
  const matched = cell === undefined ? [] : gardenItemCells(state.board, item, cell)
  if (!matched.length) return state
  return { ...state, ...feedback, inventory, activeItem: item, matched, chain: 1 }
}

export function settleGarden(state: GardenState, random = Math.random): GardenState {
  if (state.status !== 'playing' || !state.matched.length) return state
  const removed = new Set(state.matched)
  const gain = removed.size * 40 * state.chain
  const score = state.score + gain
  const reward = state.activeItem ? null : gardenComboReward(state.board)
  let inventory = state.inventory
  if (reward) inventory = { ...inventory, [reward]: inventory[reward] + 1 }
  const { course } = state
  const harvested = state.harvested + state.matched.filter(i => state.board[i] === course.flower).length
  const bedsLeft = state.bedsLeft.filter(i => !removed.has(i))
  const thawed: number[] = []
  let frost = state.frost
  for (let i = 0; i < cells; i++) {
    if (frost[i] && state.matched.some(cell => cell === i || gardenNeighbors(cell, i))) thawed.push(i)
  }
  if (thawed.length) {
    frost = [...frost]
    for (const cell of thawed) frost[cell]--
  }
  const species = gardenSpecies({ course, turnsPlayed: state.turnsPlayed, score })
  const refill = course.seed === undefined ? random : arcadeRandom(course.seed + Math.imul(state.refills + 1, 32452843))
  let board = [...state.board]
  const falls = Array<number>(cells).fill(0)
  let refillCell = 0
  for (let col = 0; col < GARDEN_SIZE; col++) {
    let bottom = GARDEN_SIZE - 1
    for (let row = bottom; row >= 0; row--) {
      const from = row * GARDEN_SIZE + col
      if (removed.has(from)) continue
      const to = bottom * GARDEN_SIZE + col
      board[to] = state.board[from]
      falls[to] = bottom-- - row
    }
    const gaps = bottom + 1
    for (let row = bottom; row >= 0; row--) {
      const to = row * GARDEN_SIZE + col
      board[to] = Math.floor(refill() * species)
      refillCell = to
      falls[to] = gaps
    }
  }
  // Introduce the new bloom on its turn even if the refill happened to draw only older flowers.
  if (state.chain === 1 && !state.activeItem && flowerMilestones.some(m => m.turn === state.turnsPlayed)
      && !board.includes(species - 1)) board[refillCell] = species - 1
  const matched = gardenMatches(board)
  const reachedGoal = state.ordersFilled >= course.orders && score >= course.target && harvested >= course.harvest
    && course.beds.length - bedsLeft.length >= course.bedGoal
  const stepsRescued = !matched.length && !reachedGoal && state.moves === 0 && inventory.steps > 0
  if (stepsRescued) inventory = { ...inventory, steps: inventory.steps - 1 }
  const moves = stepsRescued ? 2 : state.moves
  const status = matched.length ? 'playing' : reachedGoal ? 'won' : moves === 0 ? 'lost' : 'playing'
  const frostAdded: number[] = []
  const wave = !matched.length && status === 'playing' && state.frostPending ? frostWave(state.turnsPlayed, course) : undefined
  if (wave) {
    const available = frost.map((_, i) => i).filter(i => !frost[i] && !thawed.includes(i))
    const count = Math.min(wave.frost, maxFrozenCells - frost.filter(Boolean).length)
    if (count > 0) frost = [...frost]
    for (let i = 0; i < count; i++) {
      const [cell] = available.splice(Math.floor(refill() * available.length), 1)
      frost[cell] = i === 0 ? wave.layers : 1
      frostAdded.push(cell)
    }
  }
  const reshuffled = !matched.length && status === 'playing' && !gardenHasMove(board, frost)
  if (reshuffled) board = newBoard(species, refill, frost)
  return { ...state, harvested, bedsLeft, refills: state.refills + 1, board, score, gain, matched, chain: state.chain + (matched.length ? 1 : 0), falls: reshuffled ? [] : falls,
    turnGain: state.turnGain + gain, longest: Math.max(state.longest, state.chain),
    reshuffled, status, moves, inventory, activeItem: null, lastReward: reward ?? state.lastReward,
    frost, thawed, frostAdded, frostPending: Boolean(matched.length && state.frostPending),
    rewards: reward ? [...state.rewards, reward] : state.rewards, stepsRescued }
}
