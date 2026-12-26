// Why a battle went the way it did, for the card at its end: who broke through, what the player left undone, and what he did best.
import { counterForms } from './counsel'
import type { Battle } from './engine'
import { FORM_PLANS } from './formations'
import { COMMANDS, COMMAND_PLANS, isGrand, ROPES, type Grand } from './tactics'
import type { FoeKind, Text } from './types'
import { UNITS } from './units'

const T = (zh: string, en: string): Text => ({ zh, en })
const most = <K extends string>(list: Partial<Record<K, number>>, worth: (k: K) => number = () => 1) =>
  (Object.entries(list) as [K, number][]).sort((a, b) => b[1] * worth(b[0]) - a[1] * worth(a[0]))[0]

/** The foe that did the core the most harm, and how many of them got through. */
export const worst = (b: Battle): [FoeKind, number] | undefined => most(b.tally.leaks, k => UNITS[k].core)
/** What would have helped, the most telling thing first. */
export function remedies(b: Battle): Text[] {
  const { tally, studies } = b, camps = b.buildings.filter(o => o.camp && !UNITS[o.camp.unit].air), out: Text[] = [], grand = COMMANDS.filter((k): k is Grand => isGrand(k) && b.can(k))
  const taught = Object.keys(studies).some(k => k.startsWith('tac-') && (studies[k] ?? 0) > 0), learnable = b.studiesFor('university').some(r => r.id.startsWith('tac-')), feats = tally.splits + tally.rings + tally.wings + tally.moons
  const names = (list: Grand[]): Text => ({ zh: list.map(k => `「${COMMAND_PLANS[k].name.zh}」`).join(''), en: list.map(k => COMMAND_PLANS[k].name.en.toLowerCase()).join(' and ') })
  if (!camps.length) out.push(T('一座地面兵营都没有。军阵要靠士兵来摆，光有塔挡不住大军。', 'You had no camp on the ground. Formations are made of soldiers, and towers alone cannot stop a horde.'))
  else if (grand.length && feats < b.wave * .8) out.push(T('军阵用得太少，士兵大多在迎头硬撞。敌阵一走近就点军令台，劈开、围住再打，同样的人能多打几倍的敌人。', 'You hardly called for a manoeuvre, so most of your soldiers ran at them head on. As soon as a block is near, split it or surround it, and the same men take on several times as many.'))
  // The manoeuvre that answers whoever did the most harm, if it was hardly ever called for.
  const lead = worst(b)?.[0], answers = lead ? counterForms(lead).filter(k => grand.includes(k)) : []
  if (lead && answers.length && feats && !answers.some(k => ({ wedge: tally.splits, snake: tally.rings, vee: tally.wings, moon: tally.moons })[k] > 1)) {
    const { name } = UNITS[lead], n = names(answers.slice(0, 2))
    out.push(T(`对付${name.zh}，试试${n.zh}。`, `Against ${name.en.toLowerCase()}s try the ${n.en}.`))
  }
  const huge = (['titan', 'overlord', 'golem', 'ogre'] as const).find(k => (tally.leaks[k] ?? 0) > 0)
  if (huge && b.can('snake') && camps.length && !tally.felled) {
    const { name } = UNITS[huge], n = ROPES.hands[huge]!
    out.push(T(`一头巨人都没拽倒。用「${COMMAND_PLANS.snake.name.zh}」围住${name.zh}甩绳钩，${n} 人就能把它拽翻在地。`, `Not one giant was pulled down. Wind a snake round the ${name.en.toLowerCase()}: ${n} soldiers with ropes bring it to the ground.`))
  }
  if (grand.length > 1 && feats > 5 && tally.chain < 3) out.push(T('连环断得早。劈开以后马上去围，围住以后接着打崩下一队，军令歇得更快，全军也会士气大振。', 'Your chains broke early. Surround a block right after splitting it, then go for the next: your commands are ready sooner and the whole army takes heart.'))
  if (b.mouths > b.fed) out.push(T(`${b.mouths} 座兵营抢 ${b.fed} 份军粮，练兵全慢了。拆掉几座换成塔，或者把留下的升级。`, `${b.mouths} camps shared rations for ${b.fed}, so all of them trained slowly. Swap a few for towers, or upgrade the ones you keep.`))
  const giants = (['ogre', 'golem', 'titan', 'bomber', 'catapult'] as const).filter(k => (tally.leaks[k] ?? 0) > 0)
  if (giants.length && camps.length > 1 && !camps.some(o => o.form === 'loose') && !studies['tac-wits']) { const { name } = FORM_PLANS.loose; out.push(T(`士兵挤在一起，巨兽一棒就倒一片。留一座兵营换成「${name.zh}」。`, `Packed together, whole rows fell to every blow of a giant. Set one of your camps to ${name.en.toLowerCase()}.`)) }
  if (camps.length > 2 && camps.every(o => b.stanceOf(o) === 'charge')) out.push(T('所有兵营都在冲锋。留两座守在塔下，让敌人先挨一轮炮火。', 'Every camp was told to charge. Let two of them hold under the towers, so the horde takes fire first.'))
  if (learnable && !taught) out.push(T('战术一项都没学。大学里的「阵法操演」「三才小队」和「塔下协防」，是后面大波次的底气。', 'You studied no tactics. The drill square, bands of three and “Under the towers”, all taught at the university, are what the later waves call for.'))
  if (b.gold > 450) out.push(T(`还有 ${Math.floor(b.gold)} 金币没花出去。`, `${Math.floor(b.gold)} gold was left unspent.`))
  return out.slice(0, 2)
}
