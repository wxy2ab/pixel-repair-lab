import type { JointMotion, LordMoves, LordPose } from './lordPose'

const { sin, cos, max } = Math

/** Keep the foot planted through the supporting half of the stride. */
function step(side: number, p: LordPose, hip: number, height: number, sweep: number): JointMotion {
  const cycle = side * p.stride
  const swing = sweep * cos(p.walk) * cycle
  const toeLift = Math.abs(sin(swing)) * (swing > 0 ? .47 : .29) - height * (1 - cos(swing))
  return [side * hip, 0, height, swing, 0, 0, 0, 0, toeLift + .13 * max(0, sin(p.walk) * cycle)]
}

export const warMoves: LordMoves = {
  // The mallet smashes down while the opposite fist braces. Both arms rear up for Bridgefall.
  lord01a(j, p) {
    const { time, wind, attack, cast, release } = p
    const side = j === 'legl' ? -1 : 1
    const clench = cast * .06 * sin(time * 26)
    if (j === 'legl' || j === 'legr') return step(side, p, .5, .75, .36)
    if (j === 'root') return [0, 0, 1.35, .09 * attack - .09 * wind, .05 * sin(p.walk) * p.stride, -.11 * attack]
    if (j === 'head') return [0, -.53, 1.76, .16 * attack - .39 * cast + .25 * release, clench, .08 * sin(time * 2)]
    if (j === 'hammer') return [.91, 0, 1.76, -1.37 * wind + .61 * attack - 1.72 * cast + .52 * release,
      -.16 * attack + clench, .36 * wind - .35 * attack + .28 * cast]
    if (j === 'fist') return [-.91, 0, 1.76, .17 * wind - .46 * attack - 2.01 * cast + .21 * release, -clench, -.37 * cast]
  },
  // The counterweight winds back, then the entire cradle pitches over its axle.
  lord01b(j, p) {
    const { wind, attack, cast, release } = p
    if (j === 'sling') return [0, -.03, 1.88, -.48 * wind + 1.59 * attack - .58 * cast + 2.08 * release, 0, 0]
    if (j === 'jaw') return [0, -.99, 1.3, -.31 * cast + .22 * release, 0, .11 * wind, 0, -.38 * attack, -.15 * attack]
    if (j === 'root') return [0, 0, .92, -.05 * cast + .08 * release, 0, 0, 0, 0, -.07 * attack]
    if (j.startsWith('leg')) {
      const index = Number(j[4])
      const side = j[3] === 'l' ? -1 : 1
      const beat = p.walk + index * 2.094
      return [.89 * side, .88 * (index - 1), .67, .22 * side * cos(beat) * p.stride,
        side * (.23 * cast - .12 * release), 0, 0, 0, .21 * max(0, side * sin(beat)) * p.stride + .19 * cast]
    }
  },
  // Diagonal sword cut, shield punch, then the blade rises like a signal flag.
  lord05a(j, p) {
    const { wind, attack, cast, release, time } = p
    if (j === 'legl' || j === 'legr') return step(j === 'legl' ? -1 : 1, p, .32, .65, .53)
    if (j === 'dao') return [.72, .01, 1.64, -.52 * wind + 1.36 * attack - .57 * cast + .87 * release,
      .36 * wind - .56 * attack - .27 * cast, .41 * wind - .69 * attack, 0, -.12 * attack, .32 * cast]
    if (j === 'shield') return [-.72, .01, 1.64, -.31 * wind + .26 * cast, 0, -.63 * attack - .72 * cast, 0, -.52 * release]
    if (j === 'head') return [0, 0, 2.03, -.31 * cast + .12 * attack, 0, .33 * wind - .19 * attack]
    if (j === 'cloak') return [0, .18, 1.79, .12 * sin(time * 5) + .57 * cast, .12 * attack, -.39 * attack]
    if (j === 'root') return [0, 0, 1.47, .12 * release, 0, .21 * wind - .26 * attack]
  },
  // Beat the drums in opposition during the rally, then slam both together.
  lord05b(j, p) {
    const { wind, attack, cast, release, time } = p
    const s = j.endsWith('l') ? -1 : 1
    const beat = .5 + .5 * sin(time * 18) * s
    if (j.startsWith('stick')) return [s * .59, -.64, 1.97,
      -.41 * wind + (s === 1 ? 1.09 : .63) * attack + cast * (beat * 1.47 - .39) + 1.11 * release, 0, .17 * s * cast]
    if (j.startsWith('drum')) return [1.04 * s, -.75, 1.24, -.1 * cast * beat, 0, 0, 0, 0, -.08 * (cast * beat + release + attack)]
    if (j.startsWith('banner')) return [.43 * s, .31, 1.41, .26 * release, .27 * s * cast,
      s * (.12 * sin(time * 4) + .36 * cast - .38 * release)]
    if (j === 'head') return [0, -.67, 2.16, -.46 * cast + .29 * attack + .18 * release, 0, .13 * sin(time * 3)]
    if (j === 'root') return [0, 0, 1.19, .07 * attack - .09 * cast, 0, 0]
    if (j.startsWith('hoof')) {
      const fore = j.endsWith('0') ? 1 : -1
      const side = j[4] === 'l' ? -1 : 1
      const trot = side * fore * p.stride
      return [.43 * side, -.75 * fore, 1.06, trot * .51 * sin(p.walk), 0, 0, 0, 0, .17 * max(0, trot * cos(p.walk))]
    }
  },
  // Cross the pistols, swing them wide for the volley, then kick both barrels upward.
  lord09a(j, p) {
    const { wind, attack, cast, release, time } = p
    const s = j.endsWith('l') ? -1 : 1
    if (j.startsWith('leg')) return step(s, p, .334, .64, .47)
    if (j.startsWith('gun')) {
      const recoil = (s > 0 ? .58 : .31) * attack + .74 * release
      return [.69 * s, .02, 1.59, .17 * wind - recoil - .48 * cast, -.31 * s * cast,
        s * (-.53 * wind + .18 * attack + .62 * cast - .25 * release), 0, .31 * recoil, .09 * cast * s]
    }
    if (j === 'head') return [0, 0, 1.94, .13 * wind - .23 * release, .15 * sin(time * 2), -.36 * wind + .19 * attack]
    if (j === 'root') return [0, 0, 1.41, -.12 * attack, 0, .21 * wind - .24 * attack]
  },
  // Fore cannon fires the regular shot. Crossfire traverses all three guns independently.
  lord09b(j, p) {
    const { wind, attack, cast, release, time } = p
    const roll = sin(time * 2.8)
    if (j === 'center') return [0, -.656, 1.527, -.27 * wind - .39 * cast - .23 * release, 0, 0, 0, .42 * (attack + release)]
    if (j === 'port' || j === 'starboard') {
      const s = j === 'port' ? -1 : 1
      return [.85 * s, -.088, 1.387, -.48 * cast - .39 * release, 0, s * (.41 * cast - .36 * release + .09 * roll),
        -.31 * s * release, .37 * release, 0]
    }
    if (j === 'sail') return [0, .89, 1.781, .16 * attack + .31 * release, .11 * roll, .33 * sin(time * 2) + .51 * cast]
    if (j === 'root') return [0, 0, .89, -.08 * attack - .16 * release, .064 * roll, 0]
    if (j === 'finl' || j === 'finr') return [0, 0, 0, 0, 0, 0, .11 * roll, .27 * cos(time * 4), .09 * cast]
  },
  // Sweep the labrys across the target. The flail makes a broad, low circle during the nova.
  lord10a(j, p) {
    const { wind, attack, cast, release, time } = p
    const spin = time * 11
    if (j === 'legl' || j === 'legr') return step(j === 'legl' ? -1 : 1, p, .525, .88, .32)
    if (j === 'axe') return [1.017, .117, 1.822, -.86 * wind + .85 * attack - .74 * cast + .42 * release,
      .25 * wind - .24 * attack, .53 * wind - 1.13 * attack + .69 * cast]
    if (j === 'flail') return [-1.017, .117, 1.822, -.27 * wind - .38 * attack + (-.83 + .37 * cos(spin)) * cast,
      -.41 * cast, -.64 * attack + (-.89 + .73 * sin(spin)) * cast - 1.37 * release, 0, 0, .19 * cast]
    if (j === 'root') return [0, 0, 1.4, .09 * attack, 0, .27 * wind - .29 * attack + .21 * cast * sin(spin)]
    if (j === 'head') return [0, -.4, 2.16, -.31 * wind + .37 * attack - .55 * cast + .41 * release,
      .16 * sin(time * 2), -.14 * attack]
  },
  // The bull paws the road, drops its horns to charge, then bucks upward on impact.
  lord10b(j, p) {
    const { wind, attack, cast, release, time } = p
    if (j === 'head') return [0, -.72, 1.28, .29 * wind - .62 * attack + .27 * cast - .23 * release,
      .19 * wind - .26 * attack, cast * .08 * sin(time * 24), 0, -.28 * attack - .36 * release, .134 * cast]
    if (j === 'root') return [0, 0, 1.21, .15 * cast - .14 * attack, .045 * sin(p.walk) * p.stride, 0, 0, .15 * wind - .22 * release]
    if (j === 'tail') return [0, 1, 1.31, .47 * cast - .47 * attack, 0, .61 * sin(time * 5) + .42 * release]
    if (j.startsWith('hoof')) {
      const fore = j.endsWith('0')
      const side = j[4] === 'l' ? -1 : 1
      const gallop = p.walk + .68 * side + (fore ? 0 : Math.PI)
      const paw = fore && side > 0 ? cast * sin(time * 18) : 0
      return [.716 * side, fore ? -.697 : .997, 1.55, .36 * p.stride * sin(gallop) + .29 * paw, 0, 0, 0,
        -.18 * release, .16 * (p.stride * max(0, cos(gallop)) + max(0, paw))]
    }
  },
  // Thrust the trident from the hip. Spin the sunwheel in its own tilted plane.
  lord18a(j, p) {
    const { wind, attack, cast, release, time } = p
    if (j === 'legl' || j === 'legr') return step(j === 'legl' ? -1 : 1, p, .37, .79, .4)
    if (j === 'spear') return [.741, .057, 1.795, -.41 * wind + .59 * attack - .38 * cast + .89 * release, -.27 * attack,
      -.21 * attack + .4 * cast, 0, .29 * wind - .53 * attack - .43 * release, .11 * attack]
    if (j === 'wheel') {
      const spin = time * 3 + 3.12 * cast + 1.12 * attack
      return [-1.115, -1.049, 1.491, -.39 * cast + .23 * release, spin, .29 * cast, 0,
        -.29 * attack - .46 * release, .29 * cast]
    }
    if (j === 'root') return [0, 0, 1.24, .15 * attack - .15 * cast, .07 * cast, .24 * wind - .21 * attack]
    if (j === 'head') return [0, -.11, 1.95, -.41 * cast + .36 * release, .12 * sin(time * 3), -.16 * attack]
  },
  // Coil by coil, lift the neck and open the jaws. A release wave travels back down the four furnaces.
  lord18b(j, p) {
    const { wind, attack, cast, release, time } = p
    const sway = sin(time * 3.2)
    const lift = .42 * cast + .13 * wind
    const plunge = .37 * attack + .43 * release
    if (j === 'head' || j === 'jaw') {
      const gape = j === 'jaw' ? .23 * wind - .22 * attack + .58 * cast + .4 * release : -.21 * cast
      return [0, -1.089, 2.024, gape + .19 * attack + .12 * release, .11 * sway,
        .21 * sway + .19 * wind - .14 * attack, .16 * sway, .19 * wind - plunge, lift - .56 * plunge]
    }
    if (j === 'tail') return [-1.296, -1.202, .502, .36 * sway, .63 * cast, .53 * sin(time * 5)]
    const n = j === 'root' ? 2 : Number(j.slice(4))
    if (!Number.isInteger(n)) return
    const ripple = sin(time * 3.2 - n * .47)
    const surge = max(0, 1 - n / 3)
    const pulse = max(0, 1 - Math.abs(n - (1 - release) * 11) * .5) * release
    return [0, 0, 0, 0, 0, .046 * ripple, .12 * ripple, -.67 * plunge * surge,
      surge * (.84 * lift - .31 * plunge) + .23 * pulse + .06 * (ripple + 1)]
  },
}
