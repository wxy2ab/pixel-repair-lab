import * as THREE from 'three'
import { enhancedRailPorts } from '../../shared/enhancedWarehouse'
import { enhancedPortalTints, enhancedSuitTints } from '../enhancedWarehouseArt'
import type { ModelParts } from './models'

const iron = '#253b4c', steel = '#94adbb', lamp = '#fff0bd'
const flat: [number, number, number] = [-Math.PI / 2, 0, 0]
const railEnds: Record<string, [number, number]> = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] }
export const enhancedFacing: Record<string, number> = { '^': 0, '>': -Math.PI / 2, v: Math.PI, '<': Math.PI / 2 }

function ring(p: ModelParts, radius: number, thickness: number, y: number, color: string, luminous = false) {
  p.add(new THREE.TorusGeometry(radius, thickness, 6, 32), color, [0, y, 0], flat, luminous ? 'light' : 'shell')
}

function suitShape(suit: string) {
  const s = new THREE.Shape()
  if (suit === 'H') {
    s.moveTo(0, -.96)
    s.bezierCurveTo(-.32, -.54, -1.02, -.12, -.97, .39)
    s.bezierCurveTo(-.94, .96, -.30, 1.10, 0, .56)
    s.bezierCurveTo(.30, 1.10, .94, .96, .97, .39)
    s.bezierCurveTo(1.02, -.12, .32, -.54, 0, -.96)
  } else if (suit === 'C') {
    s.moveTo(-.36, -.95); s.lineTo(.36, -.95); s.lineTo(.13, -.36)
    s.bezierCurveTo(.92, -.91, 1.45, .39, .44, .37)
    s.bezierCurveTo(.88, 1.33, -.88, 1.33, -.44, .37)
    s.bezierCurveTo(-1.45, .39, -.92, -.91, -.13, -.36); s.lineTo(-.36, -.95)
  } else if (suit === 'D') {
    s.moveTo(0, 1); s.lineTo(.80, 0); s.lineTo(0, -1); s.lineTo(-.80, 0)
  } else if (suit === 'S') {
    s.moveTo(0, 1)
    s.bezierCurveTo(.30, .54, 1.03, .14, .92, -.30)
    s.bezierCurveTo(.86, -.75, .36, -.78, .12, -.40)
    s.lineTo(.37, -.96); s.lineTo(-.37, -.96); s.lineTo(-.12, -.40)
    s.bezierCurveTo(-.36, -.78, -.86, -.75, -.92, -.30)
    s.bezierCurveTo(-1.03, .14, -.30, .54, 0, 1)
  } else {
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .42 : 1
      if (i === 0) s.moveTo(0, r)
      else s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
  }
  s.closePath()
  return s
}

// The top and front stamps use the same dies as the matching bay and gate.
export function suitStamp(p: ModelParts, suit: string, size: number, position: [number, number, number], front = false) {
  const stamp = new THREE.ExtrudeGeometry(suitShape(suit), { depth: .015, bevelEnabled: false, curveSegments: 6 })
  stamp.scale(size, size, 1)
  p.add(stamp, enhancedSuitTints[suit], position, front ? [0, 0, 0] : flat, 'light')
}

function arrow(p: ModelParts, size: number, y: number, color: string) {
  const s = new THREE.Shape()
  s.moveTo(0, 1); s.lineTo(.86, .09); s.lineTo(.32, .09); s.lineTo(.32, -.9)
  s.lineTo(-.32, -.9); s.lineTo(-.32, .09); s.lineTo(-.86, .09); s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, { depth: .014, bevelEnabled: false })
  p.add(geo.scale(size, size, 1), color, [0, y, 0], flat, 'light')
}

function ice(p: ModelParts) {
  p.box([.945, .044, .945], [0, .021, 0], '#65bccf', .017)
  for (const [x, z, length] of [[-.29, -.11, .28], [-.25, .03, .15], [.28, .12, .32], [.22, .25, .16]]) {
    p.box([.025, .006, length], [x, .047, z], '#d9ffff', 0, [0, .62, 0], 'light')
  }
}

