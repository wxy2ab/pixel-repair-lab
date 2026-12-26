// Battle formations. Every one of them is a block of files whose heads are drawn forwards or back: a wedge pulls its outer files
// back, a flying wing pushes them ahead, a circle rounds them off. So each of them marches along a bent road, closes its ranks when
// somebody falls, and shrinks as it loses people, by the same few rules. What a shape is good for follows from where its people
// stand; the handful of numbers here only says how they carry themselves in it.
import type { Stance } from './tactics'
import type { Text, UnitDef } from './types'

const T = (zh: string, en: string): Text => ({ zh, en })

export type Form = 'block' | 'line' | 'wedge' | 'snake' | 'vee' | 'circle' | 'turtle' | 'loose' | 'slant' | 'moon'
export const FORMS: Form[] = ['line', 'wedge', 'snake', 'vee', 'circle', 'turtle', 'loose', 'slant', 'moon']

export interface FormPlan {
  name: Text
  about: Text
  /** Whom it beats, and what beats it. */
  good: Text
  bad: Text
  tint: string
  /** Room between files and ranks, and marching speed, beside those of an ordinary block. */
  gapF: number
  gapR: number
  pace: number
  /** How hard a body in it runs into the enemy, and how firmly it stands when somebody runs into it. */
  shock: number
  brace: number
  /** What still gets through of arrows and axes, and of blasts. */
  missiles: number
  blasts: number
  /** What still gets through of a blow from the front, and how well shields stop it. */
  front: number
  guard: number
  /** How hard its people hit: nobody swings freely behind a wall of shields. */
  bite: number
  /** What its charge does to a wall of shields, a ward or a vehicle. */
  breach: number
  /** How many metres its people step out of the ranks to get at somebody. */
  steps: number
}

