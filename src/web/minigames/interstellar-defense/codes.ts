// A free battle in a handful of letters, to be written down or sent to somebody. The same code makes the same battle on every device.
import { BANDS } from './bands'
import { DOCTRINES } from './commander'
import { RACES } from './content'
import { LAYOUTS, MAPS } from './maps'
import type { FreeRules } from './plan'
import { SKIES } from './sky'

/** No letter in here is taken for another one: no I, L, O and U. */
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', HEAD = '5L1'
/** The largest number the dice may start from. */
export const MOST_SEED = 999_999_999
const lists = [RACES.map(o => o.id), RACES.map(o => o.id), MAPS.map(o => o.id), ['', ...Array.from({ length: LAYOUTS }, (_, k) => String(k))], BANDS.map(o => o.id), ['none', ...SKIES.map(o => o.id)], ['any', ...DOCTRINES.map(o => o.id)]] as const
const DIGITS = 11
/** One wrong letter never makes another valid code: 1021 is a prime. */
const check = (text: string) => { let sum = 7; for (const letter of text) sum = (sum * 33 + LETTERS.indexOf(letter)) % 1021; return LETTERS[sum >> 5] + LETTERS[sum & 31] }

/** `seed` is what the battle has started from, also when the rules leave it open. */
export function codeOf(rules: FreeRules, seed: number): string {
  let n = Math.min(MOST_SEED, Math.max(1, Math.floor(seed)))
  const parts = [rules.race, rules.foe, rules.map, rules.layout === null ? '' : String(rules.layout), rules.band, rules.sky, rules.doctrine]
  lists.forEach((list, k) => { n = n * list.length + Math.max(0, (list as readonly string[]).indexOf(parts[k])) })
  let text = ''
  for (let k = 0; k < DIGITS; k++) { text = LETTERS[n % 32] + text; n = Math.floor(n / 32) }
  text += check(text)
  return `${HEAD}-${text.slice(0, 5)}-${text.slice(5, 9)}-${text.slice(9)}`
}
/** Null when it is not a code of this game, or one that has been mistyped. */
export function rulesOfCode(code: string): FreeRules & { seed: number } | null {
  const text = code.toUpperCase().replace(/O/g, '0').replace(/I/g, '1').replace(/[^0-9A-Z]/g, '')
  if (!text.startsWith(HEAD) || text.length !== HEAD.length + DIGITS + 2) return null
  const body = text.slice(HEAD.length).replace(/L/g, '1')
  if ([...body].some(letter => !LETTERS.includes(letter)) || check(body.slice(0, DIGITS)) !== body.slice(DIGITS)) return null
  let n = 0
  for (const letter of body.slice(0, DIGITS)) n = n * 32 + LETTERS.indexOf(letter)
  const parts: string[] = []
  for (const list of [...lists].reverse()) { parts.unshift(list[n % list.length]); n = Math.floor(n / list.length) }
  if (n < 1 || n > MOST_SEED) return null
  const [race, foe, map, layout, band, sky, doctrine] = parts
  return { race, foe, map, layout: layout ? Number(layout) : null, band, sky, doctrine, seed: n } as FreeRules & { seed: number }
}
