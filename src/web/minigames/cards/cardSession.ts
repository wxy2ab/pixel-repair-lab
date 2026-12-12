import bigTwo from './bigTwo'
import doudizhu from './doudizhu'
import guandan from './guandan'
import shuangkou from './shuangkou'
import tractor from './tractor'
import { makeDeck, type Card, type CardEngine, type TableState, type Words } from './table'
import type { RecordedPlay } from './CardReview'
import type { LayoutGame } from './handLayout'

const engines = { 'big-two': bigTwo, doudizhu, guandan, shuangkou, tractor }
type Group = { number: number; ids: number[] }
export type CardSession<S extends TableState> = { initial: S; state: S; history: RecordedPlay<S>[]; selected: number[]; groups?: Group[] }
type Step = { ids: number[]; label: Words; leadMessage?: Words }
type Save<S extends TableState> = {
  version: 1; game: LayoutGame; level?: number; seed?: number; initial: S; first?: S
  steps: Step[]; selected: number[]; groups?: Group[]; checksum: number
}
const slot = (game: LayoutGame, level?: number) =>
  'pixel-repair-lab:cards:session:' + game + (level === undefined ? ':free' : ':level')

// A physical ID identifies exactly one object throughout a deal, even in an old trick or the kitty.
function pack(value: unknown) {
  return JSON.stringify(value, (_, item) => item && typeof item.id === 'number' && item.suit && item.rank ? '@' + item.id : item)
}

// Detect damaged data or a rule change that would replay the hand to a different position.
function checksum(value: unknown) {
  const text = pack(value)
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return hash >>> 0
}

function liveGroups(hand: Card[], groups: Group[]) {
  const available = new Set(hand.map(card => card.id)), numbers = new Set<number>()
  const result: Group[] = []
  for (const group of groups) {
    if (!Number.isSafeInteger(group.number) || group.number < 1 || numbers.has(group.number) || !Array.isArray(group.ids)) continue
    const ids = [...new Set(group.ids)].filter(id => available.has(id))
    if (ids.length < 2) continue
    result.push({ number: group.number, ids })
    numbers.add(group.number)
    for (const id of ids) available.delete(id)
  }
  return result
}

export function saveCardSession<S extends TableState>(game: LayoutGame, level: number | undefined, seed: number | undefined,
  { initial, state, selected, history, groups }: CardSession<S>): void {
  try {
    const key = slot(game, level)
    const active = groups && liveGroups(state.hands[0], groups)
    const unchanged = !history.length && !selected.length && !active?.length && (initial === state || pack(initial) === pack(state))
    if (level !== undefined && (unchanged || state.phase === 'finished')) {
      const previous = JSON.parse(localStorage.getItem(key) ?? 'null')
      if (previous?.level === level && previous.seed === seed) localStorage.removeItem(key)
      return
    }
    // Bidding and exchanges precede the review timeline. Capture their result only once.
    const first = history[0]?.before ?? state
    const steps = history.map(({ before, cards, label }, index): Step => {
      const step: Step = { ids: cards.map(c => c.id), label }
      // A failed Tractor throw only records the portion actually played.
      if (game === 'tractor' && !before.trick?.length) step.leadMessage = (history[index + 1]?.before ?? state).message
      return step
    })
    const data = { version: 1, game, level, seed, initial, first: first === initial ? undefined : first, steps, selected, groups: active }
    localStorage.setItem(key, pack({ ...data, checksum: checksum([data, state]) }))
  } catch { /* A full or unavailable local store must not interrupt a hand. */ }
}

function validTable(state: TableState, game: LayoutGame, deck: Card[]) {
  const seats = game === 'doudizhu' ? 3 : 4
  const all = state.hands.flat()
  return state.hands.length === seats && state.hands.every(Array.isArray) && all.every(card => deck[card.id] === card) &&
    new Set(all).size === all.length && state.scores.length === seats && state.scores.every(Number.isSafeInteger) &&
    Number.isInteger(state.turn) && state.turn >= 0 && state.turn < seats &&
    Number.isSafeInteger(state.round) && state.round > 0 && Array.isArray(state.order) &&
    ['bid', 'exchange', 'play', 'finished'].includes(state.phase)
}

export function readCardSession<S extends TableState>(game: LayoutGame, level?: number, seed?: number): CardSession<S> | undefined {
  try {
    const text = localStorage.getItem(slot(game, level))
    if (!text || text.length > 64_000) return
    const deck = makeDeck(game === 'doudizhu' || game === 'big-two' ? 1 : 2)
    const { checksum: expected, ...data }: Save<S> = JSON.parse(text, (_, value) => {
      if (typeof value !== 'string' || !/^@\d+$/.test(value)) return value
      const card = deck[Number(value.slice(1))]
      if (!card || (game === 'big-two' && card.suit === 'J')) throw new Error('Invalid card ID')
      return card
    })
    if (data.version !== 1 || data.game !== game || data.level !== level || data.seed !== seed) return
    const { initial, steps, selected, groups } = data
    let state = data.first ?? initial
    if (!Array.isArray(steps) || steps.length > 432 || !Array.isArray(selected) || !validTable(initial, game, deck) ||
      !validTable(state, game, deck) || state.round !== initial.round) return
    const engine = engines[game] as CardEngine<TableState>
    const history: RecordedPlay<S>[] = []
    for (const { ids, label, leadMessage } of steps) {
      if (state.phase !== 'play' || !Array.isArray(ids) || new Set(ids).size !== ids.length) return
      const seat = state.turn
      const cards = ids.map(id => deck[id])
      if (!ids.every(Number.isInteger) || !cards.every(c => state.hands[seat].includes(c))) return
      const variants = ids.length ? engine.moves?.(state, ids) : undefined
      const action = variants?.find(move => move.label.en === label.en)?.id ?? (ids.length ? 'play' : 'pass')
      const next = engine.act(state, action, ids) as S | undefined
      if (!next || next.hands[seat].length !== state.hands[seat].length - ids.length) return
      if (game === 'tractor' && leadMessage && next.trick?.length === 1) {
        const lead = { ...next.trick[0], label }
        next.target = lead
        next.trick = [lead]
        next.message = leadMessage
      }
      history.push({ before: state, seat, cards, label })
      state = next
    }
    if (level !== undefined && state.phase === 'finished') return
    if (!selected.every(id => Number.isInteger(id) && state.hands[0].includes(deck[id])) || new Set(selected).size !== selected.length) return
    if (expected !== checksum([data, state])) return
    if (groups !== undefined && (!Array.isArray(groups) || pack(liveGroups(state.hands[0], groups)) !== pack(groups))) return
    return { initial, state, history, selected, ...(groups && { groups }) }
  } catch { return }
}
