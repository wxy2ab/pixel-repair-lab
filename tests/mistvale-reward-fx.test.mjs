import assert from 'node:assert/strict'
import test from 'node:test'
import { offline } from './mistvale-browser.mjs'

// Capture one sample per vignette, not one per frame. Keep the real canvas
// renderer and the real turn engine, including the fast-playback path.
async function battlefield(t, reduced = false) {
  const page = await offline(t, true)
  if (!page) return
  if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.evaluate(reduced => {
    if (reduced) document.documentElement.lang = 'en'
    const b = MV.board
    window.playReward = async (before, action) => {
      const after = structuredClone(before)
      const events = MV.act(after, action)
      if (!events || !MV.valid(after)) throw Error('Illegal scenario step ' + JSON.stringify(action))
      const saved = JSON.stringify([before, after, events])
      const frames = [], seen = new Set()
      const draw = MV.rewardFX.draw
      MV.rewardFX.draw = (c, effect) => {
        draw(c, effect)
        if (seen.has(effect)) return
        seen.add(effect)
        const { reward, point, count, item, side, still } = effect
        const { label, detail, theme } = b.effects.at(-1)
        frames.push({ reward, point, count, item, side, still, label, detail, theme })
      }
      try {
        await b.animate(before, after, events, true, reduced ? 'Miss' : '闪避')
      } finally {
        MV.rewardFX.draw = draw
      }
      if (b.effect || b.s !== after || saved !== JSON.stringify([before, after, events]))
        throw Error('Playback altered a snapshot or failed to return to the settled state')
      return { after, events, frames }
    }
  }, reduced)
  return page
}

test('a promoted lord collects a prism, assembles the map, recruits its guardian and receives the relic', async t => {
  const page = await battlefield(t)
  if (!page) return
  const result = await page.evaluate(async () => {
    let s = MV.newGame(0, 2026, [{ type: 'leader', branch: 1, xp: 0 }])
    const frames = []
    async function step(action) {
      const played = await playReward(s, action)
      frames.push(...played.frames)
      s = played.after
    }
    const move = (id, x, y) => step({ kind: 'move', id, x, y })
    await move(1, 6, 6)
    await step({ kind: 'equip', id: 1, item: 'prism' })
    await move(3, 4, 3)
    await move(2, 6, 7)
    await move(4, 5, 5)
    await step({ kind: 'end' })
    await step({ kind: 'end' })
    await move(1, 6, 5)
    const ready = MV.wildInfo(s, 0, 1).tamed
    await step({ kind: 'encounter', id: 1, den: 0 })
    return {
      frames, ready, relic: s.bag.crown, opened: s.opened, guardian: s.wild[0].phase,
      chest: MV.center(6, 4), pieces: MV.fragments(s),
    }
  })
  const { frames } = result
  assert.ok(result.ready && result.opened)
  assert.equal(result.guardian, 'bound')
  assert.equal(result.pieces, 3)
  assert.equal(result.relic, 1)
  assert.deepEqual(frames.map(f => f.reward), ['treasure', 'fragment', 'fragment', 'fragment', 'bond', 'treasure'])
  assert.deepEqual(frames.slice(1, 4).map(f => f.count), [1, 2, 3])
  for (const f of frames.slice(1, 4)) assert.ok(f.label.endsWith(f.count + '/3'))
  assert.match(frames[3].detail, /已拼合/)
  assert.match(frames[4].detail, /收服成功/)
  assert.equal(frames[5].label, '万军王冠')
  assert.deepEqual(frames.filter(f => f.reward === 'treasure').map(f => f.item), ['prism', 'crown'])
  // The relic is on the guardian's hex, not on the envoy one hex away.
  for (const f of frames.slice(-2)) assert.deepEqual(f.point, result.chest)
  assert.ok(frames.every(f => !f.still))
})

test('one ranged victory can complete the map and open a previously cleared chest on a different hex', async t => {
  const page = await battlefield(t)
  if (!page) return
  const result = await page.evaluate(async () => {
    const s = MV.oldFord(1, 2026), map = MV.mapOf(s)
    const scroll = MV.guardTargets(s).find(p => p.kind === 'fragment' && !p.z)
    const { x, y, z } = map.treasure
    const lord = s.units.find(u => !u.side && u.type === 'leader')
    const den = s.wild.length
    MV.setWards(s, [{ kind: 'fragment', x: scroll.x, y: scroll.y, z: 0, type: 'stormrook', terms: { hp: 100 } }])
    s.taken = map.loot.flatMap((p, i) => p.item === 'fragment' && p.z ? [i] : [])
    s.wild[0] = { phase: 'fallen', hp: 0 }
    s.wild[den] = { phase: 'angry', hp: 1 }
    Object.assign(lord, { x, y, z })
    if (!MV.valid(s) || s.opened || MV.fragments(s) !== 2) throw Error('Invalid treasure setup')
    const { after, frames } = await playReward(s, { kind: 'encounter', id: lord.id, den, attack: 1 })
    return {
      opened: after.opened, order: frames.map(f => f.reward), count: frames[0].count,
      points: frames.map(f => f.point), locations: [MV.center(scroll.x, scroll.y), MV.center(x, y)],
    }
  })
  assert.ok(result.opened)
  assert.deepEqual(result.order, ['fragment', 'treasure'])
  assert.equal(result.count, 3)
  assert.deepEqual(result.points, result.locations)
})

