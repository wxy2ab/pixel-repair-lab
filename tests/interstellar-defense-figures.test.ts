// Soldiers, beasts, vehicles and buildings, as far as they can be judged without a picture: that everybody has a body at every distance and
// can do every motion, that feet do not slip, that the side is seen from above, that no colour is loud, that something moves and shines on
// every building and nothing of it hangs in the air when it is shot to pieces, and that drawing a battle leaves nothing behind.
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import assert from 'node:assert/strict'
import test from 'node:test'
import { CLOTH, DYED, Forge, STUFF, TEAM, TONE, type Mesh, type Vec } from '../src/web/minigames/interstellar-defense/art/forge'
import { MODELS } from '../src/web/minigames/interstellar-defense/art/models'
import type { ClipName } from '../src/web/minigames/interstellar-defense/art/moves'
import { IS_AIR, RACES, UNITS } from '../src/web/minigames/interstellar-defense/content'
import { Battle } from '../src/web/minigames/interstellar-defense/engine'
import { JOINTS, Kit, libraryOf, lookOf, type Shape } from '../src/web/minigames/interstellar-defense/scene/kit'
import { Light } from '../src/web/minigames/interstellar-defense/scene/shade'
import { Troops } from '../src/web/minigames/interstellar-defense/scene/troops'
import { plinths } from '../src/web/minigames/star-claw/plinth'

/** Most triangles close by, in the middle and from afar: 1.8 times as many as the first figures had. */
const MOST = new Map((`trooper 5094 1531 772 · aegis 4964 1553 948 · sniper 5238 1470 880 · hammer 5007 1625 898 · rocketeer 5173 1395 811 · medic 3924 979 518 · lynx 4464 1749 892 · cannon 3405 1389 914 · titan 6804 2131 1195 · swift 3686 1083 655
 · stinger 2836 1035 595 · shellback 2818 1211 691 · popper 3085 1233 502 · rhino 4096 1602 831 · mantis 3848 1472 745 · bloater 3780 1373 689 · digger 3502 1353 766 · stag 4960 1760 923 · brood 5882 1791 754 · wasp 2102 498 210 · larva 1332 559 167
 · slinger 4431 1202 748 · slab 4402 1303 867 · splitter 1144 835 500 · roller 3902 993 381 · ember 2899 880 628 · volcano 4188 1436 939 · thorn 4269 1742 1378 · hill 4330 1495 1053 · raiser 3744 1335 921 · comet 1717 723 439 · shard 648 518 345
 · archer 5036 1591 889 · mirror 5583 1668 939 · monk 6523 1693 921 · dancer 4125 1488 734 · discus 6393 1787 867 · prism 3322 1153 709 · beacon 6508 1893 943 · kindler 4676 1537 831 · seraph 3297 1596 1220 · sunship 4644 1288 860
 · nailer 4496 1260 514 · magnet 5767 1558 680 · shade 4527 1270 669 · saw 3290 993 727 · grappler 6264 1778 694 · gravity 3535 921 414 · hacker 5605 1436 734 · crane 4903 1706 921 · stasis 3103 1029 450 · dart 846 396 327
 · sentry 3225 979 543 · warder 3675 1144 619 · merc 3911 1256 745 · raider 3585 1180 820 · ancient 4883 1501 851 · drone 957 309 79 · shuttle 8416 2908 1011 · ferry 10000 3477 1976 · child 3747 1141 727`).split('·').map(line => { const [id, ...most] = line.trim().split(/\s+/); return [id, most.map(Number)] as const }))
/** These only pass through with a task and are nobody's soldiers. */
const GUESTS = new Set(['shuttle', 'ferry', 'child'])

