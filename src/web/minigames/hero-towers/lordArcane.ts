import type { JointMotion, LordMoves, LordPose } from './lordPose'

const side = (joint: string) => joint.startsWith('left') ? -1 : 1
function step(joint: string, p: LordPose, x: number, y: number, z: number): JointMotion {
  const swing = Math.sin(p.walk) * p.stride * side(joint) * (joint.endsWith('1') ? -1 : 1)
  return [side(joint)*x, y, z, -.37*swing, 0, 0, 0, 0, .12*Math.max(0,swing)]
}

export const arcaneMoves: LordMoves = {
  // The crook braces while the flail whips overhead. The two sceptres meet to seal the ward.
  lord04a(j, { time, walk, stride, wind, attack, cast, release }) {
    const sweep = Math.sin(walk)*stride*.13
    if (j === 'head') return [0,0,1.86, .05*Math.sin(time*2)-.22*cast+.27*release, 0, .17*wind]
    if (j === 'left') return [-.68,0,1.56, sweep-.16*attack-.43*cast+.73*release, .46*cast, -.25*attack]
    if (j === 'right') return [.68,0,1.56, -sweep-.87*wind+1.41*attack-.56*cast+.53*release, .51*wind-.48*cast, -.69*attack]
  },
  // Three independent strikes. Open jaws while drawing sand in, rear up, then spit.
  lord04b(j, { time, wind, attack, cast, release }) {
    const lunge = attack + .77*release, rear = .52*wind + cast
    const sway = .18*Math.sin(time*2.5)
    const pitch = -.38*rear + .34*lunge
    if (j === 'hood') return [0,0,1, -.31*cast, sway*.28, .4*release, 0,.19*wind,.28*cast]
    if (j === 'head' || j === 'jaw') return [0,-.38,2.26,
      pitch + (j === 'jaw' ? .46*rear-.39*lunge : 0), sway, -.25*cast, sway,.28*rear-.87*lunge,.35*rear-.29*lunge]
    if (j === 'left' || j === 'right') return [side(j)*.53,0,.87, -.61*cast+.54*attack, side(j)*.51*wind,
      side(j)*(.47*cast-.83*release)+sway,0,-.33*attack,.21*cast]
  },
  // Furnace lizard: a counterbalanced tail sweep, followed by the roar from the vents.
  lord11a(j, p) {
    const { time, wind, attack, cast, release } = p
    if (j === 'tail') return [0,.74,1.12, -.37*wind+.42*attack+.65*cast, .23*release, .31*Math.sin(time*2)+1.24*wind-2.35*attack]
    if (j === 'head') return [0,-.63,1.22, .24*wind-.38*attack-.83*cast+.53*release, 0, -.45*wind+.32*attack,0,0,.07*Math.sin(time*2)]
    if (/^(left|right)[01]$/.test(j)) return step(j,p,.73,j.endsWith('0')?-.59:.84,1)
  },
  // Pistons rotate about the two drill axles, lift to vent, then drive into the earth.
  lord11b(j, { time, wind, attack, cast, release }) {
    if (j === 'core') return [0,0,2.22, -.24*wind+.26*attack, 0, .3*Math.sin(time*2), 0,0,.113*Math.sin(time*3)+.56*cast-.44*release]
    if (j.endsWith('case')) return [side(j)*1.5,0,1.5,-.99*cast+.79*release,0,0,0,.19*wind-.36*attack,.32*cast+.15*release]
    if (j === 'left' || j === 'right') {
      const s = side(j)
      return [s*1.5,0,1.5,-.99*cast+.79*release, s*(time*2.2+attack*5+release*7), 0, 0,.36*wind-attack*(s>0?.72:.51), .32*cast+.15*release]
    }
  },
  lord14a(j, { time, wind, attack, cast, release }) {
    const nod = .08*Math.sin(time*2)
    if (j === 'head') return [0,0,1.79, nod+.24*cast+.18*attack, -.12*wind, .42*cast-.37*attack]
    if (j === 'left') return [-.48,0,1.42, nod-.62*wind+1.22*attack-.49*cast+.97*release, -.46*wind+.54*cast, .44*attack]
    if (j === 'right' || j === 'book') return [.48,0,1.42, -.66*cast+.3*release+.29*wind, .13*attack, -.27*cast,
      0,0, j === 'book' ? .378*cast+.11*Math.sin(time*3) : 0]
  },
  lord14b(j, { time, wind, attack, cast, release }) {
    if (j === 'inner' || j === 'outer') {
      const s = j === 'inner' ? 1 : -1
      return [0,0,1.85, .94*s+.4*Math.sin(time*2)+cast, .71*s*attack, s*(time*1.3+cast*6+release*2)]
    }
    if (j.startsWith('blade')) {
      const i = Number(j.at(-1)), s = i<2 ? -1 : 1, inner = i===1||i===2
      return [s*(inner?.82:1.56),inner?.7:-.36,inner?3.16:2.115,
        -.26*wind-1.39*attack-2.84*cast-1.43*release, s*(.19+.69*cast), -s*.35*attack,
        s*.36*cast, .52*wind-(inner?1.56:.86)*attack-1.53*release, .129*Math.sin(time*3+i)+.36*wind]
    }
  },
  // Alternating crescent sweeps become a mirrored embrace during the soul drain.
  lord19a(j, { time, wind, attack, cast, release }) {
    if (j === 'head') return [0,0,2.15, -.38*cast+.21*release,.12*Math.sin(time),.32*wind-.41*attack]
    if (j === 'left' || j === 'right') {
      const s = side(j)
      return [.41*s,0,2.05,.12*s*Math.sin(time*2)-.68*cast+.41*release, s*(-.52*wind-.96*cast)+.41*attack,
        s*(.43*wind-(s>0?1.35:.78)*attack-.62*release)]
    }
  },
  lord19b(j, { time, wind, attack, cast, release }) {
    const s = side(j)
    if (j.endsWith('claw')) return [s*.56,-.87,1.23,.48*attack, -.42*s*cast,s*(.52*wind-1.05*attack+.72*cast-.81*release),0,-.56*attack,.31*cast]
    if (j === 'left' || j === 'right') return [s*.32,0,1.48, -.08*wind+.34*attack, s*(.18*Math.sin(time*3.1)-.83*cast+.33*release),-.19*s*cast,0,0,.31*release+.17*wind+.186]
  },
  lord20a(j,p) {
    const { time, wind, attack, cast, release } = p
    if (j === 'head') return [0,0,2.2,-.26*cast+.29*release, .047*Math.sin(time*2), .48*wind-.42*attack]
    if (j === 'right') return [.85,0,2.17,-1.04*wind+1.21*attack-.44*cast+1.56*release,.69*wind-.39*attack-.32*cast,-.91*attack]
    if (j === 'left') return [-.85,0,2.17,.36*wind-.89*attack-1.85*cast-.64*release,.31*cast,.43*attack,0,-.5*release]
    if (j.endsWith('leg')) return step(j,p,.5,0,1.02)
  },
  // Stagger the three bites and lift all four floating brands before the detonation.
  lord20b(j, p) {
    const { time, wind, attack, cast, release } = p
    const i = Number(j.at(-1))
    if (j.startsWith('maw')) {
      const s = i-1, bite = attack ** (1+i*.95)
      return [1.17*s, s?-.42:-.8,s?1.76:2.23,
        .12*Math.sin(time*2+i)-.42*wind+.49*bite-.79*cast+.55*release, .17*s*wind, s*(.33+.42*cast-.48*bite),
        0,.37*wind-.81*bite-.45*release,.119*Math.cos(time*3+i)+.25*cast-.24*bite]
    }
    if (j.startsWith('seal')) {
      const s = i<2 ? -1 : 1, high = i===1 || i===2
      return [s*(high?1.106:1.908),high?1.295:.327,high?2.82:2.13,
        -.44*wind+.37*attack, s*(.23+.69*cast),time+cast*5,s*.46*cast,-.49*attack-1.86*release,.17*Math.sin(time*3+i)+.69*cast-.81*release]
    }
    if (/^(left|right)[01]$/.test(j)) return step(j,p,.859,j.endsWith('0')?-.63:1.102,1.2)
  },
}
