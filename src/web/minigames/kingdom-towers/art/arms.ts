// What flies through the air and what is put upon a tower: arrows, bombs and rockets, boulders, ice, chains with their lock, and
// the scaffold of a building site. Everything that flies points ahead along x.
import { type Model, thing } from '../scene/cast'
import { gadget, sway } from './gadget'
import { blend, bone, chance, dyed, gem, hide, ice, iron, lamp, matt, metal, oak, plain, polished, pole, rock, rope, type Smith, steel, stones, type Vec, brass, gold, ember, shade, paper, wood } from './stuff'

const small = { coarse: 1 as const, fine: 2.4 }
/** A shaft from the nock to the head, thicker than a real one: it has to be seen from thirty metres away. */
const shaft = (f: Smith, long: number, r: number, look = pole(0x8a6238)) => f.pipe(look, [-long, 0, 0], r, r * .9, long, 7)
const vanes = (f: Smith, x: number, size: number, look = plain(0xe8dcc0), many = 3) => { for (let k = 0; k < many; k++) f.at([x, 0, 0], [0, 0, k / many * Math.PI * 2], () => f.plate(look, [0, 0, 0], [[-size, .012], [-size * 1.35, size * .52], [-size * .3, size * .42], [0, .012]], .012)) }
const head = (f: Smith, x: number, long: number, wide: number, look = steel) => { for (const roll of [0, Math.PI / 2]) f.at([x, 0, 0], [0, 0, roll], () => f.plate(look, [0, 0, 0], [[long, 0], [0, wide], [long * .16, 0], [0, -wide]], .022, { sharp: true })) }