function rails(p: ModelParts, ports: string) {
  p.cylinder(.22, .25, .036, [0, .026, 0], iron)
  for (const direction of ports) {
    const [dx, dz] = railEnds[direction]
    p.box(dx ? [.48, .022, .39] : [.39, .022, .48], [dx * .24, .024, dz * .24], iron)
    for (const pos of [.17, .37]) {
      p.box(dx ? [.062, .032, .47] : [.47, .032, .062], [dx * pos, .037, dz * pos], '#a27354')
    }
    for (const side of [-.13, .13]) {
      p.box(dx ? [.39, .040, .054] : [.054, .040, .39], [dx * .29 + dz * side, .071, dz * .29 + dx * side], '#d1dfde', .009)
    }
  }
  p.cylinder(.085, .085, .025, [0, .062, 0], '#f1be69')
}

function bay(p: ModelParts, suit: string, frozen: boolean) {
  const color = enhancedSuitTints[suit]
  if (frozen) ice(p)
  else p.box([.88, .04, .88], [0, .021, 0], '#294652', .018)
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    p.box([.25, .021, .055], [x * .30, .057, z * .40], color, 0, undefined, 'light')
    p.box([.055, .021, .25], [x * .40, .057, z * .30], color, 0, undefined, 'light')
  }
  p.cylinder(.255, .275, .013, [0, .061, 0], iron)
  suitStamp(p, suit, .207, [0, .070, 0])
}

function hatch(p: ModelParts, filled: boolean | string) {
  const s = new THREE.Shape()
  s.moveTo(-.48, -.48); s.lineTo(.48, -.48); s.lineTo(.48, .48); s.lineTo(-.48, .48); s.closePath()
  const cut = new THREE.Path()
  cut.absarc(0, 0, .38, 0, Math.PI * 2, true)
  s.holes.push(cut)
  p.add(new THREE.ShapeGeometry(s), iron, [0, .010, 0], flat)
  ring(p, .385, .033, .011, '#a57d56')
  if (filled) {
    const suit = typeof filled === 'string' ? filled[1] : ''
    const tint = enhancedSuitTints[suit] ?? '#788896'
    p.cylinder(.36, .35, .036, [0, .002, 0], tint)
    for (const x of [-.13, .13]) p.box([.031, .022, .60], [x, .028, 0], '#ced0ba', .009)
  } else {
    p.cylinder(.38, .38, .020, [0, -.047, 0], '#101722', 'light')
    ring(p, .31, .012, -.032, '#374954')
  }
}

function gate(p: ModelParts, suit: string, open: boolean) {
  const color = enhancedSuitTints[suit]
  for (const x of [-.35, .35]) {
    p.box([.17, .07, .64], [x, .052, 0], iron, .025)
    p.box([.12, open ? .11 : .50, .15], [x, open ? .10 : .31, -.21], color, .025)
    p.box([.14, .032, .16], [x, open ? .155 : .57, -.21], color, .012, undefined, 'light')
  }
  if (open) {
    for (const z of [-.24, -.14]) p.box([.58, .025, .038], [0, .035, z], '#748493')
    suitStamp(p, suit, .105, [.32, .102, .16])
  } else {
    for (const y of [.24, .43]) p.box([.73, .075, .095], [0, y, -.21], color, .016)
    for (const x of [-.22, 0, .22]) p.box([.055, .46, .065], [x, .26, -.21], steel, .015)
    p.box([.29, .27, .065], [0, .34, -.135], iron, .020)
    suitStamp(p, suit, .115, [0, .34, -.095], true)
  }
}

