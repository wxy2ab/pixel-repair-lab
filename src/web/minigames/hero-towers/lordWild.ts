import type { JointMotion, LordMoves, LordPose } from './lordPose'

const { sin, cos, max } = Math

// The wheel is mounted at 65° in the model. Convert a turn around its own
// inclined axle to Sculta XYZ Euler angles, so its rim never cuts through the heads.
const axleY = -sin(65 * Math.PI / 180)
const axleZ = cos(65 * Math.PI / 180)

function wheel(angle: number): JointMotion {
  const s = sin(angle), c = cos(angle)
  return [0, .61, 1.74,
    Math.atan2(-(1 - c) * axleY * axleZ, c + (1 - c) * axleZ * axleZ),
    Math.asin(s * axleY), Math.atan2(s * axleZ, c)]
}

// Pairs use l/r before the leg index. Successive pairs alternate their support side.
function foot(joint: string, p: LordPose, reach: number, lift: number): JointMotion {
  const side = joint.endsWith('l') || joint.at(-2) === 'l' ? -1 : 1
  const beat = joint.endsWith('1') || joint.endsWith('3') ? -side : side
  const step = beat * p.stride
  return [0, 0, 0, 0, 0, 0, 0, reach * step * sin(p.walk), lift * max(0, step * cos(p.walk))]
}

