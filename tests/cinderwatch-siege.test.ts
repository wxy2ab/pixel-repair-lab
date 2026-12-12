import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../public/minigames/cinderwatch/game/64-siege.js', import.meta.url), 'utf8')
const commander = readFileSync(new URL('../public/minigames/cinderwatch/game/65-commander.js', import.meta.url), 'utf8')

function tower(x: number) {
  const pad = { tower: null as object | null }
  const t = {
    x, y: 0, z: 0, alive: true, state: 'active', stun: 0, mounts: { top: 3 }, pad,
    sell() { this.alive = false; this.pad.tower = null },
  }
  pad.tower = t
  return t
}

function battle(type: string, level = 6, k = 5) {
  const enemy = { type, def: { name: type }, hp: 1000, x: 0, y: 0, z: 0, hitH: 1, vis: true, dying: 0 }
  const target = tower(2), other = tower(5)
  const G = { t: 1, phase: 'play', paused: false, gold: 100, level, k, towers: [other, target], mons: [enemy] }
  const settings = { zh: false }
  const noop = () => {}
  const UI = { ping: noop, playerActive: () => true, banner: noop, goldShown: 100 }
  const FX = { add: [], alpha: [], segs: [] }
  const siege = runInNewContext(source + '\nSiege', {
    G, UI, FX, lightFlash: noop, sfx: noop, bossType: () => type,
    CinderText: { zh: () => settings.zh, label: (name: string) => name },
    dist2: (x: number, z: number, a: number, b: number) => (x - a) ** 2 + (z - b) ** 2,
  })
  siege.update(.05)
  return { siege, G, target, other, enemy, settings, UI, FX }
}

test('siege spells start on later maps and only eligible waves can target a nearby active tower', () => {
  for (const [type, level, wave] of [['king', 1, 5], ['ogre', 2, 5], ['necro', 3, 4],
    ['golem', 4, 4], ['golem', 6, 2], ['golem', 6, 5], ['queen', 9, 5]] as const) {
    const { siege, target } = battle(type, level, wave)
    assert.equal(siege.service(target), null)
    assert.equal(siege.brief(), '')
  }
  const { siege, G, enemy, target, other } = battle('necro', 4, 2)
  G.k = 3
  enemy.x = 20
  siege.update(.05)
  assert.equal(siege.service(other), null)
  enemy.x = 0
  target.state = 'build'
  siege.update(.05)
  assert.equal(siege.service(other).threat, 'freeze')
  assert.equal(siege.service(target), null)
  enemy.hp = 0
  enemy.dying = 1
  assert.equal(siege.repair(other, true), false)
  siege.update(5)
  assert.equal(siege.disabled(other), false)
  G.mons.push({ ...enemy, hp: 1000, dying: 0 })
  siege.update(.05)
  assert.equal(siege.service(other), null)
  G.k++
  siege.update(.05)
  assert.equal(siege.service(other).kind, 'ward')
})

test('the freeze clock respects pause and expires naturally or can be thawed early', () => {
  const { siege, G, target, FX, settings } = battle('king', 2)
  assert.match(siege.brief(), /5s/)
  assert.match(siege.label(target), /4s/)
  G.paused = true
  siege.update(5)
  assert.equal(siege.service(target).left, 4)
  G.paused = false
  siege.update(.5)
  assert.ok(FX.segs.length && FX.add.length)
  assert.equal(siege.disabled(target), false)
  siege.update(3.5)
  assert.equal(siege.disabled(target), true)
  settings.zh = true
  assert.match(siege.label(target), /冰封/)
  assert.equal(siege.service(target).label, '解冻')
  siege.update(4.95)
  assert.equal(siege.disabled(target), true)
  siege.update(.05)
  assert.equal(siege.label(target), '')
  assert.equal(siege.disabled(target), false)
  siege.reset()
  siege.update(.05)
  siege.update(4)
  target.stun = 1.8
  siege.update(.25)
  assert.equal(target.stun, 1.8) // The original area effect is ticked by Tower.update only.
  assert.ok(siege.repair(target, false))
  assert.equal(G.gold, 86)
  assert.equal(siege.disabled(target), false)
  assert.equal(target.stun, 0)
})

