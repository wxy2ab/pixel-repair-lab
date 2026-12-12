import { deal, opening, play, type Opening, type Table } from './table'

const key = (level?: number) => 'pixel-repair-lab:holdem:v1:' + (level ?? 'free')

/** Keep only a verified starting position and the action list, never a live timer or automatic play. */
export function readSession(level?: number, seed?: number): Table | undefined {
  try {
    const json = localStorage.getItem(key(level))
    if (!json || json.length > 64_000) return
    const data = JSON.parse(json)
    if (!Array.isArray(data.moves) || data.moves.length > 2048) return
    let start: Opening = data.opening
    if (level) {
      if (start.level !== level || start.seed !== seed) return
      start = opening(seed, level)
    } else {
      if (start.level !== undefined || !Number.isInteger(start.seed) || start.seed <= 0 || start.seed > 4294967295 ||
        !Number.isSafeInteger(start.hand) || start.hand < 1 || !Number.isInteger(start.dealer) ||
        !Array.isArray(start.stacks) || start.stacks.length !== 4 || !start.stacks[0] || !start.stacks[start.dealer] ||
        start.stacks.some(n => !Number.isInteger(n) || n < 0) || start.stacks.filter(Boolean).length < 2 ||
        start.stacks.reduce((a, b) => a + b, 0) !== 2000) return
    }
    let state = deal(start)
    for (const move of data.moves) {
      const next = play(state, move)
      if (next === state) return
      state = next
    }
    return state
  } catch { /* Storage may be blocked or contain an old save. */ }
}

export function saveSession({ opening, moves, phase }: Table) {
  try {
    if (opening.level && phase === 'finished') localStorage.removeItem(key(opening.level))
    else localStorage.setItem(key(opening.level), JSON.stringify({ opening, moves }))
  } catch { /* An unavailable storage service never blocks the current hand. */ }
}
