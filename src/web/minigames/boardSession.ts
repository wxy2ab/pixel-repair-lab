import campaigns from 'virtual:mini-game-levels'

type Slot = { key: string; opening: string }
type ScoreSheet = {
  cpu: boolean
  moves: unknown[]
  position: string
  review?: number
  assist?: boolean
  dead?: number[]
}

export function boardSlot(game: string, level: number | undefined, puzzle: unknown): Slot {
  const id = campaigns[game]?.find(item => item.scenario === level)?.id
  return {
    key: 'pixel-repair-lab:boards:' + game + (level === undefined ? ':free' : ':level'),
    opening: JSON.stringify([1, game, id, level, puzzle]),
  }
}

export function readScoreSheet({ key, opening }: Slot): ScoreSheet | undefined {
  try {
    const text = localStorage.getItem(key)
    if (!text || text.length > 128_000) return
    const data: ScoreSheet & { opening: string } = JSON.parse(text)
    if (data.opening !== opening || typeof data.cpu !== 'boolean' || typeof data.position !== 'string' ||
      !Array.isArray(data.moves) || !data.moves.length || data.moves.length > 4096) return
    if (data.review !== undefined && (!Number.isInteger(data.review) || data.review < 0 || data.review >= data.moves.length)) return
    return data
  } catch { return }
}

export function saveScoreSheet(slot: Slot, sheet?: ScoreSheet) {
  try {
    if (sheet) localStorage.setItem(slot.key, JSON.stringify({ opening: slot.opening, ...sheet }))
    // Visiting another puzzle must not erase an unfinished game in the numbered slot.
    else if (readScoreSheet(slot)) localStorage.removeItem(slot.key)
  } catch { /* Private browsing and quota limits must not interrupt play. */ }
}
