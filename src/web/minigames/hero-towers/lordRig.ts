import { Euler, Matrix4, Vector3 } from 'three'
import { ASCEND_SECONDS, type BossDuel } from './bossDuels'
import type { Enemy } from './engine'
import type { JointMotion, LordMoves, LordPose } from './lordPose'
import { arcaneMoves } from './lordArcane'
import { glacierMoves } from './lordGlacier'
import { warMoves } from './lordWar'
import { wildMoves } from './lordWild'

export const lordMoves: LordMoves = { ...arcaneMoves, ...glacierMoves, ...warMoves, ...wildMoves }

const smooth = (n: number) => {
  const k = Math.max(0, Math.min(1, n))
  return k*k*(3-2*k)
}

export function lordForm(duel?: Pick<BossDuel, 'phase' | 'ascendT'>, reduced = false) {
  const remaining = reduced ? 0 : (duel?.ascendT ?? 0) / ASCEND_SECONDS
  const phase = duel?.phase === 2 && remaining <= .53 ? 2 : 1
  // Leave a small luminous core during the hand-off. Never draw both skeletons.
  const fold = phase === 1 ? smooth((1-remaining)/.47) : smooth(remaining/.53)
  return { phase: phase as 1 | 2, fold: remaining > 0 ? fold : 0 }
}

export function lordAction(e: Enemy, phase: 1 | 2, walk: number, stride: number, reduced = false): LordPose {
  const d = e.duel
  // Melee can resume on the very next tick. A later attackAnim reset supersedes the spell.
  const sinceCast = e.age - (d?.releasedAt ?? -10)
  const elapsed = e.attackAnim + 1e-5 < sinceCast ? Infinity : sinceCast
  const casting = d?.cast ?? e.combat?.cast
  const canSwing = !casting && !d?.ascendT && !d?.rush && elapsed > .58 && e.stunT <= 0
  const blocked = e.blockUnit >= 0 || e.blockBarrier >= 0
  const before = canSwing && blocked ? smooth(1-e.attackT/.43) : 0
  const chop = canSwing && blocked ? smooth(1-e.attackT/.115) : 0
  const follow = canSwing ? smooth(1-e.attackAnim/.41) : 0
  return {
    time: reduced ? e.age*.2 : e.age, phase, walk, stride,
    wind: before * (1-chop),
    attack: Math.max(chop, follow),
    cast: casting ? smooth(1-casting.remaining/casting.duration) : smooth(1-elapsed/.14),
    release: smooth(elapsed/.095) * smooth((.58-elapsed)/.48),
  }
}

const euler = new Euler(), pivot = new Vector3(), foldMatrix = new Matrix4()

/** Models are authored X right, Y back, Z up. Convert both the rotation order and the pivot. */
export function jointMatrix(out: Matrix4, motion?: JointMotion) {
  if (!motion) return out.identity()
  const [x,y,z,rx,ry,rz,dx=0,dy=0,dz=0] = motion
  out.makeRotationFromEuler(euler.set(rx, rz, -ry, 'XZY'))
  pivot.set(-x, -z, y).applyMatrix4(out)
  return out.setPosition(pivot.x+x+dx, pivot.y+z+dz, pivot.z-y-dy)
}

export function lordMatrix(out: Matrix4, model: string, joint: string, pose: LordPose, fold = 0) {
  jointMatrix(out, lordMoves[model](joint, pose))
  if (fold > 0) {
    const sign = pose.phase === 1 ? 1 : -1
    const size = 1 - .79*fold
    const fan = joint === 'root' ? 0 : Math.sin(fold*Math.PI)
    const angle = sign * (fold*1.58 + fan*.08*joint.length)
    foldMatrix.makeRotationY(angle).scale(pivot.setScalar(size)).setPosition(0,1.24*fold+fan*.29,0)
    out.premultiply(foldMatrix)
  }
  return out
}
