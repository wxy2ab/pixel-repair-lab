// One of the stored proofs on the real battlefield, with everything around it: proof.html?n=60&shown=win. For whoever wants to see what a
// scripted player has done, and for pictures of the later tasks. `skip(seconds)` on the battle's element goes on faster.
import { createRoot } from 'react-dom/client'
import '../../../src/web/minigames/interstellar-defense/interstellar.css'
import '../../../src/web/minigames/interstellar-defense/shell/shell.css'
import '../../../src/web/minigames/interstellar-defense/shell/honours.css'
import type { Given } from '../../../src/web/minigames/interstellar-defense/orders'
import { Round } from '../../../src/web/minigames/interstellar-defense/Round'
import { Session } from '../../../src/web/minigames/interstellar-defense/session'
import { planOf } from '../../../src/web/minigames/interstellar-defense/tasks'

const query = new URLSearchParams(location.search), n = Number(query.get('n') ?? 60), shown = query.get('shown') ?? 'win'
const proofs = await (await fetch(`../records/${n}.json`)).json() as Record<string, { session: number; given: Given[] }>, { session, given } = proofs[shown] ?? proofs.win
let next = 0
/** Gives every order in the step it was given in. The list is not part of the battle, so a battle that is put away does not know of it. */
class Proof extends Session {
  override step() { for (; next < given.length && given[next].t <= this.battle.ticks; next++) this.give(given[next].o, given[next].by); super.step() }
}
const battle = new Proof(planOf(n, session), 'proof')
createRoot(document.getElementById('root')!).render(<Round locale={query.get('lang') === 'en' ? 'en' : 'zh'} start={{ first: battle, again: () => planOf(n) }} told back="返回" onLeave={() => {}} />)