const finite = (list: ArrayLike<number>) => { for (let k = 0; k < list.length; k++) if (!Number.isFinite(list[k])) return false; return true }
interface Body { id: string; far: 0 | 1 | 2; mesh: Mesh; /** Every corner where it is while its owner stands about. */ at: Vec[] }
const bodies: Body[] = UNITS.flatMap(({ id }) => {
  const model = MODELS[id]; if (!model) return []
  const rest = model.rig.clips.idle!.at(0)
  return ([0, 1, 2] as const).map(far => { const f = new Forge(far); model.build(f); const mesh = f.finish((b, x, y, z) => rest.spot(b, [x, y, z])); return { id, far, mesh, at: Array.from({ length: mesh.position.length / 3 }, (_, k) => rest.spot(mesh.meta[k * 4], [mesh.position[k * 3], mesh.position[k * 3 + 1], mesh.position[k * 3 + 2]])) } })
})
const kindOf = (mesh: Mesh, corner: number) => mesh.meta[corner * 4 + 1] & 15

/** Pink that shouts and green that glows like a sign: hue in degrees, how pure it is and how bright. */
function loud(r: number, g: number, b: number) {
  const high = Math.max(r, g, b), d = high - Math.min(r, g, b), hue = !d ? 0 : 60 * (high === r ? ((g - b) / d + 6) % 6 : high === g ? (b - r) / d + 2 : (r - g) / d + 4), pure = high ? d / high : 0
  return pure > .42 && high > 128 && hue > 290 && hue < 348 || pure > .5 && high > 150 && hue > 62 && hue < 172
}

test('every soldier, beast and vehicle has a body at three distances, sound and inside its budget', () => {
  assert.deepEqual(UNITS.filter(u => !MODELS[u.id]).map(u => u.id), []); assert.equal(MOST.size, UNITS.length)
  for (const { id, far, mesh: m, at } of bodies) {
    const name = `${id} at distance ${far}`, many = m.position.length / 3, triangles = m.index.length / 3, { rig } = MODELS[id], most = MOST.get(id)!
    assert.ok([m.position, m.normal, m.color, m.meta, m.grain, m.index].every(finite), `${name} holds something that is no number`)
    assert.ok(m.normal.length === many * 4 && m.color.length === many * 4 && m.meta.length === many * 4 && m.grain.length === many * 4 && m.index.every(k => k < many), `${name} is incomplete`)
    assert.ok(triangles >= 40 && triangles <= most[far], `${name} has ${triangles} triangles, ${most[far]} are allowed`)
    for (let k = 0; k < many; k++) {
      assert.ok(m.meta[k * 4] < rig.bones, `${name} hangs on bone ${m.meta[k * 4]} of ${rig.bones}`)
      const stuff = m.normal[k * 4 + 3] & (DYED - 1); assert.ok(stuff >= STUFF.painted && stuff <= STUFF.seared, `${name} is made of ${stuff}`)
    }
    for (let k = 0; k < m.index.length; k += 3) {
      const [a, b, c] = [at[m.index[k]], at[m.index[k + 1]], at[m.index[k + 2]]], u = b.map((v, q) => v - a[q]), w = c.map((v, q) => v - a[q]); if (Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) < 1e-8) continue
      for (let q = 0; q < 3; q++) { const n = m.index[k + q] * 4, long = Math.hypot(m.normal[n], m.normal[n + 1], m.normal[n + 2]); assert.ok(long > 110 && long < 140, `${name} has a normal of length ${long.toFixed(0)}`) }
    }
  }
  // Whoever is farther away costs less.
  for (const { id } of UNITS) { const [near, middle, far] = bodies.filter(b => b.id === id).map(b => b.mesh.index.length); assert.ok(near >= middle && middle >= far, `${id} costs ${near}, ${middle}, ${far}`) }
})

test('nobody looks larger or smaller than what can be hit', () => {
  for (const { id, far, mesh, at } of bodies) {
    const unit = UNITS.find(u => u.id === id)!, { size } = MODELS[id].rig; let high = -Infinity, low = Infinity, wide = 0
    // What gear and drills add does not count.
    at.forEach(([x, y, z], k) => { if (mesh.meta[k * 4 + 3]) return; high = Math.max(high, y * size); low = Math.min(low, y * size); wide = Math.max(wide, Math.hypot(x, z) * size) })
    if (!IS_AIR[UNITS.indexOf(unit)]) { assert.ok(high > unit.h * (far > 1 ? .6 : .68) && high < unit.h * 1.52, `${id} at distance ${far} is ${high.toFixed(2)} tall, the rules say ${unit.h}`); assert.ok(low > -.12 && low < unit.h * .24, `${id} at distance ${far} begins at ${low.toFixed(2)}`) }
    assert.ok(wide > unit.r * .6 && wide < unit.r * 3.6, `${id} at distance ${far} reaches ${wide.toFixed(2)} from its middle, the rules say ${unit.r}`)
  }
})