test('damage halves speed through upgrades until the tower is repaired exactly once', () => {
  const { siege, G, target, FX, UI } = battle('golem', 5, 3)
  assert.equal(siege.speed(target), 1)
  assert.equal(siege.service(target).threat, 'damage')
  target.state = 'upgrade'
  siege.update(4)
  target.state = 'active'
  siege.update(60)
  assert.ok(FX.alpha.length)
  assert.equal(siege.speed(target), .5)
  assert.equal(siege.service(target).kind, 'repair')
  G.gold = 27
  assert.equal(siege.repair(target, false), false)
  assert.equal(G.gold, 27)
  G.gold = 100
  assert.ok(siege.repair(target, true))
  assert.equal(siege.speed(target), 1)
  assert.equal(siege.repair(target, true), false)
  assert.equal(G.gold, 72)
  assert.equal(UI.goldShown, 72)
})

test('demolition frees the marked site without a refund and a ward cancels the same spell for AI or player', () => {
  const { siege, G, target, other } = battle('colossus')
  assert.equal(siege.service(target).threat, 'destroy')
  assert.equal(siege.service(other), null)
  siege.update(5.95)
  assert.equal(target.alive, true)
  siege.update(.05)
  assert.equal(target.alive, false)
  assert.equal(target.pad.tower, null)
  assert.deepEqual(G.towers, [other])
  assert.equal(G.gold, 100)
  assert.equal(siege.repair(target, true), false)
  for (const manual of [false, true]) {
    const arena = battle('ogre')
    assert.ok(arena.siege.repair(arena.target, manual))
    assert.equal(arena.G.gold, 75)
    arena.siege.update(7)
    assert.equal(arena.target.alive, true)
    assert.equal(arena.siege.label(arena.target), '')
  }
})

test('selling a marked tower or ending a battle cancels the threat without charging its replacement', () => {
  const { siege, G, target } = battle('colossus')
  target.sell()
  G.towers.pop()
  const replacement = tower(2)
  replacement.pad = target.pad
  replacement.pad.tower = replacement
  G.towers.push(replacement)
  siege.update(7)
  assert.equal(siege.label(replacement), '')
  assert.equal(replacement.alive, true)
  siege.reset()
  siege.update(.05)
  G.phase = 'clear'
  assert.equal(siege.repair(replacement, true), false)
  siege.update(8)
  assert.equal(replacement.alive, true)
  assert.equal(G.gold, 100)
})

test('the commander pays to stop demolition first, then repairs damage, and can thaw a frozen tower', () => {
  const aiFor = ({ siege, G, UI }: ReturnType<typeof battle>) =>
    runInNewContext(commander + '\nAI', { G, UI, Siege: siege, WatchSkills: { cooldown: () => 30 } })
  const arena = battle('golem', 6, 4)
  const { siege, G, target, other, UI } = arena
  siege.update(4)
  G.k = 5
  G.mons[0].type = 'colossus'
  siege.update(.05)
  assert.equal(siege.service(target).kind, 'repair')
  assert.equal(siege.service(other).threat, 'destroy')
  const ai = aiFor(arena)
  ai.tick(.5) // The player is still in command.
  assert.equal(G.gold, 100)
  UI.playerActive = () => false
  ai.tick(.5)
  assert.equal(G.gold, 75)
  assert.equal(siege.service(other), null)
  assert.equal(siege.speed(target), .5)
  ai.tick(.5)
  assert.equal(G.gold, 47)
  assert.equal(siege.speed(target), 1)
  siege.update(7)
  assert.equal(other.alive, true)

  const frozen = battle('king')
  frozen.siege.update(4)
  frozen.UI.playerActive = () => false
  aiFor(frozen).tick(.5)
  assert.equal(frozen.G.gold, 86)
  assert.equal(frozen.siege.disabled(frozen.target), false)
})