export function enhancedMechanism(p: ModelParts, code: string, state: boolean | string) {
  const kind = code[0], variant = code[1]
  if (enhancedRailPorts[code]) rails(p, enhancedRailPorts[code])
  else if (code === '~~') ice(p)
  else if (kind === '.' || kind === 'i') bay(p, variant, kind === 'i')
  else if (code === 'OO') hatch(p, state)
  else if (code === '00') {
    p.box([.925, .027, .925], [0, .018, 0], state ? '#795c52' : '#6f7780', .013)
    for (const a of [-Math.PI / 4, Math.PI / 4]) p.box([.055, .013, .55], [0, .039, 0], '#f3dcab', .003, [0, a, 0])
    if (state) {
      const cracks = [[-.43, -.27], [-.13, -.18], [-.20, .01], [.10, .13], [.04, .24], [.42, .33]]
      cracks.slice(1).forEach(([x, z], i) => p.capsule([cracks[i][0], .051, cracks[i][1]], [x, .051, z], .019, '#271e25'))
    }
  } else if (kind === 'b') {
    p.box([.78, .065, .78], [0, .039, 0], iron, .031)
    const top = state ? .09 : .155
    p.box([.63, top - .045, .63], [0, (top + .045) / 2, 0], enhancedSuitTints[variant], .028)
    p.cylinder(.224, .239, .021, [0, top + .01, 0], iron)
    suitStamp(p, variant, .166, [0, top + .023, 0])
    for (const x of [-.34, .34]) p.box([.047, .012, .30], [x, .080, 0], state ? '#e3ffbc' : '#6e8291', .005)
  } else if (kind === 'd' || kind === 'e') gate(p, variant, kind === 'e')
  else if (kind === 't') {
    const tint = enhancedPortalTints[variant]
    p.cylinder(.41, .44, .060, [0, .043, 0], iron)
    ring(p, .353, .033, .091, tint, true)
    ring(p, .219, .016, .084, tint, true)
    // One to five perimeter lights also distinguish portals without color.
    const count = 'RGBPT'.indexOf(variant) + 1
    for (let i = 0; i < count; i++) {
      const a = i * Math.PI * 2 / count
      p.cylinder(.036, .044, .040, [Math.sin(a) * .41, .085, Math.cos(a) * .41], lamp)
    }
  } else if (kind === 'c') {
    p.box([.70, .17, .70], [0, .10, 0], iron, .064)
    p.box([.53, .12, .145], [0, .25, .16], '#d65859', .04)
    for (const x of [-.199, .199]) {
      p.box([.14, .12, .37], [x, .25, .018], '#e36361', .030)
      p.box([.145, .125, .15], [x, .25, -.21], '#e6ecdd', .014)
    }
    arrow(p, .102, .189, lamp)
  } else if (kind === 'w') {
    p.box([.79, .041, .82], [0, .031, 0], '#30546b', .020)
    arrow(p, .28, .056, '#a6efd9')
  } else if (kind === 'q') {
    p.box([.65, .23, .62], [0, .13, 0], iron, .05)
    p.cylinder(.085, .12, .14, [0, .28, 0], steel)
    ring(p, .236, .034, .37, '#e9a851')
    const yaw = variant === '0' ? 0 : Math.PI / 2
    p.box([.48, .039, .055], [0, .37, 0], '#ebb965', .015, [0, yaw, 0])
    p.cylinder(.067, .052, .094, [Math.cos(yaw) * .22, .422, -Math.sin(yaw) * .22], '#ffe5a0')
  } else if (kind === 'x') {
    const ready = variant === '0'
    p.box([.60, .22, .50], [0, .13, 0], ready ? '#e8a650' : '#7e8587', .040)
    p.cylinder(.055, .065, ready ? .18 : .06, [0, ready ? .33 : .27, 0], steel)
    p.box([.40, .083, .10], [0, ready ? .435 : .31, 0], ready ? '#ed6b5e' : '#485863', .026)
  } else if (kind === 'p') {
    p.cylinder(.245, .30, .11, [0, .062, 0], iron)
    p.capsule([0, .10, .10], [0, .31, -.14], .047, steel)
    p.box([.28, .10, .103], [0, .32, -.15], '#f5af55', .029)
    arrow(p, .103, .124, lamp)
  } else if (code === 'ob') {
    p.add(new THREE.SphereGeometry(.26, 16, 12), '#394657', [0, .278, 0])
    ring(p, .248, .023, .304, '#d29050')
    p.cylinder(.091, .104, .085, [0, .529, 0], '#ba955c')
    p.capsule([0, .55, 0], [.098, .63, -.027], .021, '#ded3ac')
    p.add(new THREE.IcosahedronGeometry(.047), '#ffaf49', [.111, .64, -.028], undefined, 'light')
  }
  return p
}

export function enhancedLock(p: ModelParts) {
  p.box([.21, .16, .061], [.23, .30, .365], '#ffcd78', .016)
  p.add(new THREE.TorusGeometry(.059, .018, 6, 16), '#ffdf9d', [.23, .39, .365])
  p.box([.025, .058, .018], [.23, .31, .404], iron)
  p.box([.21, .018, .14], [.23, .635, .23], '#ffcd78', .008)
  p.add(new THREE.TorusGeometry(.054, .015, 6, 16), '#ffe9a8', [.23, .639, .159], flat)
  return p
}

export function enhancedWorkerRing(p: ModelParts) {
  ring(p, .409, .026, .093, '#ffce70', true)
  return p
}