export const ARMS: Record<string, Model> = {
  arrow: thing('arrow', f => { shaft(f, .66, .02); head(f, 0, .17, .06); vanes(f, -.5, .13) }, small),
  elfArrow: thing('elf arrow', f => { shaft(f, .7, .018, pole(0xd8c69a)); head(f, 0, .22, .05, polished(0xd8c890)); vanes(f, -.5, .17, plain(0xb9a35e), 2) }, small),
  rider: thing('short arrow', f => { shaft(f, .5, .02); head(f, 0, .13, .06, iron(0x6a6660)); vanes(f, -.36, .12, plain(0xb0704a)) }, small),
  bolt: thing('ballista bolt', f => { shaft(f, 1.25, .045, pole(0x6b4a2c)); f.pipe(brass, [-.2, 0, 0], .062, .062, .1, 8).pipe(brass, [-1.1, 0, 0], .06, .06, .08, 8); head(f, -.02, .42, .12, polished(0xcfd6de)); vanes(f, -.92, .28, iron(0x55585e), 4) }, small),
  spear: thing('spear', f => { shaft(f, 1.15, .026); head(f, 0, .28, .07) }, small),
  harpoon: thing('harpoon', f => { shaft(f, 1.05, .032, pole(0x5d4a38)); head(f, 0, .3, .1, iron(0x8d959c)); f.both(s => { f.rod(iron(0x8d959c), [.08, 0, .03], .02, .004, .2, { round: 5, turn: [.6 + s * 0, Math.PI / 2 + .4, 0] }) }) }, small),
  dagger: thing('dagger', f => { f.pipe(hide, [-.16, 0, 0], .022, .022, .13, 7).block(brass, [-.02, 0, 0], [.03, .035, .13], { edge: .2 }).plate(polished(0xd8dde4), [0, 0, 0], [[.34, 0], [.02, .035], [0, 0], [.02, -.035]], .02, { sharp: true }) }, small),
  axe: thing('axe', f => { shaft(f, .52, .024); f.plate(steel, [-.08, 0, 0], [[-.06, .02], [-.12, .24], [.02, .27], [.15, .19], [.07, .02]], .035, { sharp: true }).plate(steel, [-.08, 0, 0], [[-.06, -.02], [-.1, -.13], [.08, -.12], [.07, -.02]], .035) }, small),
  cannon: thing('cannon ball', f => { f.ball(iron(0x3a3c42), [0, 0, 0], [.17, .17, .17], { round: 14 }).hoop(iron(0x55585e), [0, 0, 0], .168, .012, { round: 16, turn: [0, 0, Math.PI / 2] }) }, small),
  bomb: thing('bomb', f => { f.ball(iron(0x2d2f36), [0, 0, 0], [.26, .26, .26], { round: 16 }).hoop(brass, [0, 0, 0], .258, .022, { round: 18 }).rod(brass, [0, .23, 0], .09, .075, .08, { round: 10 }).bent(rope, [[0, .3, 0], [.03, .4, 0], [.1, .46, .02]], .018).ball(lamp(0xffb347), [.11, .48, .02], [.045, .045, .045], { round: 7 }) }, small),
  bomblet: thing('bomblet', f => { f.ball(iron(0x3a342e), [0, 0, 0], [.12, .12, .12], { round: 10 }).hoop(brass, [0, 0, 0], .118, .014, { round: 12 }) }, small),
  /** Under a balloon hang bombs with fins, painted in rings. */
  balloon: thing('falling bomb', f => { f.turned(iron(0x4a4c52), [0, 0, 0], [[0, -.34], [.1, -.3], [.17, -.12], [.18, .04], [.12, .22], [.05, .3], [0, .32]], { round: 14, turn: [0, -Math.PI / 2, 0] }).hoop(matt(0xb5502e), [-.02, 0, 0], .178, .02, { round: 16, turn: [0, -Math.PI / 2, 0] }); vanes(f, -.2, .22, matt(0xb5502e), 4) }, small),
  rocket: thing('rocket', f => {
    f.turned(matt(0xc9c2b2), [0, 0, 0], [[0, -.52], [.07, -.52], [.1, -.44], [.105, .1], [.105, .16], [.07, .3], [.025, .42], [0, .44]], { round: 14, turn: [0, -Math.PI / 2, 0], crease: .3 }).pipe(dyed(0xffffff), [.14, 0, 0], .1, .02, .3, 12).pipe(brass, [-.1, 0, 0], .11, .11, .05, 12).pipe(iron(0x3a3c42), [-.62, 0, 0], .085, .06, .12, 12); vanes(f, -.34, .3, matt(0x8a3a2c), 4)
  }, small),
  /** A piece of bone the bone mages throw. */
  boneBolt: thing('flying bone', f => { f.pipe(bone(0xe6dcc0), [-.2, 0, 0], .035, .03, .38, 7); for (const x of [-.2, .18]) f.both(() => f.ball(bone(0xe6dcc0), [x, 0, .035], [.05, .05, .05], { round: 7 })) }, small),
  dynamite: thing('dynamite', f => { for (const [y, z] of [[.05, 0], [-.03, .05], [-.03, -.05]]) f.pipe(matt(0x9c3a2a), [-.2, y, z], .052, .052, .4, 9); f.hoop(rope, [0, 0, 0], .1, .014, { round: 12, turn: [0, -Math.PI / 2, 0] }).bent(rope, [[.2, .04, 0], [.28, .09, 0], [.32, .16, 0]], .014).ball(lamp(0xffb347), [.33, .18, 0], [.04, .04, .04], { round: 6 }) }, small),
  flask: thing('flask', f => { f.ball({ ...gem(0x9a6ac0), kind: 22 }, [0, 0, 0], [.12, .12, .12], { round: 11 }).rod(gem(0xc0a0d8), [0, .1, 0], .035, .03, .1, { round: 7 }).rod(hide, [0, .19, 0], .035, .03, .05, { round: 7 }) }, small),
  stone: thing('thrown rock', f => { f.rock(rock(0x857c70), [0, 0, 0], [.2, .17, .18], 4, { rough: .16 }) }, small),
  boulder: thing('boulder', f => { for (let k = 0; k < 4; k++) f.sorts([k], () => f.rock(rock([0x857c70, 0x7a7268, 0x8f8474, 0x746e68][k]), [0, .42, 0], [.52, .46 - k * .03, .5], 11 + k * 7, { rough: .15 })) }, { coarse: 1 }),
  /** A burning lump out of the sky. */
  meteor: thing('meteor', f => { f.rock(ember(0x7a3a20), [0, 0, 0], [.62, .55, .58], 5, { rough: .2 }); for (const [k, at] of ([[.3, .3, .2], [-.3, .2, -.3], [.1, -.3, .35]] as Vec[]).entries()) f.rock(rock(0x3c332e), at, [.3, .26, .28], k * 5 + 2, { rough: .22 }) }, { coarse: 1 }),
  mine: thing('mine', f => { f.turned(iron(0x5a5148), [0, 0, 0], [[.3, 0], [.32, .05], [.26, .11], [.12, .15], [0, .155]], { round: 16 }).hoop(brass, [0, .06, 0], .3, .018, { round: 18 }); f.around(6, .22, (at, yaw) => f.rod(iron(0x8d8478), [at[0], .1, at[2]], .02, .012, .07, { round: 5, turn: [yaw, 0, 0] })); f.ball(lamp(0xe0683a), [0, .16, 0], [.05, .04, .05], { round: 8 }) }, small),
  egg: thing('egg', f => { f.ball(matt(0xd8cbb0), [0, .16, 0], [.13, .17, .13], { round: 12 }) }, small),
  coin: thing('coin', f => { f.rod(gold, [0, 0, 0], .1, .1, .03, { round: 12, turn: [0, 0, Math.PI / 2] }) }, small),
  crate: thing('crate', f => { f.block(oak, [0, .28, 0], [.56, .56, .56], { edge: .05 }); for (const y of [.06, .5]) f.block(iron(0x4d4f55), [0, y, 0], [.6, .05, .6], { edge: .2 }) }, { coarse: 1 }),

  // ---- what lies upon a tower ----------------------------------------------------------------------------
  /** Crystals of ice that have grown up a wall: five kinds of clusters, each leaning outwards along x. */
  crystals: thing('ice crystals', f => {
    const clear = ice(0xa8d6ee, 0xeaf8ff), deep = ice(0x6fb2dc, 0xc8ecff)
    for (let k = 0; k < 5; k++) f.sorts([k], () => { const random = chance(k * 31 + 7); for (let i = 0; i < 6; i++) { const big = i === 0, a = (i / 6 - .5) * 2.4 + (random() - .5) * .4, tall = big ? 1 : .34 + random() * .42; f.gem(i % 2 ? deep : clear, [big ? 0 : Math.cos(a) * .12, -.03, Math.sin(a) * .24], big ? .19 : .08 + random() * .06, tall, { sides: 6, tip: .3, foot: 0, turn: [a * .6, -.1 - random() * .42 - (big ? 0 : .16), 0] }) } })
  }, { coarse: 1 }),
  icicle: thing('icicles', f => { const look = ice(0xc8ecff, 0x9fd0ea); for (let k = 0; k < 5; k++) f.sorts([k], () => { const random = chance(k * 17 + 3); for (let i = 0; i < 4; i++) { const long = .16 + random() * .3; f.rod(look, [(random() - .5) * .04, -long, (i - 1.5) * .1], .002, .035 + random() * .02, long, { round: 6 }) } }) }, { coarse: 1 }),
  /** Splinters that fly off when somebody hits the ice. */
  floe: thing('ice splinter', f => { f.gem(ice(0xa8d6ee, 0xeaf8ff), [0, -.12, 0], .07, .26, { sides: 5, tip: .5, foot: .4 }) }, small),
  /** One turn of a heavy chain about a round wall of one metre. */
  chain: thing('chain', f => {
    const look = iron(0x6c6a72), many = 30
    if (f.far > 0) { f.hoop(look, [0, 0, 0], 1.02, .05, { round: 36 }); return }
    for (let k = 0; k < many; k++) { const a = k / many * Math.PI * 2; f.at([Math.cos(a) * 1.02, 0, Math.sin(a) * 1.02], [-a - Math.PI / 2, 0, k % 2 ? Math.PI / 2 - .25 : .25], () => f.at([0, 0, 0], () => f.hoop(look, [0, 0, 0], .085, .026, { round: 9 }))) }
  }, { coarse: 1 }),
  lock: { name: 'lock', coarse: 1, rig: gadget([{ at: [0, 0, 0], idle: t => ({ pitch: sway(t, .06), roll: sway(t, .04, .3) }) }], { frames: 40 }), build: f => {
    f.on(1); const look = metal(0x5a4a72), edge = brass
    f.block(look, [0, -.3, 0], [.14, .4, .46], { edge: .16 }).block(edge, [.02, -.12, 0], [.14, .05, .5], { edge: .2 }).block(edge, [.02, -.48, 0], [.14, .05, .5], { edge: .2 }).bent(iron(0x8a8692), [[0, -.1, -.15], [0, .1, -.15], [0, .19, 0], [0, .1, .15], [0, -.1, .15]], .038, { round: 8 })
    f.ball(lamp(0xb48cff), [.075, -.27, 0], [.02, .06, .06], { round: 10 }).block(lamp(0xb48cff), [.075, -.37, 0], [.02, .12, .035], { edge: .1 })
  } },
  /** Poles, planks and a ladder around whatever is being built; it is one metre wide and one high. */
  scaffold: thing('scaffold', f => {
    const p = pole(0xb08a54), q = pole(0x96703f), many = 4
    f.around(many, 1.18, ([x, , z]) => { f.rod(p, [x, 0, z], .04, .034, 1.1, { round: 6 }) }, .5)
    for (const y of [.5, .98]) f.around(many, .85, ([x, , z], yaw) => { f.block(wood(0xa67c48), [x, y, z], [.34, .035, 1.55], { edge: .1, turn: [yaw, 0, 0] }).at([x * 1.18, y - .1, z * 1.18], [yaw, 0, 0], () => f.rod(q, [0, 0, -.86], .026, .026, 1.72, { round: 5, turn: [0, 0, Math.PI / 2] })) })
    f.around(many, .98, ([x, , z], yaw, k) => { if (k % 2) return; f.at([x, .24, z], [yaw, 0, .55], () => f.rod(q, [0, -.55, 0], .022, .022, 1.2, { round: 5 })) })
    f.at([1.22, 0, .2], [0, .12, 0], () => { f.both(() => f.rod(p, [0, 0, .13], .022, .022, 1.15, { round: 5 })); for (let k = 1; k < 7; k++) f.rod(q, [0, k * .16, -.13], .014, .014, .26, { round: 5, turn: [0, 0, Math.PI / 2] }) })
  }, { coarse: 1 }),
  /** A little banner that is stuck on top for an order of war. */
  pennant: { name: 'pennant', coarse: 1, rig: gadget([{ at: [0, 1.05, 0], idle: t => ({ yaw: sway(t, .16), pitch: sway(t, .05, .3, 2) }) }], { frames: 60 }), build: f => {
    f.rod(pole(0x7a5a34), [0, 0, 0], .025, .02, 1.12, { round: 7 }).ball(gold, [0, 1.15, 0], [.05, .06, .05], { round: 8 }); f.on(1).sheet({ ...dyed(0xffffff), kind: 26 }, [0, .2, .4, .6, .8].map(x => [0, 1].map((y): Vec => [-x, -y * (.4 - x * .16) + Math.sin(x * 5) * .03, Math.sin(x * 6) * .05])), .012).on(0)
  } },
  /** Sticks out of a wall where something has been riveted, hexed or pinned. */
  nail: thing('nail', f => { f.pipe(iron(0x4a4650), [-.34, 0, 0], .03, .012, .34, 6).ball(iron(0x6a6672), [-.35, 0, 0], [.03, .06, .06], { round: 8 }) }, small),
  scroll: thing('hex paper', f => { f.sheet(paper(0xe8dcb8), [0, .25, .5, .75, 1].map(t => [-.5, .5].map((z): Vec => [Math.sin(t * 3) * .03, -t * .42, z * .2])), .008).block(matt(0x7a2f28), [.012, -.2, 0], [.01, .2, .05], { edge: .1 }).block(matt(0x7a2f28), [.012, -.14, 0], [.01, .04, .13], { edge: .1 }) }, small),
  web: thing('cobweb', f => { const look = matt(0xe4e2dc); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; f.bent(look, [[0, 0, 0], [Math.cos(a) * .5, Math.sin(a) * .5, .02]], .008, { round: 3 }) } for (const r of [.16, .3, .43]) f.bent(look, Array.from({ length: 8 }, (_, k): Vec => { const a = k / 7 * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, .02] }), .006, { round: 3 }) }, small),
  /** A stone coffin of masonry pieces for whatever flies apart. */
  brick: thing('brick', f => { for (let k = 0; k < 4; k++) f.sorts([k], () => f.block(stones(shade(blend(0xa89e8c, 0x8a7f70, k / 4), 1), .5), [0, 0, 0], [.26 + k * .03, .15, .18], { edge: .16 })) }, small),
  plank: thing('plank', f => { for (let k = 0; k < 3; k++) f.sorts([k], () => f.block(pole(0x94703f), [0, 0, 0], [.52 + k * .12, .045, .12], { edge: .12 })) }, small),
}