const plan = (o: Partial<FormPlan> & Pick<FormPlan, 'name' | 'about' | 'good' | 'bad' | 'tint'>): FormPlan => ({ gapF: 1, gapR: 1, pace: 1, shock: 1, brace: 1, missiles: 1, blasts: 1, front: 1, guard: 1, bite: 1, breach: 1, steps: 9, ...o })
export const FORM_PLANS: Record<Form, FormPlan> = {
  block: plan({ name: T('方阵', 'Square'), about: T('行军的队形，前后左右都一样。', 'The marching order, the same on every side.'), good: T('行军', 'Marching'), bad: T('包抄', 'Being flanked'), tint: '#a9b4c6' }),
  line: plan({ name: T('横阵', 'Line'), about: T('排成宽宽一条，能打的人最多。', 'Drawn up wide, so that as many as possible can strike.'), good: T('窄的敌阵，从两头把它裹住', 'Narrow blocks: it laps round both ends'), bad: T('锥形冲锋，一戳就穿', 'A wedge goes straight through it'), tint: '#7fb0e0', gapF: 1.04, brace: 1.15 }),
  wedge: plan({ name: T('锥形阵', 'Wedge'), about: T('尖头朝前，带着全队的冲劲凿进敌阵，把它劈成两半。', 'A point with the whole troop behind it: it drives into a block and splits it in two.'), good: T('方阵、横阵、盾阵和散兵', 'Squares, lines, shield walls and skirmishers'), bad: T('枪阵和圆阵，会把尖头顶住', 'Pikes and circles, which stop its point'), tint: '#ff9a52', gapF: .98, gapR: .96, pace: 1.12, shock: 1.45, brace: .9, breach: 3.6 }),
  snake: plan({ name: T('长蛇阵', 'Long snake'), about: T('拉成一条长蛇，绕着敌阵盘起来，四面一起下手。', 'A long file that winds round a block and strikes from every side at once.'), good: T('枪阵、盾阵，落单的大阵', 'Pikes, shield walls and big blocks on their own'), bad: T('冲起来的骑兵，还有一队接一队的敌军', 'Riders at a gallop, and more of them coming up behind'), tint: '#6fc3a4', gapF: 1.05, gapR: 1.02, pace: 1.16, brace: .8 }),
  vee: plan({ name: T('飞翼阵', 'Flying wing'), about: T('V 字开口朝敌，两翼跑在前面。敌阵一撞进来，三面都是我们的人。', 'A V open towards the enemy, its wings ahead of its middle. Whoever runs into it has us on three sides.'), good: T('枪阵，还有一队接一队的步兵', 'Pikes, and foot soldiers who come block after block'), bad: T('大片爆炸，还有直插中间的锥形阵', 'Blasts, and a wedge right through its middle'), tint: '#8fa8f0', gapF: 1.06, pace: 1.04, brace: 1.2 }),
  circle: plan({ name: T('圆阵', 'Circle'), about: T('人人脸朝外，没有侧面也没有背后。', 'Everybody looks outwards: it has neither flank nor back.'), good: T('骑兵、偷袭和被围的时候', 'Riders, raids, and being surrounded'), bad: T('投石和爆炸', 'Stones and blasts'), tint: '#e0c47a', gapF: .96, gapR: .94, pace: .62, brace: 2.1, guard: 1.25, bite: .92, steps: .8 }),
  turtle: plan({ name: T('龟甲阵', 'Tortoise'), about: T('盾牌遮住前方和头顶，顶着箭雨慢慢推。', 'Shields before and above. It walks slowly through any rain of arrows.'), good: T('飞斧、箭雨和火罐', 'Axes, arrows and fire pots'), bad: T('炮弹、巨兽的重击和身后', 'Blasts, the blows of giants, and its back'), tint: '#c79a6b', gapF: .9, gapR: .86, pace: .66, brace: 1.7, missiles: .22, blasts: 1.3, front: .82, guard: 1.5, bite: .72, steps: .5 }),
  loose: plan({ name: T('疏阵', 'Open order'), about: T('彼此拉开，炸弹和重击一次只碰得到几个人。', 'Spread out, so that a blast or a heavy blow catches only a few.'), good: T('巨兽、投石和爆弹', 'Giants, stones and powder'), bad: T('密集的冲锋', 'Any massed charge'), tint: '#b8c46a', gapF: 1.7, gapR: 1.55, pace: 1.08, brace: .8 }),
  slant: plan({ name: T('雁行阵', 'Echelon'), about: T('一列比一列靠后，前面的人不挡后面人的箭。', 'Each file a step behind the next, so nobody stands in anybody\'s line of fire.'), good: T('远射', 'Shooting'), bad: T('被人贴到跟前', 'Anybody who gets close'), tint: '#c9a6e8', gapF: 1.16, gapR: 1.1, brace: .8 }),
  moon: plan({ name: T('却月阵', 'Half moon'), about: T('背靠一处，弧形朝外。敌人越多，越挤在弧前使不上劲，被压住的人反倒越打越硬。', 'A bow drawn outwards round one spot. The more come, the more they crowd before it and get in each other\'s way, and those inside fight all the harder.'), good: T('人数多出几倍的步兵和骑兵', 'Foot and horse many times its number'), bad: T('投石、爆炸和巨兽的重击', 'Stones, blasts and the blows of giants'), tint: '#f0c64a', gapR: .95, pace: .62, shock: .8, brace: 2.4, missiles: .8, blasts: 1.15, front: .74, guard: 1.45, steps: 1.1 }),
}

/** A band of three: one holds the shield, one strikes, and one waits for the gap. Any formation of foot soldiers can be made up of such bands, three abreast with the shield a step ahead. What it costs: a blast gets all three, and nobody has a second rank to lean on. */
export const SHIELD = 1, BLADE = 2, SHADOW = 3
export const TRIO = { reach: 1.7, steal: .62, block: .3, harm: 1.12, wait: 2.1, blasts: 1.15, brace: .85 }
/** The part of a file in its band. A wedge or a circle counts from the middle, everybody else from the left. */
export const partOf = (files: number, f: number) => (files % 3 ? [SHIELD, SHADOW, BLADE][((f - ((files - 1) >> 1)) % 3 + 3) % 3] : [BLADE, SHIELD, SHADOW][f % 3])