test('everybody can do every motion, and all bones stay with the body', () => {
  // Only a stone that has been thrown is far down below the ground until there is another one.
  const ALL: readonly ClipName[] = ['idle', 'walk', 'air', 'lie', 'rise', 'stun', 'leap', 'aim', 'hit', 'cheer']
  for (const { id, frame } of UNITS) {
    const { rig } = MODELS[id], used = new Set<number>(); for (const b of bodies) if (b.id === id) for (let k = 0; k < b.mesh.meta.length; k += 4) used.add(b.mesh.meta[k])
    for (const name of ALL) assert.ok(rig.clips[name], `${id} cannot ${name}`)
    // Only fliers have nothing to do while they wait: they are busy staying up.
    assert.equal(!!rig.clips.fidget, frame !== 'flyer', id); if (frame === 'crawler' || frame === 'roller') assert.ok(rig.clips.rush, `${id} cannot rush`)
    assert.ok(rig.bones > 0 && rig.bones <= 24 && rig.stride > 0 && rig.size > .5 && rig.size < 4, id)
    for (const [name, clip] of Object.entries(rig.clips)) {
      assert.ok(clip.frames >= 1 && clip.frames <= 64, `${id} takes ${clip.frames} pictures to ${name}`)
      for (let k = 0; k <= 12; k++) {
        const pose = clip.at(k / 12); assert.ok(finite(pose.p) && finite(pose.q), `${id} ${name} at ${k}`)
        for (const b of used) {
          const turn = Math.hypot(pose.q[b * 4], pose.q[b * 4 + 1], pose.q[b * 4 + 2], pose.q[b * 4 + 3]), away = Math.hypot(pose.p[b * 3], pose.p[b * 3 + 1], pose.p[b * 3 + 2])
          assert.ok(Math.abs(turn - 1) < .01, `${id} ${name}: bone ${b} is stretched`); assert.ok(away < 3.6 || pose.p[b * 3 + 1] < -50, `${id} ${name}: bone ${b} is ${away.toFixed(1)} away`)
        }
      }
      if (!clip.loop) continue
      const first = clip.at(0), last = clip.at(1); for (const b of used) assert.ok(Math.hypot(...[0, 1, 2].map(q => first.p[b * 3 + q] - last.p[b * 3 + q])) < .02, `${id} ${name} jumps where it begins again`)
    }
  }
})

test('feet stay where they have been set down', () => {
  let walkers = 0
  for (const { id, frame } of UNITS) {
    const { rig } = MODELS[id], legs = frame === 'biped' || frame === 'walker' ? [9, 12] : frame === 'crawler' ? Array.from({ length: rig.bones - 12 >> 1 }, (_, k) => 13 + k * 2) : []
    if (!legs.length) continue
    const rest = rig.clips.idle!.at(0), n = 60, pace = rig.stride / rig.size; walkers++
    for (const name of ['walk', 'rush'] as const) {
      const clip = rig.clips[name]; if (!clip) continue
      const poses = Array.from({ length: n + 1 }, (_, k) => clip.at(k / n)); let slip = 0, steps = 0
      for (const bone of legs) {
        // A foot has its sole below it, a leg of a beast ends in a tip.
        const down = frame === 'crawler' ? rest.spot(bone, [0, 0, 0])[1] / Math.max(.05, rest.spot(bone, [0, 0, 0])[1] - rest.spot(bone, [0, -1, 0])[1]) : rest.p[bone * 3 + 1], spots = poses.map(p => p.spot(bone, [0, -down, 0]))
        for (let k = 0; k < n; k++) if (Math.abs(spots[k][1]) < .003 && Math.abs(spots[k + 1][1]) < .003) { slip += Math.abs((spots[k + 1][0] - spots[k][0]) * n + pace); steps++ }
      }
      assert.ok(steps > n / 12, `${id} hardly touches the ground while it is to ${name}`)
      assert.ok(slip / steps / pace < .05, `${id} slips by ${(slip / steps / pace * 100).toFixed(0)} % while it is to ${name}`)
    }
  }
  assert.ok(walkers > 35)
})

