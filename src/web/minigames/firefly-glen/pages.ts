// What a chapter consists of, and the small helpers both halves of the story are written with.
import type { Goal, Setup } from './glen'
import { T, type Text } from './words'

export type Chapter = { n: number; title: Text; season: number; /** Days for the third star. */ days: number; open: readonly Text[]; close: Text; setup: Setup }
export const goal = (kind: Goal['kind'], n: number, zh: string, en: string, id?: string): Goal => ({ kind, n, text: T(zh, en), ...(id ? { id } : {}) })
export const two = ['grown', 'grown'] as const, pair = ['grown', 'old'] as const, trio = ['grown', 'grown', 'kid'] as const, duo = ['grown', 'kid'] as const
