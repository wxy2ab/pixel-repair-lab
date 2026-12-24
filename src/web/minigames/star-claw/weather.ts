// What the sky does to the picture: a thin veil over the field for dust, thunderclouds and light, a few hundred specks that
// fall, rise or blow past, the shadow of a freighter, and how strong the sun is. It reads the battle and never changes it.
import * as THREE from 'three'
import type { Effects } from '../dragon-claw/fx'
import { seeded } from './dice'
import type { Battle, Fx } from './engine'
import { H, W } from './maps'
import type { Theme } from './terrain'

/** What hangs in the air of a land: how it moves, in metres a second, how far it sways, how large it is, and whether it glows by itself. */
interface Air { tone: string; way: readonly [x: number, up: number, y: number]; sway: number; size: number; glows: number; blinks: number; share: number }
const AIR: Record<Theme, Air> = {
  rift: { tone: '#ff8d45', way: [.5, 1.05, -.35], sway: .7, size: .17, glows: 1, blinks: .6, share: .55 },
  reef: { tone: '#5dffd6', way: [.25, .42, .12], sway: 1.3, size: .19, glows: 1, blinks: .5, share: .6 },
  dune: { tone: '#ffdcae', way: [5.4, -.12, 1.7], sway: .4, size: .16, glows: .25, blinks: 0, share: .8 },
  ice: { tone: '#e9f6ff', way: [1.3, -1.5, .6], sway: .9, size: .2, glows: .1, blinks: 0, share: 1 },
  grove: { tone: '#ffb8ee', way: [.32, .3, -.2], sway: 1.7, size: .22, glows: .9, blinks: .75, share: .75 },
  port: { tone: '#ffcb7d', way: [.3, -.5, .15], sway: .35, size: .15, glows: 1, blinks: .95, share: .45 },
}
/** The box the specks live in reaches this far beyond the field, and this high. */
const ROOM = 14, CEILING = 10, SPECKS = 900
/** How high the veil hangs: over everybody's head, while towers stick out of it. */
const VEIL = 2.6
/** Which way the wind blows. */
const WIND = [.94, .34] as const

/** Smooth noise that repeats, four kinds in one picture: banks, streaks, grain, and thin bright lines. */
function patterns(): THREE.DataTexture {
  const size = 128, data = new Uint8Array(size * size * 4), random = seeded(4211)
  const layer = (nx: number, ny: number) => {
    const knots = Float32Array.from({ length: nx * ny }, random)
    return (u: number, v: number) => {
      const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y), s = (t: number) => t * t * (3 - 2 * t), fx = s(x - i), fy = s(y - j), at = (a: number, b: number) => knots[(b % ny) * nx + a % nx]
      return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy
    }
  }
  const sum = (...parts: [number, number, number][]) => { const own = parts.map(([nx, ny, g]) => ({ of: layer(nx, ny), g })), all = parts.reduce((n, p) => n + p[2], 0); return (u: number, v: number) => own.reduce((n, { of, g }) => n + of(u, v) * g, 0) / all }
  const banks = sum([4, 4, 1], [8, 8, .55], [18, 18, .28]), streaks = sum([5, 14, 1], [11, 32, .7], [23, 64, .35]), grain = sum([24, 24, 1], [64, 64, .8]), lines = sum([5, 7, 1], [11, 15, .5])
  for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = i / size, v = j / size
    for (const n of [banks(u, v), streaks(u, v), grain(u, v), 1 - Math.min(1, Math.abs(lines(u, v) - .5) * 7)]) data[k++] = Math.max(0, Math.min(255, n * 255))
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.minFilter = texture.magFilter = THREE.LinearFilter; texture.needsUpdate = true
  return texture
}

/** How strong each of them is right now, from 0 to 1. */
interface Force { dust: number; gold: number; cloud: number; storm: number; burn: number; nova: number }

export class Weather {
  readonly group = new THREE.Group()
  /** What reaches the ground of the sun and of the light of the sky, as shares, and the colour the sun has by now. */
  sun = 1; day = 1
  readonly tone: THREE.Color
  private readonly pure: THREE.Color
  private readonly veil: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly specks: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly ship: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly noise = patterns()
  private readonly now: Force = { dust: 0, gold: 0, cloud: 0, storm: 0, burn: 0, nova: 0 }
  private readonly flashes = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  private readonly drift = new THREE.Vector3(); private wind = 0; private clock = 0; private front = 999; private turn = 0; private burst = 0
  private passing: { x: number; y: number; t: number } | null = null
  private readonly halo = new THREE.Color(0, 0, 0)
  /** How bright the sun beside the land burns. */
  blaze = 1