test('from above one sees which side somebody is on, at every distance', () => {
  // What a camera high above sees: the highest face over each spot of a grid.
  for (const { id, far, mesh: { index }, mesh, at } of bodies) {
    if (GUESTS.has(id)) continue
    const step = .06, tops = new Map<number, [high: number, own: boolean]>(); let own = 0
    for (let k = 0; k < index.length; k += 3) {
      const [a, b, c] = [at[index[k]], at[index[k + 1]], at[index[k + 2]]], area = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]); if (Math.abs(area) < 1e-7) continue
      const kind = kindOf(mesh, index[k]), team = kind === TEAM || kind === CLOTH || kind === TONE
      for (let i = Math.ceil(Math.min(a[0], b[0], c[0]) / step); i <= Math.max(a[0], b[0], c[0]) / step; i++) for (let j = Math.ceil(Math.min(a[2], b[2], c[2]) / step); j <= Math.max(a[2], b[2], c[2]) / step; j++) {
        const x = i * step, z = j * step, u = ((b[0] - x) * (c[2] - z) - (b[2] - z) * (c[0] - x)) / area, v = ((c[0] - x) * (a[2] - z) - (c[2] - z) * (a[0] - x)) / area, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue
        const high = a[1] * u + b[1] * v + c[1] * w, key = i * 4096 + j, known = tops.get(key); if (!known || known[0] < high) tops.set(key, [high, team])
      }
    }
    for (const [, team] of tops.values()) if (team) own++
    assert.ok(own / tops.size > .055, `only ${(own / tops.size * 100).toFixed(1)} % of ${id} at distance ${far} have the colour of its side`)
  }
})

test('no colour is loud but the glands of the Swarm, and every soldier has a place for a commemorative paint', () => {
  const GLANDS = new Set([0xa4f03a, 0xe8ff9c, 0xdcff5a]), five = new Set(RACES.map(r => r.id as string))
  for (const { id, far, mesh } of bodies) {
    const race = UNITS.find(u => u.id === id)!.race; let dyed = 0
    for (let k = 0; k < mesh.color.length; k += 4) {
      const kind = kindOf(mesh, k / 4); if (mesh.normal[k + 3] & DYED) dyed++
      // These take their colour from the side.
      if (kind === TEAM || kind === CLOTH || kind === TONE) continue
      const [r, g, b] = [mesh.color[k], mesh.color[k + 1], mesh.color[k + 2]]; if (!loud(r, g, b)) continue
      assert.ok(race === 'swarm' && [...GLANDS].some(c => Math.hypot(r - (c >> 16), g - (c >> 8 & 255), b - (c & 255)) < 90), `${id} wears #${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`)
    }
    if (!far && five.has(race)) assert.ok(dyed > 8, `${id} has no place for paint`)
  }
})

// ---- buildings ------------------------------------------------------------------------------------------------------------
const kit = new Kit([...await Promise.all([...RACES.map(r => r.id), 'neutral' as const].map(libraryOf)), ...plinths()])
const HOUSES = RACES.flatMap(race => [{ race: race.id, look: race.core.look, levels: [1, 2, 3, 4, 5, 6] }, ...race.builds.map(b => ({ race: race.id, look: lookOf(b), levels: [1, 2, 3, 4] }))]), SHAPES = HOUSES.flatMap(({ race, look, levels }) => levels.map(level => ({ race, look, level, name: `${look} ${level}`, shape: kit.shape(look, level) })))
/** Joints that move without anybody's doing. */
const RESTLESS = new Set(['spin', 'gear', 'bob', 'pulse', 'scan', 'pump', 'sway', 'rotor'])
const count = <T>(s: Shape, of: (corner: number) => T) => { const all = new Map<T, number>(); for (let k = 0; k < s.index.length; k += 3) { const key = of(s.index[k]); all.set(key, (all.get(key) ?? 0) + 1) } return all }
/** Share of the whole surface for which something is true. */
function areaOf({ position: p, index }: Shape, of: (corner: number) => boolean) {
  let own = 0, all = 0
  for (let k = 0; k < index.length; k += 3) { const [a, b, c] = [index[k] * 3, index[k + 1] * 3, index[k + 2] * 3], u = [0, 1, 2].map(q => p[b + q] - p[a + q]), w = [0, 1, 2].map(q => p[c + q] - p[a + q]), size = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]); all += size; if (of(index[k])) own += size }
  return own / all
}

