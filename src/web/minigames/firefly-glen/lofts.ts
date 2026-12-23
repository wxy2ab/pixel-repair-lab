// What a building can still become once it has been improved twice. A few landmarks go far up, some of their neighbours put
// on a floor or two, and everything else stays low and grows prettier instead: roses over the roof, a pond by the door.
// That way the town gets a skyline with a front row, a middle and a few towers behind.
import type { Glen } from './core'
import { dice } from './maths'
import { T, type Text } from './words'

export type LoftId = 'room' | 'garden' | 'books' | 'terrace' | 'craft' | 'music' | 'nursery' | 'stars'
export type GraceId = 'roses' | 'meadow' | 'lamps' | 'pond' | 'arbor' | 'doves'
export type ExtraId = LoftId | GraceId
export type Extra = {
  id: ExtraId; name: Text; boon: Text; /** What the people who would like it say. */ say: Text
  gives?: Partial<Record<'food' | 'crafts' | 'glow', number>>; /** A bed more. */ bed?: boolean; /** How much faster everybody learns, or gets to know each other. */ learn?: number; bond?: number; /** Who wakes up gladder. */ glad?: 'here' | 'kids'
}
/** Heights of the sculpted floors in metres. */
export const LOFT_HIGH: Readonly<Record<LoftId, number>> = { room: 2.2, garden: 2.2, books: 2.6, terrace: 2.1, craft: 2.3, music: 2.4, nursery: 2.1, stars: 2.4 }
export const LOFTS: readonly Extra[] = [
  { id: 'room', name: T('卧房', 'Bedrooms'), boon: T('这家多住一个人', 'Room for one more person here'), say: T('楼上再添一张床，客人就不用打地铺了。', 'One more bed upstairs, and no guest sleeps on the floor.'), bed: true },
  { id: 'garden', name: T('空中花园', 'Hanging garden'), boon: T('每天多收 1.5 份粮食', '1.5 more food every day'), say: T('藤蔓垂得那么长，晾衣服要先跟它商量。', 'The vines hang so low that washing day needs their permission.'), gives: { food: 1.5 } },
  { id: 'books', name: T('书阁', 'Reading room'), boon: T('全镇学手艺快 3%', 'Everybody learns a trade 3% faster'), say: T('最高那排书，留给刚刚长高的人。', 'The top shelf is for whoever has just grown tall enough.'), learn: .03 },
  { id: 'terrace', name: T('露台', 'Terrace'), boon: T('这里的人醒来更开心', 'The people here wake up gladder'), say: T('在上面喝茶，云从脚边走过去。', 'Tea up there comes with clouds walking past your feet.'), glad: 'here' },
  { id: 'craft', name: T('工坊层', 'Workshop floor'), boon: T('每天多 1 件手作', '1 more handicraft every day'), say: T('吊上来的箱子，绳子都打两个结。', 'Every crate that comes up the hoist gets two knots.'), gives: { crafts: 1 } },
  { id: 'music', name: T('乐阁', 'Music loft'), boon: T('朋友亲近得快 3%', 'Friendships grow 3% faster'), say: T('风大的日子，铃铛自己会排练。', 'On windy days the bells rehearse by themselves.'), bond: .03 },
  { id: 'nursery', name: T('童话屋', 'Playroom'), boon: T('孩子们更开心', 'Happier children'), say: T('下楼有两条路，大人只肯承认一条。', 'There are two ways down, and grown-ups will only admit to one.'), glad: 'kids' },
  { id: 'stars', name: T('观星层', 'Star floor'), boon: T('每天清晨多 1 点光', '1 more light every morning'), say: T('望远镜对着天，倒过来看就是我们家。', 'Point it up and see the stars. Turn it round and there is our house.'), gives: { glow: 1 } },
]
export const GRACES: readonly Extra[] = [
  { id: 'roses', name: T('花藤满屋', 'Climbing roses'), boon: T('这里的人醒来更开心', 'The people here wake up gladder'), say: T('窗户要留出来，别的地方都归花。', 'The windows stay ours. The rest belongs to the roses.'), glad: 'here' },
  { id: 'meadow', name: T('门前花海', 'Sea of flowers'), boon: T('蜜蜂来了，每天多 1 份粮食', 'The bees move in: 1 more food every day'), say: T('只撒了一把种子，后来就收不住了。', 'It was only one handful of seeds, and then there was no stopping it.'), gives: { food: 1 } },
  { id: 'lamps', name: T('灯串小院', 'Yard of lamps'), boon: T('每天清晨多 1 点光', '1 more light every morning'), say: T('晚回来的人，老远就认得哪盏是自己家。', 'Whoever comes home late can tell from afar which lamps are theirs.'), gives: { glow: 1 } },
  { id: 'pond', name: T('锦鲤小池', 'Koi pond'), boon: T('朋友亲近得快 3%', 'Friendships grow 3% faster'), say: T('路过的人都会蹲下来，一蹲就聊上了。', 'Everybody who passes squats down for a look, and then they talk.'), bond: .03 },
  { id: 'arbor', name: T('葡萄架', 'Grape arbour'), boon: T('每天多收 1 份粮食', '1 more food every day'), say: T('最甜的那串，总是挂在够不着的地方。', 'The sweetest bunch always hangs just out of reach.'), gives: { food: 1 } },
  { id: 'doves', name: T('鸽舍', 'Dovecote'), boon: T('每天多 1 件手作材料', 'Makings for 1 more handicraft every day'), say: T('白鸽认得路，也认得每个人的窗台。', 'The doves know the way, and everybody\'s window sill.'), gives: { crafts: 1 } },
]
export const extraById: ReadonlyMap<string, Extra> = new Map([...LOFTS, ...GRACES].map(e => [e.id, e]))
export const isLoft = (id: string): id is LoftId => id in LOFT_HIGH