export const wildMoves: LordMoves = {
  // The bite comes from below the lantern. Silk hatches from the raised abdomen.
  lord02a: (joint, p) => {
    const { time, attack, wind, cast, release } = p
    if (joint === 'lamp') return [0, .23, .87,
      .09 * sin(time * 3) + .18 * wind + .56 * cast - .35 * release,
      .15 * cast * sin(time * 13), 0, 0, 0, .17 * cast]
    if (joint === 'bite') return [0, -.42, .96,
      .32 * attack - .39 * wind - .25 * cast, 0, .08 * sin(time * 2),
      0, .16 * wind - .43 * attack, .15 * attack]
    if (joint.startsWith('leg')) return foot(joint, p, .19, .16)
  },
  // Scythes cross on a strike. Rear spindles split apart to weave the web.
  lord02b: (joint, p) => {
    const { time, attack, wind, cast, release } = p
    const side = joint.endsWith('l') ? -1 : 1
    if (joint.startsWith('reap')) return [.39 * side, 0, 2.14,
      -.88 * cast + .12 * attack - .35 * wind, -.29 * side * cast,
      side * (.44 * wind - .85 * attack + .3 * cast - .66 * release)]
    if (joint.startsWith('loom')) return [.46 * side, .41, 1.46,
      .28 * release, side * (.11 * sin(time * 3) + .68 * cast - .28 * release), 0]
    if (joint === 'mask') return [0, 0, 2.38, .23 * attack - .42 * cast, 0, .14 * sin(time * 2)]
    if (joint.startsWith('leg')) return foot(joint, p, .21, .13)
  },

  // The first phoenix dives beak first and fans five burning tail feathers to cast.
  lord12a: (joint, { time, attack, wind, cast, release }) => {
    if (joint.startsWith('wing')) {
      const side = joint.endsWith('l') ? -1 : 1
      return [.16 * side, -.16, 1.03, -.33 * release,
        side * (.51 * sin(time * 5.5) * (1 - cast) - .79 * cast + .79 * release),
        side * (.42 * attack - .24 * wind)]
    }
    if (joint.startsWith('tail')) {
      const i = Number(joint.at(-1)) - 2
      return [i * .12, .41, .82, .18 * sin(time * 5 - i * .55) + .39 * cast, 0,
        .09 * sin(time * 3) - i * .31 * cast + .15 * i * release]
    }
    if (joint === 'peck') return [0, -.53, .88, .87 * attack - .42 * wind - .46 * cast, 0, 0]
  },
  // Twin necks lash out in opposite arcs. Casting spins the wheel two extra sunbursts.
  lord12b: (joint, { time, attack, wind, cast, release }) => {
    const side = joint.endsWith('l') ? -1 : 1
    if (joint === 'disk') return wheel(time * .83 + cast * Math.PI * 2 / 3)
    if (joint.startsWith('neck')) return [.21 * side, -.18, 1.13,
      .14 * sin(time * 4 + side) - .32 * wind + .89 * attack - .21 * cast + .55 * release,
      side * (.41 * cast - .08 * attack + .19 * release), -.16 * side * wind]
    if (joint.startsWith('blade')) return [.43 * side, 0, .99,
      .15, side * (.31 * sin(time * 7) - .85 * cast),
      side * (.4 * wind - .62 * attack - .93 * release)]
  },

  // Nine brushes draw in to pounce, then ripple outward for the mirage.
  lord15a: (joint, p) => {
    const { time, attack, wind, cast, release } = p
    if (joint === 'maw') return [0, -.55, 1.04, .47 * attack + .22 * wind - .64 * cast, 0,
      .16 * release, 0, .15 * wind - .33 * attack, .06 * sin(p.walk) * p.stride]
    if (joint.startsWith('paw')) return foot(joint, p, .22, .16)
    if (joint.startsWith('tail')) {
      const i = Number(joint.at(-1)) - 4
      return [i * .067, .56, .91,
        .15 * sin(time * 3 + i * .73) + .31 * cast + .19 * attack,
        .06 * i * release, .18 * sin(time * 2 + i * .43) + i * (.07 * wind - .18 * cast)]
    }
  },
  // The dancer cuts horizontally with the fans, then hides her mask behind them.
  lord15b: (joint, { time, attack, wind, cast, release }) => {
    if (joint.startsWith('fan')) {
      const side = joint.endsWith('l') ? -1 : 1
      return [side * .38, -.07, 1.9,
        -.15 * sin(time * 3) - .49 * cast, -side * (.26 * wind + .89 * cast),
        side * (.37 * wind - .94 * attack - .54 * cast + .63 * release)]
    }
    if (joint === 'mask') return [0, 0, 2.12, .34 * cast - .38 * release, .1 * sin(time * 3), .41 * attack]
    if (joint.startsWith('tail')) {
      const i = Number(joint.at(-1)) - 4
      return [i * .067, .56, .42, .14 * sin(time * 5 + i) + .61 * cast,
        -i * .14 * cast, .13 * sin(time * 3 + i * .41) - .32 * attack]
    }
  },

  // The lancer hurls the pair of barbed arms forward. Its light sweeps the field to summon.
  lord16a: (joint, { time, attack, wind, cast, release, stride, walk }) => {
    if (joint === 'cowl') return [0, .02, 1.41,
      .1 * sin(time * 2) - .28 * attack + .48 * cast - .32 * release,
      .43 * sin(cast * Math.PI * 2), 0]
    if (joint.startsWith('lance')) {
      const side = joint.endsWith('l') ? -1 : 1
      return [.42 * side, -.13, .86, .18 * sin(time * 3 + side) + .33 * attack - .86 * cast,
        -.28 * side * wind, side * (.42 * wind - .49 * attack + .53 * cast),
        0, -.27 * attack, .19 * attack]
    }
    if (joint.startsWith('arm')) {
      const i = Number(joint.at(-1))
      const side = joint.at(-2) === 'l' ? -1 : 1
      const curl = sin(walk + side * 1.57 + i * 2.1)
      return [.35 * side, 0, .71, 0, 0, side * (.25 * stride * curl + .3 * release),
        0, 0, .12 * max(curl, 0) * stride]
    }
  },
  // The halves of the maw snap shut. Three siphons reach over the rim on release.
  lord16b: (joint, { time, attack, wind, cast, release }) => {
    if (joint.startsWith('jaw')) {
      const side = joint.endsWith('l') ? -1 : 1
      const gape = .23 * wind - .21 * attack + .28 * cast
      return [side * .55, -.35, 1.28, -.16 * wind, side * gape, side * gape,
        side * gape * .58, -.25 * attack, .08 * cast]
    }
    if (joint.startsWith('siphon')) {
      const i = Number(joint.at(-1)) - 1
      return [i * .56, .65, 1.07, .17 * sin(time * 3 + i * 2) - .39 * cast + 1.11 * release,
        i * (.13 * sin(time * 4) + .54 * cast - .09 * release), -.35 * i * attack]
    }
  },

  // Opposite shoulders carry a heavy striking log and a raised seed pod.
  lord17a: (joint, p) => {
    const { time, attack, wind, cast, release } = p
    if (joint === 'maul') return [.56, .04, 1.72,
      -1.14 * wind + .32 * attack - .24 * cast, -.56 * wind, -.69 * attack]
    if (joint === 'bomb') return [-.52, 0, 1.77,
      .28 * attack - 1.32 * cast + .36 * release, .67 * cast, .35 * release]
    if (joint === 'crown') return [0, 0, 2.32,
      .076 * sin(time * 3) + .23 * attack, .19 * sin(time * 15) * cast, -.24 * release]
    if (joint.startsWith('leg')) return foot(joint, p, .19, .14)
  },
  // Antlers rake down as the four budding parasites unfurl from the spine.
  lord17b: (joint, p) => {
    const { time, attack, wind, cast, release } = p
    if (joint === 'rack') return [0, -.62, 1.86,
      .08 * sin(p.walk) * p.stride - .39 * wind + .92 * attack - .43 * cast + .67 * release,
      .11 * sin(time * 2), .31 * wind - .34 * attack]
    if (joint.startsWith('hoof')) return foot(joint, p, .28, .21)
    if (joint.startsWith('seed')) {
      const side = joint.at(-2) === 'l' ? -1 : 1
      const row = joint.endsWith('0') ? -1 : 1
      return [.33 * side, .47 + row * .32, 1.28, -row * (.31 * cast + .38 * release),
        side * (.11 * sin(time * 4 + row) + .64 * cast - .34 * release), 0, 0, 0, .14 * cast]
    }
  },
}
