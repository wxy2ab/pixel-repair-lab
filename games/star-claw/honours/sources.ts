// What other parts of the game keep, read with care: whatever is missing counts as nothing.
import { collection } from '../codex/collection'
import { ENTRIES } from '../codex/entries'

/** Share of the codex the player has met, from 0 to 100. Whole only when nothing is missing. */
export function codexShare(): number {
  const { met } = collection.read()
  return met && typeof met === 'object' ? Math.floor(ENTRIES.filter(({ key }) => key in met).length / Math.max(1, ENTRIES.length) * 100) : 0
}
