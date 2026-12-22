// Little likenesses for cards and lists: each person once, in the light of a clear morning.
import * as THREE from 'three'
import { lookOf, type Folk } from '../glen'
import { hatFor, personLimbs } from './folk'
import type { Kit } from './kit'
import type { Look } from './look'
import { PLACE, Puppets } from './puppets'

const SIZE = 192, OUT = 96
/** Backgrounds in screen colours. */
const PAPER = [[.98, .86, .62], [.72, .86, .8], [.96, .76, .68], [.76, .82, .94], [.86, .87, .62], [.9, .78, .9]] as const
/** Draws in a corner of the shared canvas, so call it right before the picture itself is drawn. */
export class Faces {
  private readonly scene = new THREE.Scene(); private readonly camera = new THREE.PerspectiveCamera(17, 1, .5, 20); private readonly puppets: Puppets; private readonly cache = new Map<string, string>(); private readonly m = new THREE.Matrix4(); private readonly e = new THREE.Euler(); private readonly q = new THREE.Quaternion()
  constructor(private readonly renderer: THREE.WebGLRenderer, look: Look, private readonly kit: Kit) {
    // The valley's own light would leave everybody blue at night.
    const calm: Look = { ...look, uTime: { value: 0 }, uNight: { value: 0 }, uSnow: { value: 0 }, uWet: { value: 0 }, uExposure: { value: .72 }, uSun: { value: new THREE.Vector3(.5, .62, .7).normalize() }, uSunCol: { value: new THREE.Color(2.1, 1.75, 1.35) }, uSky: { value: new THREE.Color(.52, .58, .7) }, uBounce: { value: new THREE.Color(.4, .34, .28) }, uCloud: { value: new THREE.Vector4(0, 0, 0, 0) }, uHaze: { value: new THREE.Vector4(1, 1, 1, 0) }, uBox: { value: new THREE.Vector4(500, 500, .001, .001) } }
    this.puppets = new Puppets(calm, { value: Array.from({ length: 7 }, () => new THREE.Vector4()) }, true, 1); this.puppets.cast = false; this.scene.add(this.puppets.group); this.camera.position.set(.62, 1.02, 3.35); this.camera.lookAt(0, .79, 0); this.camera.updateMatrixWorld()
  }
  private key(f: Folk, cold: boolean) { return `${f.id}|${f.age}|${f.job}|${cold}|${f.look}` }
  known(f: Folk, cold: boolean) { return this.cache.get(this.key(f, cold)) }
  make(f: Folk, cold: boolean): string {
    const r = this.renderer, look = lookOf(f), p = this.puppets.add(personLimbs(this.kit, look, hatFor(look, f.job, cold), cold), 6), ratio = r.getPixelRatio(), clear = new THREE.Color(), was = r.getClearColor(clear).clone(), paper = PAPER[(f.look + f.name) % PAPER.length], shadows = r.shadowMap.enabled
    this.m.identity(); for (let i = 0; i < 6; i++) p.set(i, this.m); const lean = ((f.look * 7) % 11 - 5) * .9
    p.set(1, new THREE.Matrix4().makeTranslation(0, .6, 0).multiply(new THREE.Matrix4().makeRotationFromQuaternion(this.q.setFromEuler(this.e.set(.03, .16, lean * Math.PI / 180)))).multiply(new THREE.Matrix4().makeTranslation(0, -.6, 0))); p.own(PLACE.out); this.puppets.flush()
    const s = Math.min(SIZE, Math.floor(r.domElement.height / 1)), at = s / ratio
    r.setRenderTarget(null); r.shadowMap.enabled = false; r.setViewport(0, 0, at, at); r.setScissor(0, 0, at, at); r.setScissorTest(true); r.setClearColor(new THREE.Color().setRGB(paper[0], paper[1], paper[2], THREE.LinearSRGBColorSpace), 1); r.clear(); r.render(this.scene, this.camera)
    const out = document.createElement('canvas'); out.width = out.height = OUT; const ink = out.getContext('2d')!; ink.imageSmoothingQuality = 'high'; ink.drawImage(r.domElement, 0, r.domElement.height - s, s, s, 0, 0, OUT, OUT)
    r.setScissorTest(false); r.setClearColor(was, 1); r.shadowMap.enabled = shadows; p.remove(); const url = out.toDataURL('image/png'); this.cache.set(this.key(f, cold), url); return url
  }
  dispose() { this.puppets.dispose() }
}