test('something moves and something is lit on every building at every level, and it wears the colour of its side', () => {
  assert.ok(SHAPES.length >= 5 * (6 + 4 * 12))
  for (const { name, shape: s } of SHAPES) {
    const many = s.position.length / 3
    assert.ok([s.position, s.normal, s.color, s.skin, s.pivot, s.chunk, s.rim!, s.index].every(finite), `${name} holds something that is no number`)
    assert.ok(s.index.every(k => k < many) && s.pivot.length === many * 3 && [s.normal, s.color, s.skin, s.chunk, s.rim!].every(list => list.length === many * 4), `${name} is incomplete`)
    const moves = count(s, k => JOINTS[s.skin[k * 4 + 2]]), lamps = count(s, k => s.color[k * 4 + 3] > 20), own = areaOf(s, k => s.skin[k * 4] > 60)
    assert.ok([...moves].some(([motion, n]) => RESTLESS.has(motion) && n >= 4), `${name}: nothing moves, only ${[...moves.keys()].join()}`)
    assert.ok((lamps.get(true) ?? 0) >= 4, `${name}: nothing is lit`); assert.ok(own > .03, `${name} hides its side: ${(own * 100).toFixed(1)} %`)
    assert.ok(s.index.length / 3 < 4200, `${name} has ${s.index.length / 3} triangles`)
  }
  // Whoever has paid for a higher level sees that it has grown.
  for (const { look, levels } of HOUSES) { const tall = levels.map(level => kit.shape(look, level).tall); assert.ok(tall.every((h, k) => !k || h >= tall[k - 1] - .2) && tall.at(-1)! > tall[0] * 1.3, `${look}: ${tall.map(h => h.toFixed(1)).join(' ')}`) }
})

test('no building is loud, and each people has a shield dome of its own', () => {
  for (const { name, shape: s } of SHAPES) for (let k = 0; k < s.color.length; k += 4) if (!s.skin[k]) assert.ok(!loud(s.color[k], s.color[k + 1], s.color[k + 2]), `${name} wears #${[0, 1, 2].map(q => s.color[k + q].toString(16).padStart(2, '0')).join('')}`)
  const domes = RACES.map(race => { const def = race.builds.find(b => b.role === 'dome')!, look = lookOf(def); assert.equal(look, 'aegis-' + race.id); assert.ok(kit.has(look)); const s = kit.shape(look, 3); return [...new Set(Array.from({ length: s.color.length / 4 }, (_, k) => s.color.slice(k * 4, k * 4 + 3).join()))].sort().join(' ') })
  assert.equal(new Set(domes).size, RACES.length); assert.equal(lookOf({ look: 'barracks', race: 'human' }), 'barracks')
})

