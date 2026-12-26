// The page for working on what tasks and rewards put on the battlefield, in the picture of the real battle. Everything is said in the
// address, and the rows at the top change it:
//   map=glacier layout=0 race=human foe=swarm level=3   the battle
//   things=all | relay,echo:2 | 0                        what stands there, the number is the form; own=1 puts it up as buildings with strength
//   state=active | row, share=.6 | row, kind=…, gap=9    how it stands; `row` gives every row or column its own
//   then=done when=1.5                                  how they stand from then on
//   own=1 raze=1.5                                       buildings of a task, knocked down after so many seconds
//   units=1 lost=1.5 halt=.2                             the three on their way, after how many seconds they fall, and when everything stops where it is
//   crowd=400                                            so many soldiers in the middle
//   wear=dawn | human … | k0 … k8 | banner:sun:#c08040,…  what the player wears; projected=1 makes the others old orders
//   hurt=.6                                              all buildings have been shot at, and so much is left of the core
//   sweep=1.4                                            when the own radar begins a round
//   eye=1.6,12,14,30                                     a camera beside it: height, metres from top to bottom, degrees down and around
//   mission=76 time=41 act=light:0@40,… at=ship0        a real task, played by the aide up to this second, with orders given on the way, and which of its spots to look at
//   x=98 y=66 zoom=3 view=follow quality=2 tall=1 run=4  the picture, and how many seconds pass before it stands still (stop=1)
import { raceById, UNITS } from '../../../src/web/minigames/interstellar-defense/content'
import { Battle, STEP } from '../../../src/web/minigames/interstellar-defense/engine'
import { REWARDS } from '../../../src/web/minigames/interstellar-defense/honours/rewards'
import { SHAPES, type Slot } from '../../../src/web/minigames/interstellar-defense/honours/types'
import type { View } from '../../../src/web/minigames/interstellar-defense/lens'
import { MAPS } from '../../../src/web/minigames/interstellar-defense/maps'
import { MAP_SIZE, Minimap } from '../../../src/web/minigames/interstellar-defense/minimap'
import type { Spot } from '../../../src/web/minigames/interstellar-defense/missions/kit'
import type { Look, Regalia } from '../../../src/web/minigames/interstellar-defense/scene/regalia'
import type { Quality } from '../../../src/web/minigames/interstellar-defense/scene/stage'
import { FORMS } from '../../../src/web/minigames/interstellar-defense/scene/things'
import { BattleView } from '../../../src/web/minigames/interstellar-defense/scene/view'
import { Session } from '../../../src/web/minigames/interstellar-defense/session'
import { planOf } from '../../../src/web/minigames/interstellar-defense/tasks'
import { THINGS, type ThingId } from '../../../src/web/minigames/interstellar-defense/things'
import { t, type RaceId } from '../../../src/web/minigames/interstellar-defense/types'

const ask = new URLSearchParams(location.search), num = (key: string, other: number) => ask.has(key) ? Number(ask.get(key)) : other, word = (key: string, other: string) => ask.get(key) ?? other
/** One set for each people out of what they can really earn, one for all, and `k0` … `k8` for one shape after the other. */
const SETS: Record<string, Regalia> = {}
const firsts = (race: RaceId | undefined, n = 0) => (['banner', 'halo', 'lamp', 'sweep', 'paint'] as const).map(slot => { const all = REWARDS.filter(o => o.slot === slot && o.race === race); return [slot, all[Math.min(n, all.length - 1)]?.look] as const })
for (const race of ['human', 'swarm', 'radiant', 'dark', 'meteor'] as const) SETS[race] = Object.fromEntries([...firsts(undefined, race.length), ...firsts(race)].filter(([, look]) => look))
SETS.dawn = Object.fromEntries(firsts(undefined).filter(([, look]) => look))
for (let k = 0; k < 9; k++) SETS['k' + k] = Object.fromEntries((['banner', 'halo', 'lamp', 'sweep'] as const).map(slot => { const shape = SHAPES[slot][k % SHAPES[slot].length]; return [slot, REWARDS.find(o => o.slot === slot && o.look.shape === shape)!.look] }))
function wearing(text: string): Regalia | undefined {
  if (!text || text === '0') return
  if (SETS[text]) return SETS[text]
  const all: Record<string, Look> = {}
  for (const part of text.split(',')) { const [slot, shape, color, second] = part.split(':'); if (slot in SHAPES) all[slot as Slot] = { shape, color: color ?? '#d8c08a', second } }
  return all as Regalia
}
const STATES = ['idle', 'active', 'done', 'lost'] as const, KINDS = ['guard', 'target', 'take', 'way', 'danger', 'lamp'] as const
const race = word('race', 'human') as RaceId, foe = word('foe', 'swarm') as RaceId, side = 0, level = num('level', 3)

