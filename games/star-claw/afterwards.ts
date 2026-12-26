// What a finished battle leaves behind. Each part of the game that wants to know hangs itself in here.
import { recordMiniGameWin } from '../../src/web/minigames/MiniGameCampaign'
import { WHOLE } from '../../src/web/minigames/star-claw/levels'
import { readSave, record, recordLevel } from '../../src/web/minigames/star-claw/save'
import { reportOf, type Report } from './chronicle'
import { dropSave, NO_TIME, storeReport } from './store'
import { standard, type Front } from './war'

const stages = Object.values(import.meta.glob<{ scenario: number; id: string }>('../../levels/minigames/star-claw/*.json', { eager: true, import: 'default' }))
/** Looks at a report right after the battle and may add to it. */
export type Witness = (report: Report, front: Front) => void
const witnesses: Witness[] = []
export const attend = (witness: Witness) => { if (!witnesses.includes(witness)) witnesses.push(witness) }
/** Tells the hall of the mini games about every level that has been won, after progress came in from elsewhere. */
export function tellHall() { const { levels } = readSave(); for (const { scenario, id } of stages) if (levels[scenario]?.stars) recordMiniGameWin(id) }
/** Settles a battle: records, the clear in the hall, whatever the witnesses do, and the report. Only the first call does anything. */
export const conclude = (front: Front): Report => front.report ??= settle(front)
function settle(front: Front): Report {
  const { battle, order, plan } = front, report = reportOf(battle, front.chronicle, order), core = battle.sides[0].core
  if (report.won && plan.spec) {
    report.whole = core.hp >= core.max * WHOLE; report.fast = battle.time <= plan.spec.par; report.stars = 1 + Number(report.whole) + Number(report.fast)
    // The hidden chest opens the way in the campaign as it always did. It earns one star and no time worth beating.
    if (report.chest) report.stars = 1
    report.before = recordLevel(plan.spec.n, report.stars, report.chest ? NO_TIME : battle.time)?.seconds
    const stage = stages.find(o => o.scenario === plan.spec!.n)
    if (stage) recordMiniGameWin(stage.id)
  } else if (report.won && order.kind === 'free' && standard(order.rules) && !report.chest) report.before = record(order.rules.band, battle.time)
  report.record = report.won && !!report.before && report.before < NO_TIME && !report.chest && report.time < report.before - .05
  for (const witness of witnesses) witness(report, front)
  void dropSave(plan.slot, front.chronicle.state.id).catch(() => {}); void storeReport(report).catch(() => {})
  return report
}