/** Files a formation takes for so many people. `room` is a cap from the outside, such as that of a parade ground. */
export function filesOf(form: Form, n: number, def: UnitDef, room = 24, trio = false): number {
  const wide = def.big ? 6 : def.r > .5 ? 12 : 20
  const f = ((): number => {
    switch (form) {
      case 'line': return n / (def.big ? 1 : def.r > .5 ? 2 : 3)
      case 'wedge': return 2 * Math.max(1, Math.round(Math.sqrt((n + 1) / .92) - 1.1)) + 1
      case 'snake': return def.big ? 1 : def.r > .5 ? (n > 16 ? 2 : 1) : n > 66 ? 3 : 2
      case 'vee': return n / (def.big ? 1 : def.r > .5 ? 2 : 2.7)
      case 'circle': return 2 * radius(n, def.gapF * FORM_PLANS.circle.gapF, def.gapR * FORM_PLANS.circle.gapR) / (def.gapF * FORM_PLANS.circle.gapF) + 1
      case 'turtle': return Math.sqrt(n * 1.35)
      case 'loose': return Math.sqrt(n * 2)
      case 'slant': return n / 3
      case 'moon': return n / (def.big ? 1 : def.r > .5 ? 2 : 3.2)
      default: return Math.sqrt(n * 2)
    }
  })()
  const files = Math.max(1, Math.min(n, Math.round(f), form === 'snake' ? 3 : wide, room))
  if (trio && n > 2 && form !== 'wedge') return Math.max(3, Math.min(Math.round(files / 3) * 3, Math.floor(Math.min(n, wide, room) / 3) * 3))
  // A point needs somebody in the middle.
  return form === 'wedge' && files % 2 === 0 ? Math.max(1, files - 1) : files
}
const radius = (n: number, gf: number, gr: number) => Math.sqrt(n * gf * gr / Math.PI)

/** How far the wings of a V reach ahead of its middle, in metres. */
export const wings = (files: number, gapF: number) => Math.min(7.5, (files - 1) / 2 * gapF * .78)

/** Draws the heads of the files into place, with the shields of the bands of three a step ahead of the rest: `start` is how many metres each of them stands behind the front, and `want` how many ranks deeper than its neighbours a file is to be. `bend` between 0 and 1 is how far the shape has unfolded. */
export function draw(form: Form, files: number, n: number, gapF: number, gapR: number, bend: number, start: number[], want: number[], trio = false) {
  start.length = want.length = files
  const mid = (files - 1) / 2, reach = form === 'vee' ? wings(files, gapF) : 0, R = form === 'circle' ? Math.max(radius(n, gapF, gapR), mid * gapF) : 0
  for (let f = 0; f < files; f++) {
    const u = f - mid, x = Math.abs(u) * gapF
    start[f] = want[f] = 0
    if (form === 'wedge') { start[f] = Math.abs(u) * gapR * .92; want[f] = -Math.abs(u) * .92 }
    else if (form === 'vee') start[f] = mid > 0 ? -reach * (Math.abs(u) / mid) ** 1.15 * bend : 0
    else if (form === 'slant') start[f] = (f / Math.max(1, files - 1)) * Math.min(5, files * gapF * .42)
    else if (form === 'circle') { const c = Math.sqrt(Math.max(0, R * R - x * x)); start[f] = R - c; want[f] = 2 * c / gapR }
    else if (form === 'moon') start[f] = mid > 0 ? wings(files, gapF) * (Math.abs(u) / mid) ** 1.8 * .8 : 0
    if (trio && partOf(files, f) !== SHIELD) start[f] += gapR * .45
  }
}
/** The deepest a formation reaches behind its own front, given how many ranks its files have. */
export const flat = (form: Form) => form === 'block' || form === 'line' || form === 'snake' || form === 'turtle' || form === 'loose'

/** Whether a kind of soldier fights in bands of three at all: foot soldiers with something in their hands. */
export const banded = (def: UnitDef) => !def.air && !def.big && def.r < .5 && def.kind !== 'archer' && def.kind !== 'hero' && !def.powder
/** What the troops of a camp line up in by themselves while nobody is in sight. */
export const usual = (def: UnitDef, stance: Stance): Form => def.kind === 'archer' ? 'slant' : def.big ? 'line' : stance === 'ambush' ? 'loose' : stance === 'flank' ? 'snake' : def.r > .5 && stance === 'charge' ? 'wedge' : 'line'
/** Which formations a kind of soldier can take up. */
export function formsOf(def: UnitDef): Form[] {
  if (def.air) return []
  if (def.kind === 'archer') return ['slant', 'line', 'circle']
  if (def.big) return ['line', 'wedge', 'loose']
  if (def.r > .5) return ['wedge', 'line', 'snake', 'vee', 'loose']
  return def.kind === 'footman' ? ['line', 'wedge', 'snake', 'vee', 'moon', 'circle', 'turtle', 'loose'] : ['wedge', 'line', 'snake', 'vee', 'moon', 'circle', 'loose']
}
