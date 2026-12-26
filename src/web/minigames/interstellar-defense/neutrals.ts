// Whoever was here before the two armies: machines that still guard old outposts, hired guns, and giants out of their graves.
import { t, type SkillDef, type UnitDef, type Weapon } from './types'

export const NO_SKILL: SkillDef = { kind: 'none', name: t('', ''), gives: [t('', ''), t('', ''), t('', ''), t('', '')] }
/** For whoever carries no weapon. */
const UNARMED: Weapon = { kind: 'bolt', look: 'relic', range: 0, every: 99, damage: 0, prey: 'ground', speed: 40 }
export const NEUTRALS: readonly UnitDef[] = [
  { id: 'sentry', race: 'neutral', klass: 'shooter', name: t('遗迹哨卫', 'Relic sentry'), tip: t('守着旧日前哨的机械兵', 'A machine that still guards its old outpost'),
    frame: 'biped', hp: 460, armor: 'light', speed: 3.8, r: .5, h: 2.1, mass: 1.8, power: 4.2, skill: NO_SKILL,
    arms: [{ kind: 'bolt', look: 'relic', range: 12.5, every: 1.2, wind: .2, damage: 24, prey: 'both', speed: 40, spread: .03, push: 1.4 }] },
  { id: 'warder', race: 'neutral', klass: 'shield', name: t('遗迹重卫', 'Relic warder'), tip: t('举着石盾的重卫，会把人推出圈外', 'A heavy guardian with a slab for a shield that shoves people out of the ring'),
    frame: 'biped', hp: 900, armor: 'heavy', speed: 3.2, r: .72, h: 2.6, mass: 4.5, power: 9, guard: { points: 520, arc: 2.2 },
    skill: { ...NO_SKILL, kind: 'bulwark', amount: [1, 1, 1, 1], reach: [.8, .8, .8, .8] },
    arms: [{ kind: 'swing', look: 'steel', way: 'shove', range: 1.6, every: 1.6, wind: .4, damage: 62, prey: 'ground', arc: 2, hits: 3, push: 8, lift: .35 }] },
  { id: 'merc', race: 'neutral', klass: 'shooter', name: t('佣兵枪手', 'Hired gun'), tip: t('拿钱办事，枪法不错', 'Paid by the hour, shoots well'),
    frame: 'biped', hp: 280, armor: 'light', speed: 4.3, r: .42, h: 1.95, mass: 1, power: 3.2, skill: NO_SKILL,
    arms: [{ kind: 'bolt', look: 'tracer', range: 14, every: 1.4, wind: .1, burst: 3, gap: .08, damage: 9, prey: 'both', speed: 62, spread: .03, push: .45, vs: { building: .8 } }] },
  { id: 'raider', race: 'neutral', klass: 'breaker', name: t('佣兵破门手', 'Hired breaker'), tip: t('抡着铁锤的壮汉', 'A big one with a sledgehammer'),
    frame: 'biped', hp: 520, armor: 'heavy', speed: 4.5, r: .54, h: 2.15, mass: 1.9, power: 5.6, skill: NO_SKILL,
    arms: [{ kind: 'swing', look: 'steel', way: 'smash', range: 1.5, every: 1.8, wind: .48, damage: 80, prey: 'ground', arc: 2, hits: 3, push: 8.5, lift: .5, vs: { building: 1.4 } }] },
  { id: 'ancient', race: 'neutral', klass: 'giant', name: t('远古巨械', 'Ancient colossus'), tip: t('坟场里重新站起来的战争机器', 'A war machine that stood up from its grave again'),
    frame: 'walker', hp: 6200, armor: 'heavy', speed: 2.5, r: 1.9, h: 6, mass: 80, power: 50, giant: true,
    skill: { ...NO_SKILL, kind: 'slam', cool: [7, 7, 7, 7], area: [3.4, 3.4, 3.4, 3.4], push: [10, 10, 10, 10], lift: .8, damage: [90, 90, 90, 90], count: [1, 1, 1, 1] },
    arms: [{ kind: 'bolt', look: 'relic', range: 16, every: 1.7, wind: .3, damage: 120, prey: 'both', splash: 2, speed: 34, push: 7, lift: .5, vs: { building: 1.8 } }] },
  { id: 'drone', race: 'neutral', klass: 'air', name: t('遗迹无人机', 'Relic drone'), tip: t('成群飞来的小家伙，专叮地面部队', 'Small fliers that come in flocks and pester ground troops'),
    frame: 'flyer', hp: 170, armor: 'air', speed: 6.4, r: .45, h: .6, mass: .7, power: 2, skill: NO_SKILL,
    arms: [{ kind: 'bolt', look: 'relic', range: 10, every: .9, damage: 10, prey: 'both', speed: 40, spread: .04, push: .5, vs: { building: .8 } }] },
  // ---- whoever a task sends on its way; none of them ever takes part in the original levels
  { id: 'shuttle', race: 'neutral', klass: 'armour', name: t('接班车', 'Shift shuttle'), tip: t('载着下一班的人，不会开火，只会往前开', 'Carries the next shift. It never shoots, it only drives on'),
    frame: 'tank', hp: 5200, armor: 'heavy', speed: 3.4, r: 1.5, h: 2.4, mass: 60, power: 0, minor: true, skill: NO_SKILL, arms: [UNARMED] },
  { id: 'ferry', race: 'neutral', klass: 'armour', name: t('医疗船', 'Hospital ship'), tip: t('贴着桥面漂行，航标不亮就停下来等', 'Floats along the bridges, and waits wherever no buoy is lit'),
    frame: 'tank', hp: 7600, armor: 'heavy', speed: 2.9, r: 1.8, h: 3, mass: 70, power: 0, minor: true, skill: NO_SKILL, arms: [UNARMED] },
  { id: 'child', race: 'neutral', klass: 'small', name: t('石童', 'Stone child'), tip: t('迷路的小石头，看见有人来就跟着走', 'A little stone that has lost its way, and follows whoever comes for it'),
    frame: 'biped', hp: 620, armor: 'heavy', speed: 4.4, r: .42, h: 1.25, mass: 2.4, power: 0, minor: true, skill: NO_SKILL, arms: [UNARMED] },
]