/** Floors that a building has room for. The ones that are not listed keep their height for good. */
const HIGH: Readonly<Record<string, number>> = {
  library: 5, teahouse: 3, mill: 2, h6: 2, school: 1, h10: 1, h3: 1,
  lanterns: 3, inn: 1, h11: 1, herbalist: 3, dairy: 1, h16: 1, museum: 3, h18: 2, music: 1, noodle: 3, h21: 2, glass: 1, clock: 4, h24: 2, academy: 1,
}
const PLAIN = new Set(['market', 'dock', 'tower', 'altar', 'shrine', 'healtree', 'temple', 'beacon', 'dome', 'footbridge', 'lamps', 'paving', 'avenue', 'plaza', 'riverlight', 'woodlight'])
/** Things that cannot be done to a building of such a shape, or for which its yard has no corner left. */
const NOT: Readonly<Record<string, readonly ExtraId[]>> = { h1: ['arbor'], h8: ['pond'], h17: ['pond'], apiary: ['roses', 'arbor'], stage: ['roses', 'doves'], orchard: ['roses', 'arbor'], bazaar: ['roses'], moongarden: ['roses', 'meadow'], teagarden: ['roses'], greenhouse: ['roses'], bath: ['pond'], boatyard: ['roses'] }
const LOW = 3
export const growsUp = (id: string) => id in HIGH
/** How many times a building can still be added to once it is as good as it gets. */
export const extraRoom = (id: string) => HIGH[id] ?? (PLAIN.has(id) ? 0 : LOW)
/** The stage a town has to reach before addition number `n`, counted from 1. */
export const extraStage = (n: number) => Math.min(6, 2 + n)
/** Wood, food, handicrafts and hours. A floor is a house of its own; a yard full of flowers is not. The first of each comes cheap, so that the town begins to rise while it is still small. */
export const extraPrice = (id: string, n: number): readonly [number, number, number, number] => growsUp(id) ? [18 + 6 * n, 10 + 4 * n, 5 + 6 * n, 13 + 3 * n] : [8 + 2 * n, 8 + 4 * n, 4 + 6 * n, 8 + 2 * n]
const HOME_ONLY: readonly ExtraId[] = ['room', 'nursery']
/** Three things the people of a house could imagine next. They do not change their minds until one of them is done. */
export function ideas(g: Pick<Glen, 'lofts' | 'seed'>, id: string): ExtraId[] {
  const have = g.lofts[id] ?? [], home = /^h\d/.test(id), up = growsUp(id), list = (up ? LOFTS : GRACES).map(e => e.id).filter(e => !NOT[id]?.includes(e) && (up ? e !== have[have.length - 1] && (home || !HOME_ONLY.includes(e)) : !have.includes(e)))
  const roll = dice([...id].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, g.seed + have.length * 7919) >>> 0), out: ExtraId[] = []; while (out.length < 3 && list.length) out.push(...list.splice(Math.floor(roll() * list.length), 1)); return out
}
/** How a building looks one day if everybody gets what they think of first. */
export function someday(g: Pick<Glen, 'seed'>, id: string): ExtraId[] { const list: ExtraId[] = []; for (let i = extraRoom(id); i > 0; i--) list.push(ideas({ seed: g.seed, lofts: { [id]: list } }, id)[0]); return list }
/** What of a list of additions a building can really have. */
export const fitting = (id: string, list: readonly string[]) => { const up = growsUp(id); return list.filter((e, i): e is ExtraId => extraById.has(e) && isLoft(e) === up && !NOT[id]?.includes(e as ExtraId) && (up || list.indexOf(e) === i)).slice(0, extraRoom(id)) }
/** Everything that has been added in the whole town, one after the other. */
const all = function* (g: Pick<Glen, 'lofts'>) { for (const id in g.lofts) for (const e of g.lofts[id]) { const def = extraById.get(e); if (def) yield def } }
export const extrasIn = (g: Pick<Glen, 'lofts'>, kind?: ExtraId) => { let n = 0; for (const e of all(g)) if (!kind || e.id === kind) n++; return n }
export function extraGives(g: Pick<Glen, 'lofts'>) { const sum = { food: 0, crafts: 0, glow: 0 }; for (const e of all(g)) if (e.gives) for (const k in e.gives) sum[k as 'food'] += e.gives[k as 'food']!; return sum }
const boost = (g: Pick<Glen, 'lofts'>, k: 'learn' | 'bond') => { let n = 1; for (const e of all(g)) n += e[k] ?? 0; return Math.min(1.45, n) }
export const learnBoost = (g: Pick<Glen, 'lofts'>) => boost(g, 'learn'), bondBoost = (g: Pick<Glen, 'lofts'>) => boost(g, 'bond')
export const extraBeds = (g: Pick<Glen, 'lofts'>, home: string) => (g.lofts[home] ?? []).filter(e => extraById.get(e)?.bed).length
/** How many things about a house make the people there glad. */
export const gladAt = (g: Pick<Glen, 'lofts'>, id: string) => (g.lofts[id] ?? []).filter(e => extraById.get(e)?.glad === 'here').length
export const kidsGlad = (g: Pick<Glen, 'lofts'>) => { let n = 0; for (const e of all(g)) if (e.glad === 'kids') n++; return Math.min(6, n * 1.5) }
