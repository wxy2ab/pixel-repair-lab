import type { JointMotion, LordMoves, LordPose } from './lordPose'

// Bipeds and diagonal pairs use the same gait, with the hinge and step length set by each skeleton.
function step(p: LordPose, side: number, x: number, y: number, z: number, length: number): JointMotion {
  const beat = side * p.stride
  return [x, y, z, length * beat * Math.sin(p.walk), 0, 0, 0, 0, length * .45 * Math.max(0, beat * Math.cos(p.walk))]
}

export const glacierMoves: LordMoves = {
  lord03a: (joint, p) => {
    const { time, cast, attack, wind, release } = p
    const swing = Math.sin(p.walk) * p.stride
    if (joint === 'club') return [.84, -.16, 1.84, .9 * attack - .75 * wind - .98 * cast + .54 * release, .18 * cast, .38 * wind - .46 * attack]
    if (joint === 'fist') return [-.85, -.12, 1.87, .29 * swing + .35 * wind - .69 * attack - 1.42 * cast, -.51 * cast, .21 * release]
    if (joint === 'head') return [0, -.33, 1.99, .27 * attack - .42 * cast + .24 * release, .05 * swing, .12 * Math.sin(time * 2)]
    if (joint === 'root') return [0, 0, 1, .09 * attack, .043 * swing, .18 * wind - .17 * attack]
    if (joint === 'legl' || joint === 'legr') {
      const side = joint === 'legl' ? -1 : 1
      return step(p, side, side * .5, 0, .78, .37)
    }
  },
  lord03b: (joint, p) => {
    const { walk, attack, wind, cast, release } = p
    if (joint === 'wheel') return [0, 0, 1.136, walk * .52, 0, 0]
    if (joint === 'root') return [0, 0, 1.136, .16 * attack - .14 * cast, 0, .08 * Math.sin(walk)]
    // The center muzzle lunges on a basic attack. The flanks fan outward to target three avalanches.
    if (joint === 'left' || joint === 'right' || joint === 'center') {
      const side = joint === 'center' ? 0 : joint === 'left' ? -1 : 1
      const recoil = side ? release * .5 : release * .67 - attack * .56 + wind * .25
      return [side * 1.035, side ? -.124 : -.444, side ? 2.576 : 2.973,
        (side ? -.24 : .32) * attack - .59 * cast + .4 * release, side * cast * .2,
        side * (.38 * cast - .37 * attack), side * (cast * .25 - recoil * .3), recoil, cast * .35 + .076 * Math.sin(p.time * 4 + side)]
    }
  },
  lord06a: (joint, p) => {
    const { time, walk, cast, attack, wind, release } = p
    const stretch = wind * .34 - attack * .69 + cast * .28 - release * .24
    const tip = -.26 * wind + .17 * attack - .42 * cast
    if (joint === 'head') return [0, -.91, .84, tip, 0, .07 * Math.sin(walk), 0, stretch, .17 * cast]
    if (joint === 'jaw') return [0, -.91, .84, tip + .46 * wind + .32 * cast, 0, .07 * Math.sin(walk), 0, stretch, .17 * cast]
    const lift = .037 * Math.sin(time * 3) + cast * .51 - release * .19
    if (joint === 'shell') return [0, .173, 1, -.1 * attack, 0, cast * 1.25, 0, 0, lift]
    if (joint === 'beacon') return [0, .173, 2.76, 0, 0, time * 2.1 + cast * 7, 0, attack * .19, lift + cast * .37]
    if (joint.startsWith('fore') || joint.startsWith('back')) {
      const side = joint.endsWith('l') ? -1 : 1
      const end = joint.startsWith('fore') ? -1 : 1
      return step(p, side * end, side * .87, .097 + end * .693, .85, .29)
    }
  },
  lord06b: (joint, p) => {
    const { time, walk, cast, attack, wind, release } = p
    if (joint === 'shell') return [0, .41, 1.74, .12 * Math.sin(time * 3), -.69 * cast + .55 * release, 1.16 * cast - .35 * attack, 0, 0, .38 * cast]
    if (joint.startsWith('leg')) {
      const side = joint[3] === 'l' ? -1 : 1
      const i = Number(joint[4])
      const beat = Math.sin(walk + i * 2.1) * side * p.stride
      return [side * .68, .28 + (i - 1) * .5, .94, 0, -.22 * Math.max(0, beat) * side, .21 * beat + side * cast * .23]
    }
    if (joint.startsWith('claw') || joint.startsWith('thumb')) {
      const side = joint.endsWith('l') ? -1 : 1
      const snap = joint.startsWith('thumb') ? .53 * attack - .34 * wind - .48 * cast : 0
      return [side * 1.26, -.94, 1.1, -.97 * cast - .33 * wind + .37 * release, side * .32 * cast,
        side * (snap + .31 * wind - .4 * attack), side * (.41 * cast - .36 * attack), -.48 * attack, cast * .57]
    }
  },
  lord07a: (joint, p) => {
    const { time, walk, cast, attack, wind, release } = p
    const swing = Math.sin(walk) * p.stride
    const nod = .22 * wind - .24 * attack - .21 * cast + .14 * release
    const drive = .16 * wind - .36 * attack
    if (joint === 'head') return [0, -.69, 1.3, nod, 0, .056 * swing, 0, drive, 0]
    if (joint === 'trunk') return [0, -1.38, 1.45, -.28 * attack - 1.69 * cast + .24 * release, .27 * swing, .15 * Math.sin(time * 3), 0, drive, -.62 * nod]
    if (joint.startsWith('tusk')) {
      const side = joint.endsWith('l') ? -1 : 1
      return [side * .57, -1.33, 1.14, nod - .55 * attack - .45 * cast, side * .19 * cast,
        side * (.57 * cast + .18 * wind - .33 * attack), 0, drive, -.58 * nod]
    }
    if (joint.startsWith('fore') || joint.startsWith('back')) {
      const side = joint.endsWith('l') ? -1 : 1
      const end = joint.startsWith('fore') ? -1 : 1
      return step(p, side * end, side * .51, end * .58 + .16, 1.02, .38)
    }
    if (joint === 'root') return [0, .33, 1, .12 * wind - .09 * attack, .052 * swing, 0]
  },
  lord07b: (joint, p) => {
    const { time, attack, wind, cast, release } = p
    if (joint === 'spire') return [0, 0, 2.21, .23 * attack, 0, .13 * Math.sin(time * 3) + 2 * Math.PI * cast, 0, 0, .09 * Math.sin(time * 4) + .5 * cast]
    const side = joint.endsWith('l') ? -1 : 1
    if (joint.startsWith('leg')) return step(p, side, side * .42, 0, .9, .33)
    // The two counter-rotating saws leave their axles and rise to either side of the spire.
    const reach = .34 * wind - .81 * attack - .26 * release
    if (joint.startsWith('arm')) return [side * .94, 0, 1.89, .28 * wind - .44 * attack - 1.17 * cast, -side * .53 * cast, side * .36 * wind, 0, .36 * reach, 0]
    if (joint.startsWith('mill')) return [side * 1.136, -1.232, 1.16,
      .22 * attack + .83 * cast, side * .37 * cast, side * (time * 5.5 + attack * 2.3 + cast * 7),
      side * (.42 * wind + .78 * cast - .23 * attack), reach, 1.65 * cast + .16 * attack - .23 * release]
  },
  lord08a: (joint, p) => {
    const { time, walk, cast, attack, wind, release } = p
    if (joint === 'head') return [0, -.13, 2.21, -.41 * cast + .21 * attack, .12 * Math.sin(time * 2.4), -.23 * attack]
    if (joint === 'blade') return [.74, -.12, 1.73, -.62 * wind + .64 * attack - .75 * cast, .17 * wind, .59 * wind - 1.12 * attack + .36 * cast]
    if (joint === 'staff') return [-1.242, -.827, 1.507, .09 * Math.sin(walk) + .15 * attack + .55 * release, -.36 * cast, .27 * cast,
      -.16 * cast, -.26 * release, .85 * cast]
    if (joint === 'root') return [0, 0, 1, .096 * attack, 0, .19 * wind - .21 * attack, 0, 0, .06 * attack]
    if (joint.startsWith('foot')) {
      const side = joint.endsWith('l') ? -1 : 1
      return step(p, side, side * .402, -.128, .49, .48)
    }
  },
  lord08b: (joint, p) => {
    const { time, cast, attack, wind, release } = p
    const hover = .05 + .071 * Math.sin(time * 2.9)
    if (joint === 'root') return [0, 0, 1.2, 0, 0, -.55 * cast, 0, 0, hover]
    if (joint === 'iris') return [0, 0, 2, .51 * attack - .23 * wind, 0, .31 * Math.sin(time * 2), 0, -.35 * attack, hover + .58 * cast]
    if (joint === 'halo') return [0, 0, 1.611, .18 * Math.sin(time * 3), .21 * attack, time + cast * 4.6, 0, 0, hover + cast * .46]
    const x = joint === 'east' ? 1 : joint === 'west' ? -1 : 0
    const y = joint === 'north' ? 1 : joint === 'south' ? -1 : 0
    if (x || y) {
      const distance = cast * .79 + attack * .38
      return [x * 1.561, y * 1.561, 1.54, .9 * attack - .36 * wind - y * .42 * cast, x * .42 * cast, cast * Math.PI,
        x * distance, y * distance - attack * .16, .12 + .15 * Math.sin(time * 3 + x + 2 * y) + .54 * cast - .08 * release]
    }
  },
  lord13a: (joint, p) => {
    const { time, cast, attack, wind, release } = p
    if (joint === 'head') return [0, -.73, 1.67, .32 * attack - .33 * cast, -.18 * wind, .26 * Math.sin(time * 2.8)]
    if (joint === 'tail') return [0, .19, .67, .83 * cast - .21 * release + .29 * wind, 0, .19 * Math.sin(time * 3.7)]
    if (joint.startsWith('claw')) {
      const side = joint.endsWith('l') ? -1 : 1
      return [side * .69, -.62, 1.53, .25 * attack - .48 * wind - 1.09 * cast + .19 * release, side * .23 * cast,
        side * (.52 * wind - .72 * attack + .45 * cast), -side * .39 * attack, -.48 * attack, .29 * cast]
    }
    if (joint.startsWith('fore') || joint.startsWith('back')) {
      const side = joint.endsWith('l') ? -1 : 1
      const end = joint.startsWith('fore') ? -1 : 1
      return step(p, side * end, side * .71, .376 + end * .34, .86, .44)
    }
  },
  lord13b: (joint, p) => {
    const { time, cast, attack, wind, release } = p
    if (joint === 'heart') return [0, 0, 2.11, .59 * attack, 0, .65 * Math.sin(time * 2.1), 0, 0, .79 * cast - .3 * attack + .078 * Math.sin(time * 6)]
    if (joint === 'root') return [0, 0, .42, .28 * attack, .12 * Math.sin(time * 3), 0, 0, 0, .03 + .08 * attack]
    // Stagger the six biting petals around the stamen. The roots stab down on release.
    const petal = joint.startsWith('petal')
    if (petal || joint.startsWith('root')) {
      const index = Number(joint.at(-1))
      const angle = (index + (petal ? 0 : .5)) * Math.PI / 3
      const x = Math.sin(angle), y = -Math.cos(angle)
      const beat = Math.sin(time * 4 + angle * 2)
      const flare = petal
        ? .11 * beat + .62 * cast + .31 * wind - .87 * attack - .74 * release
        : -.67 * cast + .17 * release - .24 * p.stride * Math.max(0, Math.sin(p.walk + angle * 3))
      const radius = petal ? .485 : .4
      return [radius * x, radius * y, petal ? 1.4 : .49, -y * flare, x * flare, petal ? .14 * attack : .11 * beat]
    }
  },
}
