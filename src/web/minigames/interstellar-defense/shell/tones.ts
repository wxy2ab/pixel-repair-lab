import type { RaceId } from '../types'

/** The colours the five peoples are told apart by on every page: lamps, routes, headings. Dark or pale enough to be read beside each other, and no green next to a red. */
export const RACE_TONE: Record<RaceId, string> = { human: '#7cb8f2', swarm: '#c2c76a', radiant: '#f3dd94', dark: '#e58a72', meteor: '#c6a5e8' }
