import { cageMatches, startMerge, type Cage, type MergeBoard, type NumberPuzzle } from './numberPuzzles'

const prefix = 'pixel-repair-lab:mini-numbers:'
export const runKey = prefix + '1024'

export function saveNumberSession(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(prefix + key)
    else localStorage.setItem(prefix + key, JSON.stringify(value))
  } catch { /* Games also work when local storage is unavailable. */ }
}

function natural(n: number) { return Number.isSafeInteger(n) && n >= 0 }

export function lastFreePuzzle(game: string, count: number) {
  try {
    const index = Number(localStorage.getItem(prefix + game + ':free-index'))
    if (natural(index) && index < count) return index
  } catch { /* Fall back to the first puzzle. */ }
  return 0
}

export type MergeRun = {
  board: MergeBoard; earned: number; best: number; streak: number; longest: number; celebrate: boolean; lastGain: number
  beforeRestart?: MergeRun
}

export function newRun(best = 0): MergeRun {
  return { board: startMerge(), earned: 0, best, streak: 0, longest: 0, celebrate: false, lastGain: 0 }
}

function count(n: number) { return natural(n) ? n : 0 }

/** Only a broken grid invalidates the position. Repair optional counters independently. */
function restoreRun(saved: MergeRun | undefined, record: number): MergeRun | undefined {
  if (!saved?.board) return
  const { board } = saved
  if (!Array.isArray(board.cells) || board.cells.length !== 16 ||
    !board.cells.every(n => n === 0 || (natural(n) && n >= 2 && Number.isInteger(Math.log2(n))))) return
  const score = count(board.score), moves = count(board.moves)
  const earned = Math.max(score, count(saved.earned))
  const streak = Math.min(moves, count(saved.streak))
  const merged = Array.isArray(board.merged) ? board.merged.filter(i => natural(i) && i < 16).slice(0, 8) : []
  const lastGain = saved.lastGain ?? merged.reduce((sum, i) => sum + board.cells[i], 0)
  return { board: { cells: board.cells, moves, score, spawned: -1, merged: [] }, earned,
    best: Math.max(record, earned, count(saved.best)), streak, longest: Math.min(moves, Math.max(streak, count(saved.longest))),
    lastGain: Math.min(earned, count(lastGain)), celebrate: false }
}

export function loadRun() {
  let best = 0
  try {
    best = count(Number(localStorage.getItem(runKey + ':best')))
    const saved: MergeRun | null = JSON.parse(localStorage.getItem(runKey) ?? 'null')
    if (!saved) return newRun(best)
    best = Math.max(best, count(saved.best))
    const run = restoreRun(saved, best)
    const backup = restoreRun(saved.beforeRestart, best)
    if (!run) return backup ?? newRun(best)
    if (!run.board.moves && backup) run.beforeRestart = backup
    return run
  } catch { /* Ignore missing or corrupt saves. */ }
  return newRun(best)
}

export function saveRun(run: MergeRun) {
  saveNumberSession('1024', run)
  try {
    if (run.best > count(Number(localStorage.getItem(runKey + ':best')))) localStorage.setItem(runKey + ':best', String(run.best))
  } catch { /* A score is also stored within the run. */ }
}

/** A purchase changes the balance, never the score already earned. */
export function advanceRun(run: MergeRun, board: MergeBoard): MergeRun {
  if (board === run.board) return run
  const gain = board.score - run.board.score
  const earned = run.earned + Math.max(0, gain)
  const streak = gain > 0 ? run.streak + 1 : 0
  return { board, earned, best: Math.max(run.best, earned), streak, longest: Math.max(streak, run.longest), lastGain: Math.max(0, gain),
    celebrate: run.celebrate || (Math.max(...run.board.cells) < 1024 && Math.max(...board.cells) >= 1024) }
}

export type PuzzleDraft = { values: number[]; notes: number[]; selected: number }

export function emptyDraft(puzzle: NumberPuzzle): PuzzleDraft {
  return { values: puzzle.givens, notes: puzzle.givens.map(() => 0), selected: puzzle.givens.indexOf(0) }
}

export function loadDraft(key: string, puzzle: NumberPuzzle) {
  try {
    const saved = localStorage.getItem(prefix + key)
    if (!saved) return emptyDraft(puzzle)
    const draft: PuzzleDraft = JSON.parse(saved)
    const { values, notes, selected } = draft
    const { size, givens } = puzzle
    if (Array.isArray(values) && Array.isArray(notes) && values.length === givens.length && notes.length === givens.length
      && natural(selected) && selected < givens.length
      && values.every((n, i) => natural(n) && n <= size && (!givens[i] || n === givens[i]))
      && notes.every((mask, i) => natural(mask) && mask < (1 << size) && (!values[i] || (!givens[i] && values[i] !== puzzle.solution[i]) || mask === 0))) return draft
  } catch { /* Ignore missing or corrupt saves. */ }
  return emptyDraft(puzzle)
}

export function sharesUnit(puzzle: NumberPuzzle, a: number, b: number) {
  const { size, cages } = puzzle
  const row = Math.floor(a / size), col = a % size, r = Math.floor(b / size), c = b % size
  return row === r || col === c || (!cages && Math.floor(row / 3) === Math.floor(r / 3) && Math.floor(col / 3) === Math.floor(c / 3))
}

function fitsUnit(puzzle: NumberPuzzle, board: number[], index: number, digit: number) {
  return !board.some((n, i) => i !== index && n === digit && sharesUnit(puzzle, i, index))
}

/** Each KenKen cage contains at most four cells. Enumerate only its visible constraints. */
export function cageFillings(puzzle: NumberPuzzle, values: number[], cage: Cage) {
  const board = values.slice()
  const options: number[][] = []
  function search(depth: number) {
    if (depth === cage.cells.length) {
      const digits = cage.cells.map(i => board[i])
      if (cageMatches(cage, digits)) options.push(digits)
      return
    }
    const index = cage.cells[depth]
    if (values[index]) {
      if (fitsUnit(puzzle, board, index, values[index])) search(depth + 1)
      return
    }
    for (let digit = 1; digit <= puzzle.size; digit++) {
      if (!fitsUnit(puzzle, board, index, digit)) continue
      board[index] = digit
      search(depth + 1)
      board[index] = 0
    }
  }
  search(0)
  return options
}

/** Pencil marks use one bit per digit. No hidden answer is needed. */
export function candidateMask(puzzle: NumberPuzzle, values: number[], selected: number) {
  if (values[selected]) return 0
  const cage = puzzle.cages?.find(group => group.cells.includes(selected))
  if (cage) {
    const position = cage.cells.indexOf(selected)
    return cageFillings(puzzle, values, cage).reduce((mask, option) => mask | (1 << (option[position] - 1)), 0)
  }
  let result = 0
  for (let digit = 1; digit <= puzzle.size; digit++) {
    if (fitsUnit(puzzle, values, selected, digit)) result |= 1 << (digit - 1)
  }
  return result
}