test('what is shot off a building takes along what hangs on it', () => {
  // The rule of the shader: a piece that is small and not on the ground comes off, one after the other, as the number in its skin has it.
  const fract = (x: number) => x - Math.floor(x), luckOf = (id: number, seed: number) => fract(Math.sin((id * 1.7 + seed * 91) * 12.9898) * 43758.5453)
  for (const { name, shape: s } of SHAPES) {
    interface Piece { lo: number[]; hi: number[]; size: number; high: number; id: number; motion: string }
    const pieces = new Map<string, Piece>()
    for (let k = 0; k < s.position.length / 3; k++) {
      const key = [s.skin[k * 4 + 3], ...[0, 1, 2, 3].map(q => s.chunk[k * 4 + q].toFixed(3))].join(); let o = pieces.get(key); if (!o) pieces.set(key, o = { lo: [9e9, 9e9, 9e9], hi: [-9e9, -9e9, -9e9], size: s.chunk[k * 4 + 3], high: s.chunk[k * 4 + 1], id: s.skin[k * 4 + 3], motion: JOINTS[s.skin[k * 4 + 2]] })
      for (let q = 0; q < 3; q++) { o.lo[q] = Math.min(o.lo[q], s.position[k * 3 + q]); o.hi[q] = Math.max(o.hi[q], s.position[k * 3 + q]) }
    }
    const list = [...pieces.values()], touch = (a: Piece, b: Piece) => [0, 1, 2].every(q => a.lo[q] - .12 < b.hi[q] && a.hi[q] + .12 > b.lo[q])
    const standing = (left: Piece[]) => { const held = new Set(left.filter(o => o.lo[1] < .3 || o.high <= .5)), open = [...held]; for (const o of open) for (const next of left) if (!held.has(next) && touch(o, next)) { held.add(next); open.push(next) } return held }
    const whole = standing(list), hovers = new Set(list.filter(o => !whole.has(o)))
    for (const seed of [0, .37]) for (const wear of [.5, .7, .97]) {
      const left = list.filter(o => !(o.size * 1.12 < 2.6 && o.high > .5 && .37 + luckOf(o.id, seed) * .6 < wear)), held = standing(left), lost = left.filter(o => !held.has(o) && !hovers.has(o))
      assert.deepEqual(lost.map(o => `${o.motion} of ${o.size.toFixed(1)} m at ${o.high.toFixed(1)}`), [], `${name} at ${wear}: left in the air`)
    }
    // Whatever turns stays in one piece, it is never where it was drawn; there may be a second wheel on the same axle.
    const wheels = new Map<string, Set<number>>()
    for (let k = 0; k < s.position.length / 3; k++) { const motion = JOINTS[s.skin[k * 4 + 2]]; if (!['spin', 'gear', 'scan', 'rotor'].includes(motion)) continue; const at = motion + [0, 1, 2].map(q => s.pivot[k * 3 + q].toFixed(3)).join(), own = wheels.get(at) ?? new Set(); if (s.chunk[k * 4 + 3] * 1.12 < 2.6) own.add(s.skin[k * 4 + 3]); wheels.set(at, own) }
    for (const [at, own] of wheels) assert.ok(own.size <= 2, `${name}: ${at} comes off in ${own.size} parts`)
  }
})

// ---- in a battle ----------------------------------------------------------------------------------------------------------
test('bodies are put together one kind at a time, and drawing a battle leaves nothing behind', () => {
  const engine = new NullEngine({ renderWidth: 1440, renderHeight: 900, textureSize: 64, deterministicLockstep: false, lockstepMaxSteps: 4 }), scene = new Scene(engine), camera = new FreeCamera('eye', new Vector3(20, 40, 40), scene), sight = new Matrix()
  const battle = new Battle({ map: 'causeway', layout: 1, calm: true, sides: [{ race: 'human', core: 6, gold: 900, eco: 3 }, { race: 'swarm', core: 6, gold: 900, eco: 3 }] } as ConstructorParameters<typeof Battle>[0], 7), light = new Light(0)
  camera.setTarget(new Vector3(40, 0, 40)); camera.getViewMatrix(true).multiplyToRef(camera.getProjectionMatrix(), sight)
  const troops = new Troops(scene, light, battle, UNITS.map((_, k) => k), true), before = scene.meshes.length; let steps = 0; for (const _ of troops.fill()) steps++
  assert.ok(steps >= UNITS.length && scene.meshes.length > before, 'one step for each kind')
  const size = () => [scene.meshes.length, scene.materials.length, scene.textures.length, scene.geometries.length], born = size(), eye = camera.position
  for (let k = 0; k < 900; k++) { battle.step(); troops.draw(sight, eye, 1, 1 / 30, 1) }
  assert.ok(battle.crowd.top > 10, 'nobody came'); assert.deepEqual(size(), born)
  for (const mesh of troops.meshes) { const buffers = mesh.getVerticesDataKinds(); assert.ok(buffers.length > 4, mesh.name) }
  scene.dispose(); engine.dispose()
})
