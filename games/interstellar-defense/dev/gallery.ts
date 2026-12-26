// One or several figures on a plain floor, to look at them from all sides. Everything is said in the address:
// ?show=cendeng,xiaohui&mood=warm&do=talk&from=300&far=4&up=1.5&high=1.2&t=3&light=0.8
import { doing, MOODS } from '../../../src/web/minigames/interstellar-defense/theatre/body'
import { CAST, crew, unit, type Figure } from '../../../src/web/minigames/interstellar-defense/theatre/cast'
import type { Vec } from '../../../src/web/minigames/interstellar-defense/art/forge'
import { rgb, type Burning } from '../../../src/web/minigames/interstellar-defense/theatre/shade'
import { finished, Tailor } from '../../../src/web/minigames/interstellar-defense/theatre/tailor'
import { View, type Puppet } from '../../../src/web/minigames/interstellar-defense/theatre/view'
import type { Quality } from '../../../src/web/minigames/interstellar-defense/scene/stage'
import type { Voice } from '../../../src/web/minigames/interstellar-defense/story/types'
import type { RaceId } from '../../../src/web/minigames/interstellar-defense/types'

export type Finder = (id: string, seed: number, race?: RaceId) => Figure | null
export function gallery(canvas: HTMLCanvasElement, ask: URLSearchParams, more?: Finder) {
  const n = (key: string, other: number) => Number(ask.get(key) ?? other), names = (ask.get('show') ?? 'cendeng').split(','), mood = (ask.get('mood') ?? 'calm').split(','), act = (ask.get('do') ?? '').split(','), still = ask.has('t'), light = n('light', .8), gap = n('gap', 1.3)
  const view = new View(canvas, n('quality', 3) as Quality, { key: { at: [2.2, 4.2, 3.4], to: [0, .6, 0], wide: 1.5, reach: 18, color: 0xfff1dc, power: 4.6 }, sky: [0x9fb4d8, .7], ground: [0x6d6259, .45], haze: [0x2a3042, 1], glow: [0, 0], glowWay: [1, 0, 0], air: [14, .05], rim: [0xbcd0ff, 1.1], rimWay: [-.3, .5, -1], dark: .5 })
  const f = new Tailor(); f.on(0).sheet(0, .2, Array.from({ length: 41 }, (_, k) => k - 20), Array.from({ length: 41 }, (_, k) => k - 20), () => 0, (x, z) => (Math.floor(x) + Math.floor(z)) % 2 ? 0x6a7080 : 0x727889)
  view.scenery('floor', finished(f, null, { cell: 1, ground: false })); view.air()
  const cast: { puppet: Puppet; figure: Figure; x: number; seed: number }[] = [], t0 = performance.now()
  names.forEach((name, k) => {
    const [id, race] = name.split('.'), m = mood[k % mood.length], seed = 1 + k
    const figure = more?.(id, seed, race as RaceId) ?? (id === 'crew' ? crew(k + n('seed', 1), race as RaceId) : CAST[id as Voice]?.() ?? unit(id))
    if (!figure) return
    const t1 = performance.now(), puppet = view.puppet(figure, name + k, figure.colors ?? [0x5d8bbd, 0x9fd4ff], seed)
    console.log(`cut ${name} ${Math.round(performance.now() - t1)}ms, ${puppet.meshes[0].getTotalVertices()} points`)
    cast.push({ puppet, figure, x: (k - (names.length - 1) / 2) * gap, seed }); void m
  })
  let now = n('t', 0), last = performance.now(), frames = 0
  const from = n('from', 290) * Math.PI / 180, far = n('far', 4), up = n('up', 1.5), high = n('high', 1), at: Vec = [n('x', 0), high, n('z', 0)]
  const draw = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio)
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) view.engine.setSize(Math.round(w * dpr), Math.round(h * dpr))
    const real = performance.now(), dt = Math.min(.1, (real - last) / 1000); last = real; if (!still) now += dt
    const turn = still ? from : from + (ask.has('spin') ? now * .5 : 0)
    view.look([at[0] + Math.cos(turn) * far, up, at[2] - Math.sin(turn) * far], at); view.lens(n('fov', .62), w / h); view.light(light); view.begin()
    const lamps: Burning[] = []
    cast.forEach(({ puppet, figure, x, seed }, k) => {
      const d = doing(seed), m = mood[k % mood.length], a = act[k % act.length]
      d.now = now + seed * 3.1; d.mood = MOODS.map(q => q === m ? 1 : 0); d.yaw = n('yaw', 0); d.pitch = n('pitch', 0); d.seat = n('seat', .45); d.high = n('reach', .8)
      if (a === 'talk') { d.talk = 1; d.said = now; d.mouth = Math.max(0, Math.sin(now * 13)) * .7 } if (a === 'walk') { d.walk = 1; d.gait = now * (figure.speed ?? 1) / (figure.stride ?? 1) } if (a === 'sit') d.sit = 1; if (a === 'wave') { d.wave = 1; d.waved = now } if (a === 'work') { d.work = 1; d.worked = now } if (a === 'nod') { d.nod = 1; d.nodded = now } if (a === 'reach') d.reach = 1; if (a === 'start') d.start = 1; if (a === 'blink') d.blink = 1; if (a === 'read') d.read = 1; if (a === 'hold') d.hold = 1; if (a === 'sleep') { d.blink = 1; d.pitch = -.5 } if (a === 'sitting') { d.sit = 1; d.talk = 1; d.said = now }
      const yaw = n('turn', 270) * Math.PI / 180
      puppet.show(d, x, 0, 0, -yaw, n('size', 1)); view.blot(x, .012, 0, Math.max(.2, figure.r) * 1.3, .5)
      const { glow } = figure
      if (glow && !ask.has('dark')) { const s = puppet.body.spot(glow.bone, glow.at), p: Vec = [x + Math.cos(yaw) * s[0] + Math.sin(yaw) * s[2], s[1], -Math.sin(yaw) * s[0] + Math.cos(yaw) * s[2]], c = rgb(glow.color); lamps.push({ x: p[0], y: p[1], z: p[2], reach: glow.reach, color: c, power: glow.power }); view.sprite(0, p[0], p[1], p[2], glow.halo ?? .3, 1, c, .5, seed, .02); if (glow.flame) view.sprite(1, p[0], p[1] + glow.flame * .4, p[2], glow.flame, 1.7, c, 1, seed, glow.push ?? 0) }
    })
    view.finish(now, lamps); view.render(); frames++
    if (view.ready && frames > 4) document.body.dataset.ready = String(Math.round(performance.now() - t0))
  }
  view.engine.runRenderLoop(draw)
  Object.assign(window, { view, cast })
}