// A real task is played as fast as the machine can do it, up to the second one wants to see.
const mission = num('mission', 0), session = mission ? new Session(planOf(mission, num('seed', 1), { base: true, sites: true, tactics: true, crews: true }), 'page') : null
const orders = word('act', '').split(',').filter(Boolean).map(text => { const [what, at] = text.split('@'), [act, a, b] = what.split(':'); return { at: Number(at), o: { k: 'mission' as const, act, ...(a ? { a: Number(a) } : {}), ...(b ? { b: Number(b) } : {}) } } })
const further = () => { if (!session || session.over) return; while (orders.length && orders[0].at <= session.battle.time) session.give(orders.shift()!.o); session.step() }
if (session) while (session.battle.time < num('time', 30) && !session.over) further()
const battle = session?.battle ?? new Battle({ map: word('map', 'causeway'), layout: num('layout', 0), calm: true, sides: [{ race, gold: 900, eco: 1, core: level, ready: num('base', 1) ? [{ role: 'line', level: 2 }, { role: 'rapid', level: 2 }, { role: 'radar', level: 1 }] : [] }, { race: foe, gold: 900, eco: 1, core: level }] }, num('seed', 7))
const { field, crowd } = battle, [mx, my] = field.at(.5), [ax, ay] = field.ahead[0]
/** Somewhere off the way, so that nobody marches through the exhibition. */
const cx = num('x', mx), cy = num('y', my), spots: Spot[] = []
const wanted = word('things', mission ? '0' : 'all'), list = wanted === '0' ? [] : wanted === 'all' ? Object.keys(THINGS).flatMap(id => Array.from({ length: num('forms', 0) ? FORMS[id as ThingId] ?? 1 : 1 }, (_, k) => ({ id: id as ThingId, form: k + 1 }))) : wanted.split(',').map(s => { const [id, form = '1'] = s.split(':'); return { id: id as ThingId, form: Number(form) } })
const cols = num('cols', Math.max(1, Math.ceil(Math.sqrt(list.length * 1.7)))), gap = num('gap', 10), rows = Math.ceil(list.length / cols)
list.forEach(({ id, form }, k) => {
  const col = k % cols, row = Math.floor(k / cols), of = (key: string, many: number) => (word(key, '') === 'row' ? row : word(key, '') === 'col' ? col : k) % many, x = cx + (col - (cols - 1) / 2) * gap, y = cy + (row - (rows - 1) / 2) * gap * .92
  const state = STATES.includes(word('state', 'active') as 'idle') ? word('state', 'active') as 'idle' : STATES[of('state', 4)], kind = KINDS.includes(word('kind', '') as 'guard') ? word('kind', '') as 'guard' : KINDS[of('kind', 6)], share = isNaN(num('share', .6)) ? of('share', 5) / 4 : num('share', .6), { name, r } = THINGS[id]
  const struct = num('own', 0) ? battle.erect(num('own', 0) === 1 ? 0 : 1, id, x, y, r, 1000, { hp: Math.max(1, 1000 * share) }) : undefined
  spots.push({ key: id + form + '-' + k, x, y, r: num('ring', r), kind, name, state, ...(num('share', .6) < 0 ? {} : { share }), ...(struct ? { struct: struct.id, form } : { look: id, form }), ...(num('ready', 0) ? { act: { act: 'open', name: t('打开', 'Open'), ready: true } } : {}) })
})
// A line across the road, and spots without anything standing there.
if (num('line', 0)) { const [ox, oy] = field.at(.47), [px, py] = field.at(.53); spots.push({ key: 'line', x: mx, y: my, r: field.half[0], kind: 'danger', name: t('警戒线', 'The line'), line: Math.atan2(oy - py, ox - px) }) }
if (num('glyphs', 0)) ['circle', 'triangle', 'square'].forEach((glyph, k) => spots.push({ key: glyph, x: cx + (k - 1) * 9, y: cy + 12, r: 2.6, look: 'echo', glyph, kind: k ? 'take' : 'lamp', state: STATES[2 - k], name: t(glyph, glyph) }))
const moving: number[] = []
if (num('units', 0)) for (const owner of [0, 1] as const) (['shuttle', 'ferry', 'child', 'child'] as const).forEach((unit, k) => {
  const i = crowd.spawn(unit, owner, cx + (k - 1.5) * 7.5, cy + (owner ? 4 : -4)); if (i < 0) return
  moving.push(i); spots.push({ key: 'body' + i, x: crowd.x[i], y: crowd.y[i], r: 2.2, kind: owner ? 'target' : 'guard', name: t('车', 'Bus'), body: i, share: 1 })
})
const soldiers = num('crowd', 0)
for (let k = 0; k < soldiers; k++) {
  const owner = (k % 2) as 0 | 1, own = raceById.get(owner ? foe : race)!.units.filter(u => !u.giant || k % 24 < 2), u = own[(k >> 1) % own.length], row = Math.floor(k / 2 / 14), file = k / 2 % 14 - 6.5, away = 8 + row * 2.4, s = owner ? 1 : -1
  crowd.spawn(UNITS.findIndex(o => o.id === u.id), owner, mx + ax * away * s - ay * file * 1.9, my + ay * away * s + ax * file * 1.9)
}

