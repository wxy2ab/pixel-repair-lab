import { arcadeRandom } from '../arcadeRandom'

export type Words = { zh: string; en: string }
export const words = (zh: string, en: string): Words => ({ zh, en })
export type Suit = 'S' | 'H' | 'C' | 'D' | 'J'
/** 3..13 are 3..K, 14 is ace, 15 is two, 16/17 are the small/big jokers. */
export type Card = { id: number; rank: number; suit: Suit }
export type TablePhase = 'bid' | 'exchange' | 'play' | 'finished'
export type Lead = { seat: number; cards: Card[]; label: Words }
export type TableState = {
  hands: Card[][]; turn: number; phase: TablePhase; target: Lead | null
  scores: number[]; order: number[]; round: number; message: Words
  badges?: (Words | null)[]; exposed?: Card[]
  trick?: Lead[]; lastTrick?: Lead[]
}
export type TableAction = { id: string; label: Words; cardCount?: number }
export interface CardEngine<S extends TableState> {
  rules: Words[]
  start(previous?: S): S
  stage(number: number, seed: number): S
  won(state: S): boolean
  /** Additional actions for bidding or tribute. Play and pass are handled by the table. */
  actions(state: S): TableAction[]
  /** Return undefined for illegal actions. Never mutate the supplied state. */
  act(state: S, action: string, ids: number[]): S | undefined
  /** Suggest real card IDs for the current seat. An empty list during play recommends passing. */
  hint(state: S): number[]
  bot(state: S): S
  cardOrder?(state: S, card: Card): number
  trump?(state: S, card: Card): boolean
  cardMark?(state: S, card: Card): Words | undefined
  /** Distinct legal interpretations of the selected cards, when the player has a choice. */
  moves?(state: S, ids: number[]): TableAction[]
  /** Optional active-level indicator or stake for the scoreboard. */
  detail?(state: S): Words
}

export function makeDeck(packs: number): Card[] {
  const cards: Card[] = []
  for (let pack = 0; pack < packs; pack++) {
    for (let rank = 3; rank <= 15; rank++) {
      for (const suit of ['S','H','C','D'] as const) cards.push({ id: cards.length, rank, suit })
    }
    for (const rank of [16,17]) cards.push({ id: cards.length, rank, suit: 'J' })
  }
  return cards
}
export function shuffled<T>(items: readonly T[], random = Math.random): T[] {
  const result = [...items]
  for (let end = result.length - 1; end > 0; end--) {
    const pick = Math.floor(random() * (end + 1))
    ;[result[end], result[pick]] = [result[pick], result[end]]
  }
  return result
}
/** Each stage opens with a reproducible hand. Later stages leave more of the deck in play. */
export function stageDeal(packs: number, seats: number, number: number, seed: number) {
  const deck = shuffled(makeDeck(packs), arcadeRandom(seed))
  const fullHand = Math.floor(deck.length / seats) - (seats === 3 ? 1 : 0)
  const size = 4 + Math.floor((fullHand - 4) * (number - 1) / 49)
  return { hands: Array.from({ length: seats }, (_, i) => deck.slice(i * size, (i + 1) * size)), kitty: deck.slice(-3) }
}
export function rankName(rank: number): string {
  return ({11:'J',12:'Q',13:'K',14:'A',15:'2',16:'SJ',17:'BJ'} as Record<number,string>)[rank] ?? String(rank)
}
