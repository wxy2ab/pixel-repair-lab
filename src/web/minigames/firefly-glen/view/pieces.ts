// Small tools for putting sculpted pieces into the town.
import * as THREE from 'three'
import type { Plot, XZ } from '../world'
import { facesOf, graded, stepped } from './far'

export const D = Math.PI / 180
const UP = new THREE.Vector3(0, 1, 0)
export type Piece = { g: THREE.BufferGeometry; m: THREE.Matrix4; /** Only what lies above this height is moved, so that a chimney is drawn out. */ over?: number }
/** Puts many shapes into one, so that a hundred small things are a single stroke of the brush. */
export function merged(list: readonly Piece[]): THREE.BufferGeometry {
  const n = list.reduce((s, l) => s + l.g.attributes.position.count, 0), out = new THREE.BufferGeometry(), lists = [0, 1, 2].map(s => new Uint32Array(list.reduce((sum, l) => sum + facesOf(l.g, s)[1], 0))), done = [0, 0, 0], P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), K = new Float32Array(n * 3), v = new THREE.Vector3(), turn = new THREE.Matrix3(); let at = 0
  for (const { g, m, over = -Infinity } of list) {
    const p = g.attributes.position, q = g.attributes.normal, idx = g.index!, flip = m.determinant() < 0; turn.getNormalMatrix(m)
    for (let k = 0; k < p.count; k++) { const up = p.getY(k) > over; v.fromBufferAttribute(p, k); if (up) v.applyMatrix4(m); v.toArray(P, (at + k) * 3); v.fromBufferAttribute(q, k); if (up) v.applyMatrix3(turn).normalize(); v.toArray(N, (at + k) * 3) }
    C.set(g.attributes.color.array as Float32Array, at * 3); K.set(g.attributes.kind.array as Float32Array, at * 3)
    for (const [s, faces] of lists.entries()) { const [from, count] = facesOf(g, s); for (let k = 0; k < count; k++) faces[done[s]++] = idx.getX(from + (flip ? k - k % 3 + (3 - k % 3) % 3 : k)) + at } at += p.count
  }
  for (const [name, data] of [['position', P], ['normal', N], ['color', C], ['kind', K]] as const) out.setAttribute(name, new THREE.BufferAttribute(data, 3))
  return stepped(out, lists, list.reduce<readonly number[]>((c, l) => { const own = l.g.userData.cells as readonly number[] | undefined; return own && own[0] > c[0] ? own : c }, [0, 0]))
}
export const spot = (x: number, y: number, z: number, turn = 0, size: number | readonly [number, number, number] = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, turn * D), typeof size === 'number' ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size))
/** From metres of a plot to metres of the valley. */
export const fromPlot = (p: Pick<Plot, 'x' | 'z' | 'face'>, u: number, v: number): XZ => { const a = p.face * D, c = Math.cos(a), s = Math.sin(a); return { x: p.x + u * c + v * s, z: p.z - u * s + v * c } }
/** Gives one mesh values of its own in a material it shares with others. */
export const lend = (o: THREE.Mesh, name: string, value: () => number) => { const before = o.onBeforeRender; o.onBeforeRender = (...all) => { before.apply(o, all); const m = all[4] as THREE.ShaderMaterial; if (m.uniforms?.[name]) { m.uniforms[name].value = value(); m.uniformsNeedUpdate = true } } }
export const lightWith = (o: THREE.Mesh, flame: () => number) => lend(o, 'uFlame', flame)
export const meshOf = (g: THREE.BufferGeometry, material: THREE.Material, shadow = true) => { const m = new THREE.Mesh(g, material); m.castShadow = shadow; m.receiveShadow = true; return graded(m) }
/** A lamp that wants a little halo at night. */
export type Head = { x: number; y: number; z: number; soft: number; /** Too far up to light the ground. */ high?: boolean }