// ---- the page --------------------------------------------------------------------------------
const canvas = document.createElement('canvas'), small = document.createElement('canvas'), bar = document.createElement('div'), told = document.createElement('div')
document.body.replaceChildren(canvas, small, bar, told); document.body.style.cssText = 'margin:0;background:#070a15;overflow:hidden'
canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; small.width = MAP_SIZE[0]; small.height = MAP_SIZE[1]; small.style.cssText = `position:absolute;right:8px;bottom:8px;border-radius:6px;background:#0b0e18;width:${MAP_SIZE[0] / 1.5}px`
bar.style.cssText = 'position:absolute;left:8px;top:8px;right:8px;display:flex;flex-wrap:wrap;gap:6px;font:12px system-ui'; told.style.cssText = 'position:absolute;left:8px;bottom:8px;font:12px ui-monospace,monospace;color:#cfd8ea;white-space:pre'
const pick = (key: string, options: readonly string[], other: string) => {
  // A real task brings its own battle with it.
  if (mission && !['wear', 'quality', 'zoom'].includes(key)) return
  const box = document.createElement('select'); box.title = key; box.style.cssText = 'background:#141a2a;color:#e8eefb;border:1px solid #33405e;border-radius:6px;padding:4px 6px'
  for (const o of options) box.append(new Option(`${key} · ${o}`, o)); box.value = word(key, other); box.onchange = () => { ask.set(key, box.value); location.search = ask.toString() }; bar.append(box)
}
const races = ['human', 'swarm', 'radiant', 'dark', 'meteor']
pick('map', MAPS.map(m => m.id), 'causeway'); pick('things', ['all', '0', ...Object.keys(THINGS)], 'all'); pick('state', ['row', ...STATES], 'active'); pick('share', ['row', '-1', '0', '.3', '.6', '1'], '.6'); pick('kind', ['each', ...KINDS], 'each'); pick('own', ['0', '1', '2'], '0'); pick('ready', ['0', '1'], '0')
pick('units', ['0', '1'], '0'); pick('crowd', ['0', '80', '400', '800'], '0'); pick('wear', ['0', ...Object.keys(SETS)], '0'); pick('projected', ['0', '1'], '0'); pick('race', races, 'human'); pick('foe', races, 'swarm'); pick('quality', ['0', '1', '2', '3'], '2'); pick('zoom', ['1', '2.4', '3', '5', '8', '11'], '2.4')
if (num('plain', 0)) { bar.remove(); small.remove(); told.remove() }

