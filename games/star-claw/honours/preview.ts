// The outfit, live: the real core and real troops of a race in the chosen colours, with the same ornaments they have in battle.
import * as THREE from 'three'
import { raceById, unitById } from '../../../src/web/minigames/star-claw/content'
import { buildPaint, Kit, life, mood } from '../../../src/web/minigames/star-claw/kit'
import { librariesOf } from '../../../src/web/minigames/star-claw/models'
import { founded } from '../../../src/web/minigames/star-claw/plinth'
import type { RaceId } from '../../../src/web/minigames/star-claw/types'
import { PLAIN, type Look } from '../regalia'
import { Finery, GLOW, kept, sheet, SHOW } from './ornaments'

const CORE = 4.6, LEVEL = 4
/** Seconds the camera needs to step back for a show. */
const STEP_BACK = .5
interface Shot { mesh: THREE.Mesh; from: THREE.Vector3; at: number }

export class Preview {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene(); private readonly camera = new THREE.PerspectiveCamera(30, 1, 1, 240)
  private readonly light = mood(); private readonly sun = new THREE.DirectionalLight('#fff0dc', 2.6)
  private readonly state = life(new THREE.Color(PLAIN.paint), new THREE.Color(PLAIN.lamp)); private readonly paint = buildPaint(this.state, this.light)
  private readonly army = new THREE.Group(); private kit: Kit | null = null
  private readonly ground: THREE.Mesh<THREE.CircleGeometry, THREE.MeshLambertMaterial>
  private readonly heart = new THREE.MeshBasicMaterial({ color: '#ffffff', ...GLOW }); private readonly rim = this.heart.clone()
  private readonly rod = new THREE.CylinderGeometry(1, 1, 1, 6).rotateZ(Math.PI / 2); private readonly shots: Shot[] = []
  private muzzles: THREE.Vector3[] = []
  private finery: Finery | null = null; private look: Look = {}; private race: RaceId | null = null; private top = 6
  private raf = 0; private last = 0; private now = 0; private yaw = .22; private far = 0; private wide = 1; private gone = false
  constructor(private readonly canvas: HTMLCanvasElement, private readonly calm: boolean) {
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setClearColor(0, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
    const { sun } = this; sun.position.set(-22, 34, 24); sun.castShadow = true; sun.shadow.mapSize.setScalar(2048); sun.shadow.normalBias = .06; Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 5, far: 90 })
    // Rock that fades into the page.
    const g = sheet(512, 512), fade = g.createRadialGradient(256, 256, 40, 256, 256, 254)
    fade.addColorStop(0, 'rgba(66,76,112,1)'); fade.addColorStop(.6, 'rgba(40,48,80,.92)'); fade.addColorStop(1, 'rgba(14,20,42,0)'); g.fillStyle = fade; g.fillRect(0, 0, 512, 512)
    g.globalCompositeOperation = 'source-atop'; for (let k = 0; k < 900; k++) { const a = k * 2.39996, d = Math.sqrt(k / 900) * 250, r = 1 + (k * 37 % 11) * .7; g.fillStyle = k % 2 ? '#0b12281f' : '#a9b8e012'; g.beginPath(); g.ellipse(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, r * 1.5, r, k, 0, 7); g.fill() }
    const map = kept(g); map.colorSpace = THREE.SRGBColorSpace
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(24, 64).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false })); this.ground.receiveShadow = true; this.ground.renderOrder = -1
    this.scene.add(sun, sun.target, new THREE.HemisphereLight('#cfdcff', '#3a3a5c', 1.5), this.ground, this.army)
    this.raf = requestAnimationFrame(this.frame)
  }
  /** Shows a race in an outfit. The first time a race is asked for its models have to be fetched. */
  async show(race: RaceId, look: Look) {
    this.look = look
    if (race !== this.race) { this.race = race; const libraries = await librariesOf([race]); if (this.gone || this.race !== race) return; this.muster(race, new Kit(libraries)) } else if (!this.kit) return
    const { paint, lamp, beam } = this.look, tone = new THREE.Color(raceById.get(race)!.tone)
    this.state.team.value.set(paint ?? PLAIN.paint); this.state.glow.value.set(lamp ?? PLAIN.lamp)
    this.rim.color.copy(beam ? tone.lerp(new THREE.Color(beam), .8) : tone).multiplyScalar(.9)
    this.finery?.dispose(); this.finery = new Finery(this.look, { x: 0, y: 0, r: CORE, top: this.top }, paint ?? PLAIN.paint, lamp ?? PLAIN.lamp, this.calm); this.scene.add(this.finery.group); this.finery.update(this.now % 60, 0)
  }
  private muster(race: RaceId, kit: Kit) {
    this.army.clear(); this.kit?.dispose(); this.kit = kit; this.muzzles = []; for (const { mesh } of this.shots) this.scene.remove(mesh); this.shots.length = 0
    const put = (geometry: THREE.BufferGeometry, x: number, z: number, size = 1, turn = Math.PI / 2, y = 0) => { const mesh = new THREE.Mesh(geometry, this.paint); mesh.position.set(x, y, z); mesh.scale.setScalar(size); mesh.rotation.y = turn; mesh.castShadow = mesh.receiveShadow = true; this.army.add(mesh); return mesh }
    const core = kit.build(founded('core-' + race, LEVEL, race, CORE)); put(core, 0, 0, 1, 0); this.top = core.boundingBox!.max.y
    const { units } = raceById.get(race)!, [foot, better] = units, heavy = units.filter(u => u.armor === 'heavy' && !u.giant).at(-1)!, giant = units.find(u => u.giant && u.armor !== 'air')!, flier = units.find(u => u.armor === 'air')!
    // Soldiers are drawn a little larger than life, as they are in battle.
    const line = (id: string, n: number, x: number, z: number, gap: number, size: number) => { const model = kit.build([{ m: id, level: 4 }]), { max } = model.boundingBox!; for (let k = 0; k < n; k++) { const at = new THREE.Vector3(x - (k % 2) * gap * .7, 0, z + (k - (n - 1) / 2) * gap); put(model, at.x, at.z, size); if (unitById.get(id)!.guns.length) this.muzzles.push(new THREE.Vector3(at.x + max.z * size, max.y * size * .62, at.z)) } }
    line(foot.id, 6, 4.6, 10.4, 1.7, 1.6); line(better.id, 4, -.6, 10.8, 2.4, 1.6); line(heavy.id, 2, -7.2, 10.4, 4.4, 1.3)
    put(kit.build([{ m: giant.id, level: 4 }]), 11.5, 4.5, 1.1); put(kit.build([{ m: flier.id, level: 4 }]), 10.6, -1.5, 1.3, Math.PI / 2, 6.6); put(kit.build([{ m: flier.id, level: 4 }]), 13, -4.5, 1.3, Math.PI / 2, 7.6)
  }
  private fire(dt: number) {
    if (!this.muzzles.length || this.calm && this.shots.length) return
    if (this.calm || Math.random() < dt * 9) {
      const from = this.muzzles[Math.floor(Math.random() * this.muzzles.length)], mesh = new THREE.Mesh(this.rod, this.rim), core = new THREE.Mesh(this.rod, this.heart)
      core.scale.set(.94, .28, .28); mesh.add(core); mesh.scale.set(2.4, .13, .13); mesh.renderOrder = 6; mesh.position.copy(from); this.scene.add(mesh); this.shots.push({ mesh, from, at: this.now })
    }
    for (let i = this.shots.length - 1; i >= 0; i--) { const { mesh, from, at } = this.shots[i], far = this.calm ? 6 : (this.now - at) * 26; mesh.position.x = from.x + 1.3 + far; if (far > 17) { this.scene.remove(mesh); this.shots.splice(i, 1) } }
  }
  private readonly frame = (at: number) => {
    this.raf = requestAnimationFrame(this.frame)
    const dt = Math.min(.05, (at - (this.last || at)) / 1000), { clientWidth: w, clientHeight: h } = this.canvas, { camera, light, state } = this
    this.last = at
    if (!w || !h || document.hidden) return
    if (w * h !== this.wide) { this.wide = w * h; this.renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix() }
    this.now += dt; state.time.value = this.calm ? 0 : this.now
    const show = !!this.finery?.playing, still = this.calm ? 1 : dt / STEP_BACK
    this.far += Math.max(-still * .6, Math.min(still, Number(show) - this.far))
    // The whole stage has to fit into narrow windows too.
    const back = (camera.aspect < 1.25 ? 56 + (1.25 - camera.aspect) * 52 : 56) + this.far * 26, tip = .4
    camera.position.set(Math.sin(this.yaw) * Math.cos(tip) * back, Math.sin(tip) * back, Math.cos(this.yaw) * Math.cos(tip) * back); camera.lookAt(0, 4 + this.far * 3, 2.5); camera.updateMatrixWorld()
    light.up.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse); light.sun.value.copy(this.sun.position).normalize().transformDirection(camera.matrixWorldInverse)
    if (this.kit) this.fire(dt)
    this.finery?.update(dt, 0); this.renderer.render(this.scene, camera)
  }
  turn(by: number) { this.yaw += by }
  /** Plays the show the army puts on after a victory. Returns how long it takes. */
  celebrate() { this.finery?.celebrate(); return this.finery?.playing ? SHOW : 0 }
  dispose() {
    this.gone = true; cancelAnimationFrame(this.raf); this.finery?.dispose(); this.kit?.dispose(); this.paint.dispose(); this.heart.dispose(); this.rim.dispose(); this.rod.dispose()
    this.ground.geometry.dispose(); this.ground.material.map?.dispose(); this.ground.material.dispose(); this.sun.shadow.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss()
  }
}