test('village defenses deny a fatal capture, and only a surviving attacker can plant a flag', async t => {
  const page = await battlefield(t, true)
  if (!page) return
  const result = await page.evaluate(async () => {
    const move = (id, x, y) => ({ kind: 'move', id, x, y })
    const end = { kind: 'end' }
    const { after: s, frames } = await playReward(MV.newGame(0, 2026), move(3, 4, 2))
    const fort = { kind: 'economy', op: 'fortify', type: 'village', x: 4, y: 2, z: 0, level: 1 }
    for (const action of [fort, end, move(7, 5, 2), end, move(3, 3, 3), end]) {
      if (!MV.act(s, action)) throw Error('Failed to set up the watchtower')
    }
    const wounded = structuredClone(s)
    wounded.units.find(u => u.id === 7).hp = 3
    const raid = async before => {
      const { after, events, frames } = await playReward(before, move(7, 4, 2))
      return {
        repelled: events.find(e => e.kind === 'defense').failed,
        owner: after.villages[MV.villageKey(fort)], effects: frames.map(f => [f.reward, f.theme]),
        level: MV.fortLevel(after, fort), survived: after.units.some(u => u.id === 7),
      }
    }
    return { frames, failed: await raid(wounded), won: await raid(s) }
  })
  assert.deepEqual(result.frames.map(f => [f.reward, f.side, f.still]), [['outpost', 0, true]])
  assert.match(result.frames[0].detail, /gold\/round/)
  assert.deepEqual(result.failed, { repelled: true, owner: 0, effects: [], level: 1, survived: false })
  assert.deepEqual(result.won, {
    repelled: false, owner: 1, effects: [['outpost', 'contested']], level: 0, survived: true,
  })
})

test('taking a mill, a source or a domain differs from entering an enemy keep, and mist hides captures', async t => {
  const page = await battlefield(t)
  if (!page) return
  const result = await page.evaluate(async () => {
    const move = (id, x, y) => ({ kind: 'move', id, x, y })
    const end = { kind: 'end' }
    const initial = (...actions) => {
      const s = MV.newGame(0, 2026)
      for (const a of actions) if (!MV.act(s, a)) throw Error('Invalid opening ' + JSON.stringify(a))
      return s
    }
    const approach = initial(move(3, 8, 2), end, { kind: 'economy', op: 'build', type: 'mill' },
      move(5, 13, 3), move(7, 10, 5), end)
    const rewards = async (s, a) => {
      const { frames, events } = await playReward(s, a)
      if (events.some(e => e.kind === 'city')) throw Error('Unexpected city occupation')
      return frames.map(f => f.reward)
    }
    const mill = await rewards(approach, move(3, 10, 4))
    const wall = await rewards(approach, move(3, 11, 3))
    const city = await playReward(approach, move(3, 12, 3))
    const occupations = city.events.filter(e => e.kind === 'city')
    if (!MV.act(city.after, end)) throw Error('Enemy turn could not start')
    const invaded = MV.economy.invaded(city.after, MV.economy.keep(city.after, 1))
    const home = await rewards(initial(move(1, 1, 5)), move(3, 2, 6))
    const node = await rewards(initial(), move(2, 5, 6))
    const cache = await rewards(initial(), move(3, 1, 2))
    const angry = await playReward(initial(move(2, 6, 5)), { kind: 'encounter', id: 2, den: 0 })
    const s = MV.createExpedition({ seed: 317, mode: 'war', size: 2, race: 0, sides: 2,
      richness: 3, frontier: 'all', fog: 'all' })
    const domain = await rewards(s, move(2, 21, 9))
    MV.act(s, end)
    const hidden = await playReward(s, move(7, 4, 2))
    return {
      mill, wall, city: city.frames.map(f => f.reward), invaded, home, node, cache, domain,
      occupied: occupations.map(({ side, home, x, y }) => [side, home, x, y]),
      pact: [angry.after.wild[0].phase, angry.frames.length],
      concealed: [hidden.events.some(e => e.kind === 'capture'), hidden.frames.length],
    }
  })
  assert.deepEqual(result, {
    mill: ['outpost'], wall: [], city: ['city'], occupied: [[0, 1, 12, 3]], invaded: true, home: [],
    node: ['outpost'], cache: ['treasure'], domain: ['outpost'],
    pact: ['angry', 0], concealed: [true, 0],
  })
})
