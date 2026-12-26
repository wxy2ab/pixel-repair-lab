// Things that turn up on the field for a while: parachutes, the torches that count how long a war order still takes, signal rockets.
import { type Model, thing } from '../scene/cast'
import { brass, cloth, dyed, iron, lamp, oak, pole, rope, type Smith, type Vec } from './stuff'

const gores = (f: Smith, r: number, high: number) => {
  // Eight strips of cloth, every other one in the colours of the side, each with a scalloped edge.
  const many = 8, rows = 4; for (let k = 0; k < many; k++) {
    const net: Vec[][] = []; for (let j = 0; j <= rows; j++) { const u = j / rows, a = u * Math.PI * .5; net.push([0, .5, 1].map((v): Vec => { const q = (k + v) / many * Math.PI * 2, puff = 1 + (v === .5 ? .07 * u : 0), y = Math.cos(a) * high - (v === .5 ? 0 : .07 * u * u); return [Math.cos(q) * Math.sin(a) * r * puff, y, Math.sin(q) * Math.sin(a) * r * puff] })) }
    f.sheet(k % 2 ? dyed(0xffffff) : cloth(0xd2c2a0), net, .012)
  }
}
export const FIELD: Readonly<Record<'chute' | 'torch', Model>> = {
  /** Its lines meet at the origin, on somebody's shoulders. */
  chute: thing('parachute', f => { f.at([0, 1.05, 0], [0, 0, 0], () => { gores(f, .95, .62); f.hoop(rope, [0, .6, 0], .09, .02, { round: 8 }) }); f.middle(() => { for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; f.bent(rope, [[0, 0, 0], [Math.cos(a) * .5, .55, Math.sin(a) * .5], [Math.cos(a) * .93, 1.02, Math.sin(a) * .93]], .007, { round: 3 }) } }) }, { fine: 1.4 }),
  /** Rank 1: it burns. Rank 2: it blazes. */
  torch: thing('drum torch', f => {
    f.rod(pole(0x6b4a2c), [0, 0, 0], .03, .026, .46, { round: 6 }).turned(iron(0x4a4640), [0, .42, 0], [[.03, 0], [.075, .05], [.085, .11], [.07, .12]], { round: 8 }); f.middle(() => f.hoop(brass, [0, .5, 0], .08, .01, { round: 8 }).block(oak, [0, .02, 0], [.14, .04, .14], { edge: .2 }))
    // A tongue of fire with smaller ones around it. Sparks and live flames are added by the battle.
    const tongue = (color: number, x: number, z: number, wide: number, high: number, lean: number) => f.bent(lamp(color), [[x, .53, z], [x * 1.5 + lean * .2, .53 + high * .35, z * 1.5], [x * 1.1 - lean * .5, .53 + high * .7, z], [x * .6 + lean, .53 + high, z * .6]], [wide * .7, wide, wide * .55, .004], { round: 6 })
    f.rank(1, () => { tongue(0xf08a2c, 0, 0, .05, .2, .03); f.middle(() => { tongue(0xe06a1e, .035, .02, .028, .13, .02); tongue(0xe06a1e, -.03, -.03, .028, .12, -.02) }) })
    f.rank(2, () => { tongue(0xffb648, .01, .01, .062, .3, -.04); f.middle(() => { tongue(0xf08a2c, .045, -.03, .036, .2, .03); tongue(0xf08a2c, -.045, .03, .036, .19, -.03) }) })
  }, { coarse: 1, fine: 1.6 }),
}
