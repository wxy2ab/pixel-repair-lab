import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { continueStory, startStory } from '../games/firefly-glen/story'
import { CHAPTERS } from '../src/web/minigames/firefly-glen/chapters'
import { act, costOf, createGlen, DAY, FEATURES, opens, revive, step, tellEntry, type Glen } from '../src/web/minigames/firefly-glen/glen'
import { CornerBook } from '../src/web/minigames/firefly-glen/CornerBook'
import { CORNERS } from '../src/web/minigames/firefly-glen/cornerStories'
import { canMend, finishCorner, remembered, validCorners, type Stamp } from '../src/web/minigames/firefly-glen/corners'
import { WishCard, type Desk } from '../src/web/minigames/firefly-glen/panels'
import { target } from '../src/web/minigames/firefly-glen/WishStroke'
import { LANDS, NODES, SLOTS } from '../src/web/minigames/firefly-glen/world'

const desk = (g: Glen, locale: 'zh' | 'en') => ({ g, locale, face: () => '' } as unknown as Desk)
const until = (g: Glen, ok: () => boolean, limit = DAY*4) => {
  for (let i = 0; i < limit && !ok(); i++) { step(g); g.events.length = 0 }
  assert.ok(ok(), 'No matching event in chapter '+g.chapter+' at '+g.t)
}

test('two optional stories per land, outside the decoration slots', () => {
  const g = startStory(1), choose = { type: 'corner', id: 'storyseat', side: 'a' } as const
  delete g.corners
  assert.equal(act(g, choose), false)
  g.corners = {}
  assert.equal(act(g, { ...choose, id: 'bath' }), false)
  assert.equal(act(g, choose), true)
  assert.equal(act(g, { ...choose, side: '' }), true)
  assert.deepEqual(g.corners.places, {})
  for (const land of LANDS) assert.equal(CORNERS.filter(c => c.land === land).length, 2)
  for (const c of CORNERS) {
    assert.ok(NODES[c.gate])
    assert.ok(SLOTS.every(p => Math.hypot(c.x-p.x,c.z-p.z) > 1.45), c.id)
  }
})

test('a promise made on one page can be built on the next, with no second payment', () => {
  const g = startStory(1), id = 'windpost'
  g.corners = {}
  const site = CORNERS.find(c => c.id === id)!
  assert.ok(act(g, { type:'corner', id, side:'a' }))
  const pay = () => act(g, { type:'cast', kind:site.a.need, x:site.x, z:site.z })
  const initial = g.glow
  g.glow = 0
  assert.ok(!pay())
  assert.ok(!g.corners.places?.[id].ready)
  g.glow = initial
  assert.ok(pay())
  // Stage a page turn during construction. This is a transfer test, not a playthrough.
  g.won = true
  const next = continueStory(g)
  const p = next.corners!.places![id]
  assert.ok(p.ready && !p.built)
  until(next, () => !!p.built)
  assert.equal(p.requested.chapter, 1)
  assert.equal(next.corners!.places![id].built?.chapter, 2)
  assert.equal(g.corners.places?.[id].built,undefined)
})

for (const side of ['a','b'] as const) test('route '+side+' in six lands waits for construction, survives a save, and gets real visitors', () => {
  const g = createGlen({ ...CHAPTERS[49].setup, chapter: 0, goals: [], extra: [], allow: undefined, plan: [], can: FEATURES, food: 900, glow: 120 })
  g.corners = {}
  for (const c of CORNERS) {
    assert.ok(opens(g,c.land))
    const id = c.id, kind = c[side].need
    assert.ok(act(g,{ type:'corner',id,side }))
    const light = g.glow, cost = costOf(g,kind)
    assert.ok(act(g,{ type:'cast',kind,x:c.x,z:c.z }), c.id+' '+kind)
    assert.equal(light-g.glow,cost)
    assert.equal(g.corners?.places?.[id]?.ready,true)
    assert.equal(g.corners?.places?.[id]?.built,undefined)
    assert.equal(act(g,{ type:'corner',id,side:'' }),false)
  }
  const loaded = revive(JSON.parse(JSON.stringify(g)))!
  const records = loaded.corners!.places!
  assert.ok(validCorners(loaded.corners))
  assert.equal(validCorners({ places: { ...records, bath: { ...records.bath, side:'x' } } }),false)
  assert.deepEqual(records,g.corners?.places)
  // Watch for up to one year. Busy seasons can put off a visit to the furthest isle.
  for (let i = 0; i < DAY*16 && CORNERS.some(c=>!records[c.id].echo); i++) { step(loaded); loaded.events.length = 0 }
  for (const c of CORNERS) {
    const p = records[c.id]
    assert.ok(p.built, 'nobody built '+c.id)
    assert.ok(p.echo && p.echo.day>p.built.day, 'nobody used '+c.id)
    const before = JSON.stringify(loaded)
    for (const locale of ['zh','en'] as const) {
      const markup = renderToStaticMarkup(createElement(CornerBook, { desk: desk(loaded,locale), id:c.id }))
      assert.ok(markup.includes(c.name[locale]))
      assert.doesNotMatch(markup,/undefined|\{[ab]\}/)
    }
    assert.equal(JSON.stringify(loaded),before)
  }
  assert.ok(validCorners(loaded.corners))
  for (const m of loaded.log.filter(m=>m.key.startsWith('corner:'))) assert.doesNotMatch(tellEntry(m, 'en'), /undefined|\{[ab]\}/)
  // Set up a parent/child relationship explicitly, without inventing one in the game.
  const p = records.storyseat, parent = remembered(loaded,p.built!)!
  const child = loaded.folk.find(f => f!==parent)!
  child.up = []
  assert.ok(!canMend(loaded,child,p))
  child.up = [parent.id]
  assert.ok(canMend(loaded,child,p))
  child.act = 'mend'; child.corner = 'storyseat'
  finishCorner(loaded,child)
  assert.equal(remembered(loaded,p.mended!),child)
  assert.ok(!canMend(loaded,child,p))
})

for (const [chapter, key] of [[5,'bench'], [7,'sunring'], [19,'starmap']] as const) test('chapter '+chapter+' keeps the actual participants after all three wishes', () => {
  const g = startStory(chapter)
  g.corners = {}
  for (let part=0;part<3;part++) {
    const current = () => g.wishes.find(q=>q.open && (q.story===key || q.dream===key) && q.part===part)
    until(g,()=>!!current())
    const w = current()!
    for (const locale of ['zh','en'] as const) {
      const markup=renderToStaticMarkup(createElement(WishCard,{ desk:desk(g,locale), w }))
      assert.match(markup,/data-stroke/)
    }
    assert.ok(act(g,{type:'cast',kind:w.needs[0],...target(w)}))
    assert.ok(!g.wishes.includes(w))
    if (key === 'bench') {
      const couple = g.folk.filter(f=>[w.who, w.other].includes(f.id))
      until(g,()=>couple.every(f=>!f.way.length && !!f.sit), 200)
      const [a,b] = couple
      assert.ok(Math.abs(Math.abs(a.z-b.z)-[2.88,.84,.70][part])<.01)
      if (part === 1) assert.ok(couple.every(f=>f.held==='orange'))
    }
    if (part===2) {
      const record: Stamp = key==='starmap' ? g.corners.chart! : g.corners[key]![0]
      assert.equal(remembered(g,record)?.id,w.who)
      assert.equal(record.chapter,chapter)
      assert.ok(validCorners(g.corners))
    }
  }
})