const view = await BattleView.open(canvas, battle, side, num('quality', 2) as Quality, !!num('calm', 0), undefined, { regalia: wearing(word('wear', '')), projected: !!num('projected', mission > 75 ? 1 : 0) }), map = new Minimap(battle, side), bare = !!num('bare', 0)
const size = () => view.resize(canvas.clientWidth, canvas.clientHeight, { top: num('plain', 0) ? 0 : 40, right: 0, bottom: 0, left: 0 })
size(); addEventListener('resize', size)
const where = word('at', ''), found = session?.mission?.spots().find(o => o.key === where), [hx, hy] = found ? [found.x, found.y] : where === 'core' ? [battle.sides[0].core.x, battle.sides[0].core.y] : where === 'foe' ? [battle.sides[1].core.x, battle.sides[1].core.y] : [cx, cy]
view.lookAt(hx + num('dx', 0), hy + num('dy', 0), num('zoom', list.length > 6 || soldiers ? 2.4 : 5)); if (ask.has('view')) view.look(word('view', 'chief') as View)
// A camera of one's own, to look at things from beside them.
if (ask.has('eye')) { const [high, span, pitch, yaw, fov = 40] = word('eye', '').split(',').map(Number), rad = Math.PI / 180; view.pilot.film = () => ({ x: hx + num('dx', 0), y: hy + num('dy', 0), high, span, pitch: pitch * rad, yaw: yaw * rad, roll: 0, fov: fov * rad }) }
// What the great gate costs: the same picture without it.
if (!num('gate', 1)) { const { far } = view as unknown as { far: { tick(): void; gate: { setEnabled(on: boolean): void } } }; far.gate.setEnabled(false); far.tick = () => {} }
// Buildings that have been shot at: how much of each of them is left.
if (num('hurt', 0)) battle.structs.forEach((s, k) => { s.hp = s.max * num('hurt', 1) * [1, .6, .8, .4][k % 4] })
const strength = () => new Map(battle.structs.map(o => [o.id, o.hp / o.max]))
if (!bare) { view.show(session?.mission?.spots() ?? spots); view.settle() }
/** For scripts: everything on the page, and the times of the last frames. */
const page = { battle, view, session, spots, frames: [] as number[], drawn: 0, still: false }
Object.assign(window, { page })
let last = performance.now(), acc = 0, time = 0, told_ = 0; const run = num('run', 3), lost = num('lost', 0), stop = !!num('stop', 0), rate = num('rate', 1), halt = num('halt', 0), radar = num('sweep', 0), then = word('then', '') as Spot['state'] | '', when = num('when', 1.5), raze = num('raze', 0)
const loop = (now: number) => {
  const real = stop ? 1 / 30 : Math.min(.4, (now - last) / 1000); page.frames.push(now - last); if (page.frames.length > 600) page.frames.shift(); last = now
  if (!page.still) { time += real * rate; acc += real * rate }
  let steps = 0; const before = time - real * rate
  if (radar && time > radar && before <= radar) { const { core } = battle.sides[side]; battle.note('sweep', core.x, core.y, side) }
  // Knocked down for real; from then on the task speaks of what is left of it.
  if (raze && time > raze && before <= raze) for (const { struct, x, y } of spots) if (struct !== undefined) battle.plunge(x, y, 1, 0, 1e9, 1, 'test', 0)
  for (; acc >= STEP; acc -= STEP) { if (!halt || time < halt) if (session) further(); else battle.step(); view.stepped(); steps++; if (lost && time > lost && before <= lost && steps === 1) for (const i of moving) crowd.strike(i, 1e6, 0, 0, 1 - crowd.side[i], -1, 1, 0) }
  if (steps) { battle.fx.length = 0; view.settle() }
  if (!bare && now - told_ > 120) { told_ = now; const now_ = strength(); view.show(session?.mission?.spots() ?? spots.map(o => then && time > when && !o.body ? { ...o, state: then } : o).map(o => o.struct !== undefined ? now_.has(o.struct) ? { ...o, share: now_.get(o.struct)! } : { ...o, struct: undefined, look: o.key.split(/\d/)[0] as ThingId, state: 'lost' as const } : o.body === undefined ? o : { ...o, x: crowd.x[o.body], y: crowd.y[o.body], state: crowd.alive[o.body] === 1 ? 'active' : 'lost' })); map.draw(small, view); const { frames } = page, mean = frames.reduce((a, b) => a + b, 0) / frames.length; told.textContent = `${mean.toFixed(1)} ms   zoom ${view.zoomed.toFixed(1)}   ${JSON.stringify(view.state.seen)}` }
  view.frame(page.still ? 0 : real * rate, real, acc / STEP); page.drawn++
  // Shaders come when they are ready: the picture waits for the last of them, and then some.
  if (!view.stage.scene.isReady()) page.drawn = 0
  if (stop && time >= run) { page.still = true; if (page.drawn > 20) Object.assign(window, { done: true }) }
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)

let held: [number, number] | null = null
canvas.onpointerdown = e => { held = [e.clientX, e.clientY] }; addEventListener('pointerup', () => { held = null }); canvas.onpointermove = e => { if (held) { view.pan(e.clientX - held[0], e.clientY - held[1]); held = [e.clientX, e.clientY] } }
canvas.onclick = e => { const spot = view.spotAt(e.offsetX, e.offsetY); if (spot) console.log('sign of ' + spot.key) }
canvas.addEventListener('wheel', e => { e.preventDefault(); view.zoomBy(Math.exp(-e.deltaY * .0016), e.offsetX, e.offsetY) }, { passive: false })
