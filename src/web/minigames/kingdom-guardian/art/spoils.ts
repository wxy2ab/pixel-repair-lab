// What a battle leaves lying about: the weapons, shields and helmets of the fallen, planks and wheels of engines, bricks, slates and
// arrows. They are small, seen by the dozen and tumble through the air, so each is made of a few bold pieces. All of them lie along
// x with their flat side down. The first level belongs to the kingdom, the second to the horde.
import type { Paint, Vec } from '../../interstellar-defense/art/forge'
import { BLACK, BRASS, cog, DARK_OAK, GOLD, IRON, leaf, type Mason, OAK, PALE_OAK, plain, plank, rubble, STEEL, stone, team, tile, wheel, cloth, metal, ember } from './mason'

const flat: Vec = [0, 0, Math.PI / 2], up: Vec = [0, Math.PI / 2, 0], DIM = metal(0x8d8d94, .45), BONE = plain(0xd6c7a4, .3), HIDE = plain(0x4d352a, .2), RUST = plain(0x8a4433, .2), HORN = plain(0x5a463c, .4, 0xe0cfa6), WRAP = plain(0x6e452b, .2), CHARRED = plain(0x2d2522, .1)
const own = (f: Mason, kingdom: Paint, horde: Paint) => f.level > 1 ? horde : kingdom
const shaft = (f: Mason, long: number, r = .022, look: Paint = PALE_OAK) => f.pipe(look, [-long / 2, 0, 0], r, r * .86, long, 6)
const headOf = (f: Mason, x: number, look: Paint, size = 1) => { f.plate(look, [x, 0, 0], [[-.02, -.05], [-.05, .06], [-.13, .3], [.05, .27], [.15, .16], [.09, .03]].map(([a, b]) => [a * size, b * size] as [number, number]), .04, { edge: .6, sharp: true, turn: flat }) }

