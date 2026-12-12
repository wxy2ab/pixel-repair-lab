import { bridgeMove, dealBridge, type BridgeState } from './bridge'

export type Session = { state: BridgeState; carried: number; selected?: number }
const key = (level?: number) => 'pixel-repair-lab:bridge:v1:' + (level ?? 'free')

// Rebuild the hands and scores from the original deal and a short legal move log.
export function saveSession({ state, carried, selected }: Session, level?: number) {
  try {
    const { seed, board, calls, history, trick } = state
    const actions = [...calls, ...history.flatMap(t => t.plays.map(p => p.card)), ...trick.map(p => p.card)]
    localStorage.setItem(key(level), JSON.stringify({ seed, board, actions, carried, selected }))
  } catch { /* Private browsing or full storage. */ }
}

export function readSession(level?: number, expectedSeed?: number): Session | undefined {
  try {
    const { seed, board, actions, carried, selected } = JSON.parse(localStorage.getItem(key(level)) ?? 'null')
    if (!Number.isSafeInteger(seed) || seed < 1 || seed > 0xffff_ffff || !Number.isSafeInteger(board) || board < 1 ||
      !Number.isSafeInteger(carried) || (level && (board !== level || seed !== (expectedSeed ?? level) || carried !== 0)) ||
      !Array.isArray(actions) || actions.length > 480) return
    let state = dealBridge(seed, board)
    for (const action of actions) {
      const next = bridgeMove(state, action)
      if (next === state) return
      state = next
    }
    return { state, carried, selected: bridgeMove(state, selected) === state ? undefined : selected }
  } catch { return }
}
