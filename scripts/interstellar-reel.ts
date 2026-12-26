// Makes the two battles that are fought behind the menu of Interstellar Defense: the fifteenth battle and the thirty-eighth, each led by two
// aides and taken up a moment before it gets worth seeing. `npx tsx scripts/interstellar-reel.ts` writes them anew after the rules of
// the battle have changed; `tests/interstellar-defense-shell.test.ts` says when that is due. It also writes down which edition of the game this
// is: battles that were put away by another one are refused, see `editionOf`.
import { writeFileSync } from 'node:fs'
import { REELS, demoOf } from '../src/web/minigames/interstellar-defense/shell/reel'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { capture, editionOf, pack } from '../src/web/minigames/interstellar-defense/snapshot'

const files = new URL('../src/web/minigames/interstellar-defense/shell/', import.meta.url), edition = editionOf()
writeFileSync(new URL('../edition.ts', files), `// Made by scripts/interstellar-reel.ts: which battles that have been put away this edition of the game can go on with, see \`editionOf\` in snapshot.ts.\nexport const EDITION = '${edition}'\n`)
for (const { level, from } of REELS) {
  const session = new Session(demoOf(level), 'reel-' + level)
  while (session.battle.time < from - 1e-6) session.step()
  const text = await pack({ ...capture(session), print: edition })
  writeFileSync(new URL(`reel-${level}.ts`, files), `// Made by scripts/interstellar-reel.ts: battle ${level} as it stands after ${from} seconds.\nexport default '${text}'\n`)
  console.log(`battle ${level} at ${from} s: ${session.battle.sides[0].count + session.battle.sides[1].count} on the field, ${(text.length / 1024).toFixed(0)} KB`)
}