export const SPOILS: Record<string, (f: Mason) => void> = {
  sword(f) { f.plate(STEEL, [.14, 0, 0], [[0, -.045], [.6, -.035], [.74, 0], [.6, .035], [0, .045]], .028, { edge: .6, sharp: true, turn: flat }); f.block(GOLD, [.12, 0, 0], [.05, .05, .24], { edge: .3 }); f.pipe(WRAP, [-.08, 0, 0], .022, .022, .2, 6); f.ball(GOLD, [-.1, 0, 0], [.036, .036, .036], { round: 6 }) },
  cleaver(f) { f.plate(DIM, [.1, 0, 0], [[0, -.03], [.5, -.05], [.56, .09], [.3, .13], [.04, .07]], .03, { edge: .5, turn: flat }); f.pipe(HIDE, [-.14, 0, 0], .024, .024, .26, 6) },
  dagger(f) { f.plate(DIM, [.05, 0, 0], [[0, -.03], [.28, 0], [0, .03]], .022, { edge: .6, turn: flat }); f.pipe(HIDE, [-.1, 0, 0], .02, .02, .16, 5) },
  axe(f) { shaft(f, .8, .024, OAK); headOf(f, .3, own(f, STEEL, DIM)); if (f.level === 1) headOf(f, .3, STEEL, .5) },
  great(f) { f.plate(own(f, STEEL, BLACK), [.16, 0, 0], [[0, -.07], [.86, -.055], [1.05, 0], [.86, .055], [0, .07]], .036, { edge: .6, sharp: true, turn: flat }); f.block(own(f, GOLD, BRASS), [.13, .0, 0], [.06, .06, .36], { edge: .3 }); f.pipe(WRAP, [-.18, 0, 0], .027, .027, .32, 6) },
  pike(f) { shaft(f, 1.9, .02); f.plate(DIM, [.95, 0, 0], [[0, -.05], [.26, 0], [0, .05]], .03, { edge: .6, turn: flat }) },
  lance(f) { f.pipe(plain(0xe6dcc4, .3), [-.7, 0, 0], .045, .016, 1.7, 8); f.turned(GOLD, [-.42, 0, 0], [[.13, 0], [.03, .1]], { round: 9, turn: [0, -Math.PI / 2, 0] }) },
  bow(f) { f.bent(OAK, [[-.1, 0, -.5], [.05, 0, -.3], [.1, 0, 0], [.05, 0, .3], [-.1, 0, .5]], [.012, .02, .024, .02, .012], { round: 5 }); f.bent(cloth(0xd8ccb0), [[-.1, 0, -.5], [-.1, 0, .5]], .005, { round: 3 }) },
  staff(f) { shaft(f, 1.2, .024, DARK_OAK); f.ball(own(f, plain(0x7a86d0, .7), plain(0x8a5ac0, .7)), [.64, 0, 0], [.075, .075, .075], { round: 8 }); f.hoop(BRASS, [.6, 0, 0], .07, .014, { round: 9, turn: up }) },
  hammer(f) { shaft(f, .86, .026, OAK); f.block(own(f, STEEL, DIM), [.38, 0, 0], [.2, .2, .36], { edge: .16 }); f.block(own(f, GOLD, IRON), [.38, 0, 0], [.22, .07, .3], { edge: .2 }) },
  club(f) { f.turned(OAK, [-.4, 0, 0], [[.03, 0], [.04, .3], [.1, .74], [.08, .86], [0, .88]], { round: 8, turn: [0, -Math.PI / 2, 0] }); for (const [x, y, z] of [[.28, .09, 0], [.34, -.03, .1], [.22, -.02, -.1]]) f.gem(BONE, [x, y, z], .03, .1, { sides: 4 }) },
  kite(f) { f.plate(team(), [0, .0, 0], [[-.3, 0], [-.05, -.2], [.22, -.2], [.27, 0], [.22, .2], [-.05, .2]], .05, { edge: .5, turn: flat }); f.plate(GOLD, [0, .02, 0], [[-.2, 0], [0, -.05], [.16, 0], [0, .05]], .045, { edge: .5, turn: flat }) },
  round(f) { const look = own(f, team(), RUST); f.turned(look, [0, -.02, 0], [[0, 0], [.27, 0], [.25, .03], [.09, .07], [0, .075]], { round: 12, crease: .5 }); f.hoop(IRON, [0, 0, 0], .265, .022, { round: 12 }); f.ball(IRON, [0, .055, 0], [.075, .05, .075], { round: 8, from: .5 }) },
  tower(f) { f.block(own(f, team(), HIDE), [0, .01, 0], [.92, .06, .46], { edge: .16 }); for (const x of [-.34, 0, .34]) f.block(IRON, [x, .035, 0], [.05, .04, .48], { edge: .2 }); f.ball(IRON, [0, .05, 0], [.1, .06, .1], { round: 8 }) },
  helm(f) { f.ball(own(f, STEEL, BLACK), [0, .02, 0], [.17, .19, .17], { round: 11, from: .32 }); f.turned(CHARRED, [0, -.05, 0], [[0, .03], [.155, 0], [.15, .02]], { round: 11 }); f.hoop(own(f, GOLD, IRON), [0, -.04, 0], .165, .02, { round: 11 }); f.bent(own(f, team(), RUST), [[-.15, .06, 0], [-.06, .22, 0], [.08, .24, 0], [.15, .1, 0]], [.02, .035, .035, .015], { round: 5, flat: .5 }) },
  horned(f) { f.ball(DIM, [0, .02, 0], [.17, .18, .17], { round: 10, from: .32 }); f.turned(CHARRED, [0, -.05, 0], [[0, .03], [.155, 0], [.15, .02]], { round: 10 }); f.both(() => { f.bent(HORN, [[.02, .06, .14], [.04, .12, .27], [.08, .26, .31]], [.045, .034, .006], { round: 5 }) }) },
  hat(f) { f.turned(own(f, plain(0x6b4a34, .15), HIDE), [0, -.05, 0], [[0, 0], [.24, 0], [.23, .025], [.13, .05], [.11, .17], [0, .2]], { round: 10, crease: .5 }) },
  bone(f) { f.pipe(BONE, [-.15, 0, 0], .025, .022, .3, 6); for (const [x, z] of [[-.16, -.03], [-.16, .03], [.16, -.03], [.16, .03]]) f.ball(BONE, [x, 0, z], [.035, .03, .032], { round: 6 }) },
  skull(f) { f.ball(BONE, [0, .02, 0], [.13, .12, .11], { round: 9 }); f.block(BONE, [.1, -.06, 0], [.1, .07, .12], { edge: .25 }); f.both(() => { f.ball(CHARRED, [.1, .03, .05], [.03, .032, .03], { round: 6 }) }) },
  drum(f) { f.turned(RUST, [0, -.2, 0], [[.24, 0], [.29, .2], [.24, .4]], { round: 12 }); for (const y of [-.2, .2]) f.turned(plain(0xd9c49a, .2), [0, y, 0], y < 0 ? [[0, -.01], [.24, 0]] : [[.24, 0], [0, .01]], { round: 12 }); f.hoop(IRON, [0, -.18, 0], .25, .022, { round: 12 }); f.hoop(IRON, [0, .18, 0], .25, .022, { round: 12 }) },
  wing(f) { f.plate(own(f, leaf(0xc9b48c), leaf(0x5b3a38)), [0, 0, 0], [[-.3, 0], [.1, -.12], [.7, -.05], [.45, .1], [.42, .3], [.18, .2], [.08, .42], [-.12, .22], [-.3, .3]], .025, { edge: .3, turn: flat }) },
  plate(f) { f.plate(own(f, STEEL, BLACK), [0, 0, 0], [[-.2, -.14], [.12, -.17], [.22, .02], [.1, .17], [-.16, .13]], .045, { edge: .4, turn: [0, .12, Math.PI / 2] }); f.block(own(f, GOLD, IRON), [-.02, .028, 0], [.28, .02, .035]) },
  gear(f) { cog(f, [0, 0, 0], .2, own(f, BRASS, IRON), { n: 8, thick: .08 }) },
  plank(f) { f.block(plank(0x8a6038), [0, 0, 0], [1, .06, .17], { edge: .1, taper: [.95, .9] }); f.block(IRON, [.3, .02, 0], [.07, .06, .18], { edge: .1 }) },
  beam(f) { f.block(OAK, [0, 0, 0], [1.7, .17, .17], { edge: .08 }); f.block(IRON, [-.6, 0, 0], [.09, .19, .19], { edge: .1 }) },
  wheel(f) { f.at([0, 0, 0], [0, 0, Math.PI / 2], () => { wheel(f, [0, 0, 0], .42, { thick: .1, spokes: 6 }) }) },
  stone(f) { f.rock(rubble(0xb0a99b), [0, 0, 0], [.16, .13, .14], 5, { rough: .24, fine: 0 }) },
  brick(f) { f.block(stone(0xb3aa98), [0, 0, 0], [.42, .22, .28], { edge: .1, turn: [.1, 0, .06] }) },
  slate(f) { f.block(tile(0x4a6188), [0, 0, 0], [.34, .035, .26], { edge: .1 }) },
  ember(f) { f.rock(ember(0xff6a20), [0, 0, 0], [.13, .1, .12], 8, { rough: .28, fine: 0 }) },
  dart(f) { f.pipe(PALE_OAK, [-.62, 0, 0], .013, .013, .6, 4); f.plate(own(f, plain(0xe6e0d2, .1), plain(0x7a3d30, .1)), [-.62, 0, 0], [[0, -.045], [.16, -.045], [.2, 0], [.16, .045], [0, .045]], .008, { turn: flat }); f.plate(own(f, plain(0xe6e0d2, .1), plain(0x7a3d30, .1)), [-.62, 0, 0], [[0, -.045], [.16, -.045], [.2, 0], [.16, .045], [0, .045]], .008); f.gem(STEEL, [0, 0, 0], .025, .07, { sides: 4, turn: up }) },
  bolt(f) { f.pipe(DARK_OAK, [-1.3, 0, 0], .034, .034, 1.3, 6); for (const t of [flat, [0, 0, 0] as Vec]) f.plate(team(), [-1.3, 0, 0], [[0, -.11], [.28, -.09], [.36, 0], [.28, .09], [0, .11]], .016, { turn: t }); f.gem(STEEL, [.02, 0, 0], .06, .2, { sides: 4, turn: up }) },
  ball(f) { f.ball(BLACK, [0, 0, 0], [.19, .19, .19], { round: 11 }) },
  grenade(f) { f.ball(BLACK, [0, 0, 0], [.24, .24, .24], { round: 12 }); f.hoop(BRASS, [0, 0, 0], .245, .025, { round: 14 }); f.rod(BRASS, [0, .21, 0], .07, .06, .08, { round: 8 }); f.bent(cloth(0xb99b68), [[0, .28, 0], [.04, .36, 0], [.12, .4, 0]], .014, { round: 4 }) },
  pot(f) { f.turned(plain(0x9a5a3c, .25), [0, -.18, 0], [[.1, 0], [.2, .1], [.22, .22], [.12, .34], [.13, .39], [0, .4]], { round: 11 }); f.hoop(cloth(0xc9ab74), [0, .14, 0], .12, .02, { round: 9 }) },
  flask(f) { f.ball(plain(0x9fd6ec, .9), [0, 0, 0], [.2, .2, .2], { round: 11 }); f.rod(plain(0xcfe4ea, .8), [0, .17, 0], .06, .07, .13, { round: 8 }); f.rod(OAK, [0, .28, 0], .05, .05, .06, { round: 6 }) },
  missile(f) { f.rock(rubble(0xa49c90), [0, 0, 0], [.62, .56, .58], 12, { rough: .2, fine: 1 }) },
  meteor(f) { f.rock(rubble(0x4a3f42), [0, 0, 0], [.8, .72, .76], 19, { rough: .26, fine: 1 }); for (let k = 0; k < 7; k++) { const a = k * 2.4, b = Math.sin(k * 1.7); f.rock(ember(0xff6a20), [Math.cos(a) * .55 * Math.cos(b), Math.sin(b) * .5, Math.sin(a) * .55 * Math.cos(b)], [.28, .2, .26], k + 40, { rough: .3, fine: 0 }) } },
}