  /** `from` is where the sun can be seen, if there is one. */
  constructor(private readonly battle: Battle, land: { sun: string; dust: string }, private readonly theme: Theme, fine: boolean, private readonly from: readonly [number, number] | null) {
    this.pure = new THREE.Color(land.sun); this.tone = this.pure.clone()
    const air = AIR[theme], over = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const
    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(W + 44, H + 44).rotateX(-Math.PI / 2).translate(W / 2, VEIL, H / 2), new THREE.ShaderMaterial({ ...over,
      uniforms: { uNoise: { value: this.noise }, uTime: { value: 0 }, uWind: { value: 0 }, uDust: { value: 0 }, uGold: { value: 0 }, uCloud: { value: 0 }, uStorm: { value: 0 }, uBurn: { value: 0 }, uNova: { value: 0 }, uFade: { value: 1 }, uFront: { value: 999 }, uFlash: { value: this.flashes }, uFrom: { value: new THREE.Vector2(...from ?? [-60, -40]) }, uHalo: { value: this.halo }, uTint: { value: new THREE.Color(land.dust).convertLinearToSRGB() } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vP; uniform sampler2D uNoise; uniform float uTime; uniform float uWind; uniform float uDust; uniform float uGold; uniform float uCloud; uniform float uStorm; uniform float uBurn; uniform float uNova; uniform float uFade; uniform float uFront; uniform vec3 uFlash[3]; uniform vec3 uTint; uniform vec2 uFrom; uniform vec3 uHalo;
        void main() {
          vec2 along = vec2(${WIND.map(n => n.toFixed(3)).join(', ')}), q = vec2(dot(vP, along), dot(vP, vec2(-along.y, along.x)));
          vec3 c = vec3(0.); float a = 0.;
          // Wherever the field ends, whatever lies over it frays out.
          vec2 off = abs(vP - vec2(${W / 2}., ${H / 2}.)) / vec2(${W / 2 + 14}., ${H / 2 + 14}.); off *= off; off *= off;
          float bank = texture2D(uNoise, vec2((q.x - uWind) / 96., q.y / 70.)).r, inside = smoothstep(1.02, .74, pow(off.x + off.y, .25) + (bank - .5) * .24);
          if (uDust > .004) {
            // Banks roll along with the wind like smoke, bright where the light falls on them. Sheets of sand race over the ground, and star dust glitters in them.
            vec2 curl = vec2(texture2D(uNoise, vec2((q.x - uWind * 1.1) / 58., q.y / 52. + .2)).r, texture2D(uNoise, vec2((q.x - uWind * 1.2) / 44., q.y / 40. + .7)).r) - .5;
            vec2 at = vec2((q.x - uWind * 1.35) / 110., q.y / 62.) + curl * .22;
            float roll = texture2D(uNoise, at).r, lee = texture2D(uNoise, at + vec2(.026, .034)).r, fine = texture2D(uNoise, vec2((q.x - uWind * 1.7) / 40., q.y / 22.) + curl * .3).b, streak = texture2D(uNoise, vec2((q.x - uWind * 2.6) / 120., q.y / 38.) + curl * .05).g;
            float d = uDust * (.1 + .46 * smoothstep(.36, .7, roll * .78 + fine * .22) + .15 * smoothstep(.52, .78, streak)), race = smoothstep(.56, .8, texture2D(uNoise, vec2((q.x - uWind * 3.3) / 170., q.y / 19.) + curl * .04).g), spark = texture2D(uNoise, vec2((q.x - uWind * 2.9) / 31., q.y / 25.)).b;
            c += uTint * d * (.62 + .3 * fine + clamp((roll - lee) * 4.5, -.34, .6)); a += d;
            c += (uTint * .3 + vec3(1., .86, .62) * (.12 + .95 * smoothstep(.68, .84, spark))) * race * uDust * (.35 + .65 * smoothstep(.3, .6, roll));
          }
          if (uCloud > .004) {
            // Clouds between the sun and the field. Lightning lights them up from inside.
            float n = texture2D(uNoise, vec2((q.x - uTime * 3.2) / 120., q.y / 96. + .3)).r * .7 + texture2D(uNoise, vec2((q.x - uTime * 5.) / 52., q.y / 44.)).r * .3, thick = smoothstep(.34, .66, n), dark = uCloud * (.2 + .42 * thick);
            c = c * (1. - dark) + vec3(.075, .055, .16) * dark + vec3(.2, .16, .5) * uCloud * smoothstep(.12, 0., abs(thick - .5)) * .13; a += dark * (1. - a);
            for (int k = 0; k < 3; k++) { vec2 to = vP - uFlash[k].xy; c += vec3(.5, .52, 1.) * uFlash[k].z * (exp(-dot(to, to) / 260.) * .55 + exp(-dot(to, to) / 2600.) * .24 * thick); }
          }
          if (uGold > .004) {
            // Warm light that shimmers like water, behind a front that runs from the sun over the field.
            float s = texture2D(uNoise, vP / 34. + vec2(uTime * .022, uTime * .014)).a * texture2D(uNoise, vP.yx / 27. - vec2(uTime * .018, uTime * .025)).a, to = length(vP - uFrom) - uFront;
            c += vec3(1., .66, .24) * uGold * (.1 + .3 * s) * smoothstep(4., -14., to) + vec3(1., .86, .56) * uGold * exp(-to * to / 70.) * .62;
          }
          if (uNova > .004) {
            float breath = .5 + .5 * sin(uTime * .8 + bank * 5.); c += vec3(.62, .09, .03) * uNova * (.09 + .13 * breath * bank); a += uNova * .1;
          }
          // Next to a sun everything lies in its light.
          vec2 near = vP - uFrom; c += uHalo * exp(-dot(near, near) / 5200.);
          if (uStorm > .004) {
            // The wind of the star: threads of light that tear across, bluish at first and red once it burns.
            float thread = texture2D(uNoise, vec2((q.x - uWind * 2.6) / 190., q.y / 40.)).a, thin = texture2D(uNoise, vec2((q.x - uWind * 4.2) / 260., q.y / 21. + .6)).a, gust = smoothstep(.34, .62, bank);
            vec3 hue = mix(vec3(.5, .72, 1.), vec3(1., .4, .14), uBurn);
            c += hue * uStorm * (.045 + smoothstep(.62, 1., thread) * .26 * gust + smoothstep(.74, 1., thin) * .34 * gust); a += uStorm * uBurn * .05;
          }
          float shown = inside * uFade; gl_FragColor = vec4(c * shown, min(a, .8) * shown);
        }` }))
    const n = Math.round(SPECKS * air.share * (fine ? 1 : .5)), random = seeded(977), dots = new THREE.BufferGeometry()
    dots.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); dots.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, random), 4))
    this.specks = new THREE.Points(dots, new THREE.ShaderMaterial({ ...over,
      uniforms: { uTime: { value: 0 }, uDrift: { value: this.drift }, uScale: { value: 10 }, uSize: { value: air.size }, uSway: { value: air.sway }, uBlink: { value: air.blinks }, uGlow: { value: air.glows }, uTone: { value: new THREE.Color(air.tone).convertLinearToSRGB() }, uPower: { value: 1 } },
      vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec3 uDrift; uniform float uScale; uniform float uSize; uniform float uSway; uniform float uBlink; varying float vA;
        void main() {
          vec3 box = vec3(${W + ROOM * 2}., ${CEILING}., ${H + ROOM * 2}.), p = mod(seed.xyz * box + uDrift * (.6 + .8 * seed.w), box), s = p / box;
          // They come out of nothing and go back into it.
          vA = smoothstep(0., .14, s.y) * smoothstep(1., .72, s.y) * smoothstep(0., .07, s.x) * smoothstep(1., .93, s.x) * smoothstep(0., .1, s.z) * smoothstep(1., .9, s.z);
          vA *= mix(1., .5 + .5 * sin(uTime * (1.2 + seed.y * 2.6) + seed.x * 60.), uBlink);
          p.xz += vec2(sin(uTime * (.4 + seed.w * .7) + seed.z * 50.), cos(uTime * (.3 + seed.x * .7) + seed.w * 40.)) * uSway - ${ROOM}.;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
          gl_PointSize = clamp(uSize * (.6 + .9 * seed.w * seed.w) * uScale / max(.1, gl_Position.w), 1.5, 26.);
        }`,
      fragmentShader: 'uniform vec3 uTone; uniform float uGlow; uniform float uPower; varying float vA; void main() { float r = length(gl_PointCoord - .5) * 2., a = smoothstep(1., .1, r) * vA * uPower; if (a < .01) discard; gl_FragColor = vec4(uTone * a, a * (1. - uGlow)); }' }))
    this.ship = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...over, uniforms: { uPower: { value: 0 } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vP; uniform float uPower;
        void main() {
          vec2 p = vec2(vP.x, abs(vP.y)); float soft = .07;
          float hull = smoothstep(soft, -soft, p.y - .27 * (1. - pow(abs(p.x), 3.))), pods = smoothstep(soft, -soft, max(abs(p.x + .3) - .36, abs(p.y - .52) - .13)), wing = smoothstep(soft, -soft, max(abs(p.x + .34 + p.y * .2) - .13, p.y - .8));
          gl_FragColor = vec4(0., 0., .02, 1.) * max(hull, max(pods, wing)) * uPower;
        }` }))
    this.veil.renderOrder = 5; this.specks.renderOrder = 5; this.ship.renderOrder = 1; this.ship.scale.set(15, 1, 8); this.ship.rotation.y = -Math.atan2(WIND[1], WIND[0])
    for (const o of [this.veil, this.specks, this.ship]) o.frustumCulled = false
    this.veil.visible = this.ship.visible = false
    this.group.add(this.veil, this.specks, this.ship)
  }
  /** Whether the specks shine by themselves and belong into the glow. */
  get shining() { return AIR[this.theme].glows > .5 ? this.specks : null }

  /** Something has come out of the sky. */
  event({ id, x, y }: Fx) {
    if (id === 'flare') { this.front = 4; this.burst = 1 }
    else if (id === 'bolt') { this.turn = (this.turn + 1) % 3; this.flashes[this.turn].set(x, y, 1) }
    else if (id === 'cargo') this.passing = { x, y, t: 0 }
  }
  /** Call every frame. `step` is how much time has passed on the battlefield, `px` how many metres one pixel covers one metre away, `high` how high a camera with depth hovers. */
  frame(step: number, px: number, high: number | null, calm: boolean, fx: Effects, few: boolean) {
    const { battle: { sky, time }, now, veil, specks, ship } = this, { uniforms } = veil.material
    const ease = (key: keyof Force, to: number, pace: number) => { now[key] += (to - now[key]) * (1 - Math.exp(-step * pace)) }
    // Dust and clouds can be seen coming a few seconds ahead.
    const near = sky.def?.beat && !sky.on && sky.left < 5 ? .3 : 0
    ease('dust', sky.is('dust') ? sky.on ? 1 : near : 0, .9); ease('cloud', sky.is('ion') ? sky.on ? 1 : near * 1.4 : 0, .9); ease('gold', sky.is('flare') && sky.on ? 1 : 0, sky.on ? 6 : 1.1)
    ease('storm', time < sky.storm ? 0 : Math.min(1, .55 + (time - sky.storm) / 200), .5); ease('burn', time < sky.burning ? 0 : 1, .4); ease('nova', sky.is('nova') ? .45 + .55 * Math.min(1, time / sky.storm) : 0, .4)
    this.front = Math.min(999, this.front + step * 150); this.burst = Math.max(0, this.burst - step * .5)
    // The flash of an eruption, the glow while it lasts, and the heavy breath of a star that is dying.
    this.blaze = calm ? 1 : 1 + this.burst * 1.3 + now.gold * .7 + (sky.is('nova') ? now.nova * (.34 + .16 * Math.sin(this.clock * .8)) : 0)
    if (this.from) sky.is('nova') ? this.halo.setRGB(.62, .09, .03).multiplyScalar(this.blaze * now.nova) : this.halo.setRGB(.2, .115, .035).multiplyScalar(this.blaze ** 1.5)
    if (!calm) { this.clock += step; this.wind += step * (5 + 15 * now.dust + 11 * now.storm) }
    for (const flash of this.flashes) flash.z = calm ? 0 : Math.max(0, flash.z - step * (1.4 + flash.z * 3))
    const strength = calm ? .55 : 1, lit = this.flashes.reduce((n, flash) => n + flash.z, 0)
    veil.visible = now.dust + now.gold + now.cloud + now.storm + now.nova > .01 || !!this.from
    uniforms.uTime.value = this.clock; uniforms.uWind.value = this.wind; uniforms.uFront.value = calm ? 999 : this.front; uniforms.uFade.value = high === null ? strength : strength * Math.max(0, Math.min(1, (high - VEIL - 1.5) / 9))
    for (const [name, force] of [['uDust', now.dust], ['uGold', now.gold], ['uCloud', now.cloud], ['uStorm', now.storm], ['uBurn', now.burn], ['uNova', now.nova]] as const) uniforms[name].value = force
    this.sun = 1 + .3 * now.gold - .42 * now.cloud - .2 * now.dust - .12 * now.nova; this.day = 1 + .2 * now.gold - .26 * now.cloud - .08 * now.nova + Math.min(.5, lit * .4)
    this.tone.copy(this.pure).lerp(WARM, now.gold * .6).lerp(ASHEN, now.cloud * .5).lerp(RUDDY, Math.max(now.nova * .8, now.burn * .4))

    const { way } = AIR[this.theme], gust = 1 + now.dust * 4 + now.storm * 2.4
    this.drift.x += step * way[0] * gust + step * now.dust * 9; this.drift.y += step * way[1]; this.drift.z += step * way[2] * gust + step * now.dust * 3
    specks.visible = !calm && !few; const own = specks.material.uniforms
    own.uTime.value = this.clock; own.uScale.value = 1 / px; own.uPower.value = .85 * (1 - .5 * now.cloud); own.uSize.value = AIR[this.theme].size * (1 + now.dust * .9)

    const { passing } = this
    ship.visible = !!passing && !calm
    if (passing) {
      passing.t += step
      const far = (passing.t - 1) * 84
      ship.position.set(passing.x + WIND[0] * far, .07, passing.y + WIND[1] * far); ship.material.uniforms.uPower.value = .55 * Math.max(0, 1 - Math.abs(far) / 90)
      if (passing.t > 2.2) this.passing = null
    }
    if (step && !calm) this.adorn(step, fx)
  }
  /** Small things that go with a sky all the time, so one knows what to expect of it. */
  private adorn(step: number, fx: Effects) {
    const { battle: { sky, contest, field } } = this, often = (rate: number) => Math.random() < step * rate
    // The little brothers of the great rocks burn up high above.
    if (sky.is('belt') && often(1.1)) { const x = Math.random() * W - 20, y = Math.random() * H * .8 - 16, s = .5 + Math.random() * .5; fx.dart(x, 26, y, x + 34 * s, 15, y + 22 * s, [1, .72, .42], .55 + Math.random() * .3, 0) }
    // Around every place the old machines still hold, their circles light up one after the other.
    if (sky.is('relics')) for (const { x, y, owner, index } of contest.sites) if (owner === 2) {
      const beat = (this.clock + index * 1.7) / 5
      fx.motes(x, y, 5.5, step * 5, RELIC, .55, 1.8)
      if (Math.floor(beat) !== Math.floor(beat - step / 5)) { fx.mark('rune', x, y, 8.6, RELIC, 3.4); fx.mark('ring', x, y, 11, RELIC, 1.2) }
    }
    // Bare crystals catch the light here and there.
    if (sky.is('rich') && often(9)) { const x = Math.random() * W, y = Math.random() * H; if (field.open[(y | 0) * W + (x | 0)]) { fx.glow(x, .35, y, 1, Math.random() < .6 ? [.55, .92, 1] : [1, .86, .5], .05, 1.5, .55); fx.motes(x, y, .3, .8, [.7, .95, 1], .4, .9) } }
    if (sky.is('nova') && often(7)) fx.motes(Math.random() * W, Math.random() * H, 2, 1.4, [1, .42, .16], .6, 1.8)
  }
  dispose() { this.noise.dispose(); for (const { geometry, material } of [this.veil, this.specks, this.ship]) { geometry.dispose(); material.dispose() } }
}
const RELIC = [.3, 1, .86] as const
const WARM = new THREE.Color('#ffb648'), ASHEN = new THREE.Color('#9fb0ff'), RUDDY = new THREE.Color('#ff7a4a')
