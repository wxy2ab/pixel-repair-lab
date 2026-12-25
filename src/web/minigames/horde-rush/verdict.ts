// Why a battle went the way it did, for the card at its end: who broke through, and what the player left undone.
import type { Battle } from './engine'
import { COMMANDS } from './tactics'
import type { FoeKind, Text } from './types'
import { UNITS } from './units'

const T = (zh: string, en: string): Text => ({ zh, en })
const most = <K extends string>(list: Partial<Record<K, number>>, worth: (k: K) => number = () => 1) =>
  (Object.entries(list) as [K, number][]).sort((a, b) => b[1] * worth(b[0]) - a[1] * worth(a[0]))[0]

/** The foe that did the core the most harm, and how many of them got through. */
export const worst = (b: Battle): [FoeKind, number] | undefined => most(b.tally.leaks, k => UNITS[k].core)
/** What would have helped, the most telling thing first. */
export function remedies(b: Battle): Text[] {
  const camps = b.buildings.filter(o => o.camp && !UNITS[o.camp.unit].air), out: Text[] = [], known = COMMANDS.filter(k => b.can(k)), { studies } = b
  const learnable = b.studiesFor('university').some(r => r.id.startsWith('tac-')), taught = Object.keys(studies).some(k => k.startsWith('tac-') && (studies[k] ?? 0) > 0)
  if (b.mouths > b.fed) out.push(T(`${b.mouths} 座兵营抢 ${b.fed} 份军粮，练兵全慢了。拆掉几座换成塔，或者把留下的升级。`, `${b.mouths} camps shared rations for ${b.fed}, so all of them trained slowly. Swap a few for towers, or upgrade the ones you keep.`))
  if (camps.length > 2 && camps.every(o => b.stanceOf(o) === 'charge')) out.push(b.knows('flank')
    ? T('所有兵营都在迎头硬撞。留两座守塔，其余的改成包抄或伏击，同样的兵能多拼掉不少敌人。', 'Every camp ran at them head on. Let two hold behind the towers and send the others round the flanks or into ambush: the same men take far more with them.')
    : T('所有兵营都在迎头硬撞。留两座守塔，等在塔后，让敌人先挨一轮炮火。', 'Every camp ran at them head on. Let two of them hold behind the towers, so the horde takes fire first.'))
  if (learnable && !taught) out.push(T('战术一项都没学。去大学学「两翼包抄」和「塔下协防」，兵和塔配合起来才顶得住后面的大波。', 'You studied no tactics. “Pincer” and “Under the towers”, taught at the university, are what the later waves call for.'))
  if (known.length && b.tally.commands < b.wave * .6) out.push(T('号令用得太少。大波压上来时集火，短兵相接时擂鼓，缺口一开就放民团。', 'You hardly gave any commands. Focus fire on the thick of a wave, sound the drums when lines clash, and send militia into every gap.'))
  if (b.gold > 450) out.push(T(`还有 ${Math.floor(b.gold)} 金币没花出去。`, `${Math.floor(b.gold)} gold was left unspent.`))
  return out.slice(0, 2)
}
