// Sentences of the book that are put together from the tables.
import { GEAR_DAMAGE, raceById } from '../../content'
import { taskOf, TASKS } from '../../tasks'
import { PREY } from '../../text'
import { t, type Text, type UnitDef, type Weapon } from '../../types'
import type { Lock } from './answers'

const round = (n: number) => n < 20 && n % 1 > .05 ? String(Math.round(n * 10) / 10) : String(Math.round(n)), percent = (share: number) => Math.round(share * 100) + '%'
const WAYS: Record<Weapon['kind'], Text> = { bolt: t('直射', 'Fires straight'), lob: t('从头顶抛过去', 'Lobs over heads'), beam: t('一道光，瞬间就到', 'A beam that is there at once'), swing: t('近身横扫', 'Sweeps whoever is close'), cone: t('朝前喷一片', 'Washes over whoever is ahead'), ray: t('从天上往下犁', 'Ploughs down from above') }
/** What a weapon does besides hurting, the most telling things only. */
const extras = (arm: Weapon): Text[] => [
  arm.splash ? t(`炸开 ${round(arm.splash)} 米`, `bursts ${round(arm.splash)} m wide`) : null, arm.hits && arm.hits > 1 ? t(`一次最多打到 ${arm.hits} 个`, `up to ${arm.hits} at once`) : null, arm.pierce ? t(`还能穿过 ${arm.pierce} 个`, `goes through ${arm.pierce} more`) : null,
  arm.bounce ? t(`落地再弹 ${arm.bounce} 次`, `bounces ${arm.bounce} times`) : null, arm.chain ? t(`再跳到 ${arm.chain} 个人身上`, `leaps to ${arm.chain} more`) : null, arm.burn ? t(`点着的人再烧 ${round(arm.burn[1])} 秒`, `burns on for ${round(arm.burn[1])} s`) : null,
  arm.slow ? t(`打中的慢 ${percent(arm.slow[0])}`, `slows by ${percent(arm.slow[0])}`) : null, arm.stun ? t('有时把人打懵', 'stuns now and then') : null, arm.pool ? t('地上留下一滩', 'leaves a pool on the ground') : null,
].filter(o => !!o)
/** How often and how hard a weapon strikes, and whom it reaches. */
const strikes = ({ damage, burst = 1, every }: Weapon, gear: number) => { const harm = round(damage * GEAR_DAMAGE[gear]); return t(`每 ${round(every)} 秒一次，${burst > 1 ? `一次 ${burst} 发，每发` : ''}伤害 ${harm}`, `every ${round(every)} s, ${burst > 1 ? `${burst} shots of ${harm} damage` : `${harm} damage`}`) }
const reaches = ({ range, prey }: Weapon) => t(`射程 ${round(range)} 米，${PREY[prey].zh}。`, `Range ${round(range)} m, ${PREY[prey].en.toLowerCase()}.`)
/** What somebody fights with, in the gear of a level from 0 to 3. The strongest weapon comes first; a few carry a second one. */
export function weaponText(unit: UnitDef, gear = 0): Text {
  const [arm, other] = [...unit.arms].filter(o => o.damage > 0).sort((a, b) => b.damage * (b.burst ?? 1) / b.every - a.damage * (a.burst ?? 1) / a.every)
  if (!arm) return t('没有武器', 'Carries no weapon')
  const more = extras(arm).slice(0, 2), one = strikes(arm, gear), far = reaches(arm), two = other && strikes(other, gear), wide = other && reaches(other)
  return t(`${WAYS[arm.kind].zh}，${one.zh}${more.map(o => '，' + o.zh).join('')}。${far.zh}${two ? `另一件武器${two.zh}。${wide.zh}` : ''}`, `${WAYS[arm.kind].en} ${one.en}${more.map(o => ', ' + o.en).join('')}. ${far.en}${two ? ` A second weapon fires ${two.en}. ${wide.en}` : ''}`)
}
/** For a name that stands by itself. */
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
/** The name of a task with its number. Tasks are numbered as on the map; the lessons and the last watches go by names of their own. */
export function titleOf(n: number): Text {
  if (!TASKS.includes(n)) return t(`第 ${n} 关`, `task ${n}`)
  const { kind, index, name } = taskOf(n)
  return kind === 'lesson' ? t(`第 ${index} 课「${name.zh}」`, `lesson ${index}, “${name.en}”`) : kind === 'story' ? t(`第 ${index} 关「${name.zh}」`, `battle ${index}, “${name.en}”`)
    : kind === 'side' ? t(`支线「${name.zh}」`, `side mission “${name.en}”`) : kind === 'trial' ? t(`挑战「${name.zh}」`, `challenge “${name.en}”`) : t(`终章「${name.zh}」`, `finale, “${name.en}”`)
}
/** The same with the people whose campaign it belongs to. */
export function wayTo(n: number): Text { const { zh, en } = titleOf(n), { name } = raceById.get(taskOf(n).race)!; return t(`${name.zh} · ${zh}`, `${name.en}: ${en}`) }
/** Why something is not there yet, and which battle brings it. */
export const lockText = ({ what, n }: Lock): Text => { const { zh, en } = titleOf(n); return what === 'camp' ? t(`这一关造不了这座兵营，${zh}起就有`, `This camp cannot be built here. It comes with ${en}`) : what === 'crews' ? t(`这一关还不能换编制，${zh}起就行`, `Squads cannot be changed here yet. That comes with ${en}`) : t(`这一关还不能练兵，${zh}起就行`, `No drills here yet. They come with ${en}`) }
