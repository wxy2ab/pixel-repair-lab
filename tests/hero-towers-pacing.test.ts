import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Bot } from '../src/web/minigames/hero-towers/bot'
import { CheckpointEngine, isCheckpoint, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { DefeatReport } from '../src/web/minigames/hero-towers/DefeatReport'
import { endlessLevel } from '../src/web/minigames/hero-towers/endless'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { Engine, HERO_CROWD, HERO_PACE, STEP } from '../src/web/minigames/hero-towers/engine'
import { EnemyGuide } from '../src/web/minigames/hero-towers/EnemyGuide'
import { Forecast } from '../src/web/minigames/hero-towers/Forecast'
import { heroXpFor } from '../src/web/minigames/hero-towers/hero'
import { HORDE_COMMANDERS } from '../src/web/minigames/hero-towers/hordeWaves'
import { DIFFICULTY_ORDER, getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels'
import { answers, battleEvents, demandLooks, finalBoss, waveLooks } from '../src/web/minigames/hero-towers/outlook'
import { AIR_SHARE, DEBUT_SHARE, nextShare } from '../src/web/minigames/hero-towers/pacing'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests'
import { SPECIALISTS } from '../src/web/minigames/hero-towers/reinforcements'
import { climb, VIGOR, vigorFor, vigorOf } from '../src/web/minigames/hero-towers/strength'
import { demandOf, DEMANDS, fuses, squadThreat, waveShares, type Demand } from '../src/web/minigames/hero-towers/threat'
import { TOWERS } from '../src/web/minigames/hero-towers/towers'
import type { LevelDef } from '../src/web/minigames/hero-towers/types'

const campaign = DIFFICULTY_ORDER.flatMap(d => Array.from({ length: LEVEL_COUNT }, (_, i) => getLevel(i + 1, d)))
const quests = QUESTS.map(q => questLevel(q))
const nameOf = (l: LevelDef) => l.questId ?? `level ${l.number} ${l.difficulty}`
/** Marching orders without acts. From level 21 on acts send whole hosts at once instead, see hero-towers-acts.test.ts. */
const unstaged = DIFFICULTY_ORDER.flatMap(d => Array.from({ length: LEVEL_COUNT }, (_, i) => getLevel(i + 1, d, false, true, true, true, true, true, true, false)))
/** The rules battles were saved with before the waves were paced. */
const unpaced = (n: number, difficulty: LevelDef['difficulty'] = 'normal') => getLevel(n, difficulty, false, true, true, true, true, false)

// Officers and splash counters keep their places, one or two to a wave.
const officers = new Set<string>([...SPECIALISTS, ...HORDE_COMMANDERS, 'absorbguard', 'wardweaver'])

test('every kind of trouble arrives as a small party first and never jumps to a mass', () => {
  for (const level of [...unstaged, ...quests]) {
    const seen: Record<Demand, number> = { air: 0, armor: 0, magic: 0, both: 0 }
    const debut: Partial<Record<Demand, number>> = {}
    const pairs = fuses(level.waves)
    level.waves.forEach((wave, i) => {
      const shares = waveShares(wave, pairs)
      const total = wave.groups.reduce((t, g) => (ENEMIES[g.kind].boss ? t : t + squadThreat(g)), 0)
      for (const demand of DEMANDS) {
        const mine = wave.groups.filter(g => demandOf(g.kind, pairs) === demand && !ENEMIES[g.kind].boss)
        // Nobody can send half a golem or a block with one rank: a wave may go over by its heaviest unit. Officers are free.
        const least = (g: (typeof mine)[number]) => (ENEMIES[g.kind].traits.includes('formation') ? 2 : 1) * (g.ranks ?? 1)
        const step = Math.max(0, ...mine.map(g => squadThreat({ ...g, count: Math.min(g.count, least(g)) }))) / Math.max(1, total)
        const free = mine.filter(g => officers.has(g.kind)).reduce((t, g) => t + squadThreat(g), 0) / Math.max(1, total)
        const allowed = i ? nextShare(seen[demand], i - (debut[demand] ?? i)) : 1
        assert.ok(shares[demand] <= allowed + step + free + .02, `${nameOf(level)} wave ${i + 1}: ${demand} jumps from ${Math.round(seen[demand] * 100)}% to ${Math.round(shares[demand] * 100)}%`)
        if (demand === 'air' && !level.questId) assert.ok(shares.air <= AIR_SHARE + step + free + .02, `${nameOf(level)} wave ${i + 1}: ${Math.round(shares.air * 100)}% flyers`)
      }
      for (const demand of DEMANDS) {
        seen[demand] = Math.max(seen[demand], shares[demand])
        if (shares[demand] >= .05) debut[demand] ??= i
      }
    })
  }
  assert.ok(nextShare(0, 0) === DEBUT_SHARE && nextShare(.2, 1) < .32 && nextShare(.3, 5) <= .5 + 1e-9)
})

test('a player can answer whatever a battle brings with the towers it hands out', () => {
  for (const level of [...campaign.filter(l => l.difficulty === 'normal'), ...quests]) {
    for (const look of demandLooks(waveLooks(level.waves))) {
      if (level.towers.some(kind => answers(kind, look.demand)) || look.share < .1) continue
      // Only a trial may keep the right tower back as its riddle. Then the start card sends the player to the hero.
      assert.equal(QUESTS.find(q => q.id === level.questId)?.kind, 'trial', `${nameOf(level)}: no tower answers ${look.demand} (${Math.round(look.share * 100)}%)`)
      const card = renderToStaticMarkup(createElement(Forecast, { looks: waveLooks(level.waves), offered: level.towers, kept: level.towers, locale: 'zh', onIntel: () => {} }))
      assert.ok(card.includes('本关没有对策塔，靠英雄'))
    }
  }
  assert.ok(answers('archer', 'air') && !answers('archer', 'armor') && answers('archer', 'magic'))
  assert.ok(answers('mage', 'armor') && !answers('mage', 'magic') && !answers('cannon', 'air') && !answers('barracks', 'air'))
})

test('mud and fire are called a fusing pair only where both march', () => {
  const kindsOf = (level: LevelDef) => new Set(level.waves.flatMap(w => w.groups.map(g => g.kind)))
  for (const level of [...campaign, ...quests]) {
    const kinds = kindsOf(level)
    assert.equal(fuses(level.waves), kinds.has('mudling') && kinds.has('emberling'), nameOf(level))
  }
  assert.equal(demandOf('mudling'), 'both')
  assert.equal(demandOf('mudling', false), null)
  assert.equal(demandOf('emberling', false), 'magic')
  assert.equal(demandOf('magmabrute', false), 'both')
  const alone = waveLooks(questLevel(QUESTS.find(q => q.id === 'reed-sluice')!).waves)
  assert.ok(alone.every(w => w.share.both === 0) && alone.some(w => w.groups.some(g => g.kind === 'mudling')))
})

test('the forecast tells first and strongest waves, map events and the last boss as they will really come', () => {
  for (const level of [...campaign.filter(l => l.difficulty === 'normal'), ...quests]) {
    const looks = waveLooks(level.waves)
    assert.equal(looks.length, level.waves.length)
    looks.forEach((look, i) => {
      assert.equal(look.total, level.waves[i].groups.reduce((n, g) => n + g.count, 0))
      assert.ok(look.weight > 0 && look.weight <= 1 || look.boss)
    })
    const pairs = fuses(level.waves)
    for (const d of demandLooks(looks)) {
      assert.ok(looks[d.first].groups.some(g => demandOf(g.kind, pairs) === d.demand))
      assert.ok(!looks.slice(0, d.first).some(w => w.groups.some(g => demandOf(g.kind, pairs) === d.demand && !ENEMIES[g.kind].boss)))
      if (d.share) assert.equal(d.share, Math.max(...looks.map(w => w.share[d.demand])))
    }
    if (!level.questId) assert.equal(finalBoss(looks)?.kind, level.waves.at(-1)!.groups.find(g => ENEMIES[g.kind].boss === 3)!.kind)
    const waves = battleEvents(level).flatMap(ev => ev.waves)
    for (const ev of level.events) assert.ok(waves.includes(ev.wave), `${nameOf(level)}: the ${ev.kind} on wave ${ev.wave} is not announced`)
  }
  for (const locale of ['zh', 'en'] as const) {
    const engine = new Engine(getLevel(24))
    const card = renderToStaticMarkup(createElement(Forecast, { looks: waveLooks(engine.level.waves), offered: engine.level.towers, kept: engine.level.towers, events: battleEvents(engine.level), locale, onIntel: () => {} }))
    const book = renderToStaticMarkup(createElement(EnemyGuide, { engine, locale, initial: { wave: 0 }, onClose: () => {} }))
    for (const text of [card, book]) assert.ok(text.includes('ht-strip'))
    assert.ok(card.includes(ENEMIES[finalBoss(waveLooks(engine.level.waves))!.kind].name[locale]))
  }
})

test('levels get tougher towards the end, and each difficulty asks for more than the one below', () => {
  assert.equal(VIGOR.length, LEVEL_COUNT)
  assert.ok(VIGOR.every(v => v >= 1 && v < 15))
  assert.ok(VIGOR.slice(0, 4).every(v => v === 1), 'the first chapter stays as it is')
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    const steps = DIFFICULTY_ORDER.map(d => new Engine(getLevel(n, d)))
    const armies = steps.map(e => {
      const groups = e.level.waves.flatMap((w, i) => w.groups.map(g => ({ count: g.count, health: g.count * e.healthIn(i, g.kind) * (g.horde ? .4 : 1) })))
      return { heads: groups.reduce((t, g) => t + g.count, 0), health: groups.reduce((t, g) => t + g.health, 0) }
    })
    for (let i = 1; i < steps.length; i++) {
      const [mild, harsh] = [steps[i - 1], steps[i]], where = `level ${n} ${DIFFICULTY_ORDER[i]}`
      // Boss packs come earlier on the harder settings and march in place of a few troops. Where a wave is full, its men get tougher.
      assert.ok(armies[i].heads > armies[i - 1].heads * .84, `${where}: ${armies[i].heads} enemies after ${armies[i - 1].heads}`)
      assert.ok(armies[i].health > armies[i - 1].health * 1.02, `${where}: ${armies[i].health} health after ${armies[i - 1].health}`)
      // The intel book shows health, so no enemy may be weaker on the harder setting, in any wave.
      harsh.level.waves.forEach((w, at) => {
        for (const kind of ['orc', 'wyvern', w.groups[0].kind]) {
          assert.ok(harsh.healthIn(at, kind) >= mild.healthIn(at, kind) * .999, `${where} wave ${at + 1}: ${kind} ${harsh.healthIn(at, kind)} after ${mild.healthIn(at, kind)}`)
        }
      })
    }
  }
  // The first wave meets bare ground and gets little of it, the last one all.
  assert.ok(climb(2, 1, 20) < 1.4 && climb(2, 20, 20) >= 2)
  const [troop, bat, final] = [ENEMIES.orc, ENEMIES.bat, Object.values(ENEMIES).find(d => d.boss === 3)!].map(d => vigorFor(d, 4))
  assert.ok(troop === 4 && bat < troop && final < bat && final > 1)
  assert.equal(vigorFor(ENEMIES.orc, 1), 1)
  const engine = new Engine({ ...getLevel(40), waves: getLevel(40).waves.map(w => ({ ...w, vigor: 3 })) })
  const plain = new Engine({ ...getLevel(40), waves: getLevel(40).waves.map(w => ({ ...w, vigor: undefined })) })
  const kind = getLevel(40).waves[0].groups.find(g => !ENEMIES[g.kind].flying && !ENEMIES[g.kind].boss && !ENEMIES[g.kind].ethereal)!.kind
  assert.ok(Math.abs(engine.healthIn(0, kind) / plain.healthIn(0, kind) - 3) < .05, 'the guide shows the health they really have')
})

test('in the campaign a hero shares one blow among a crowd; saved battles, missions and endless play keep the old rule', () => {
  const blow = (level: LevelDef, foes: number) => {
    const e = new Engine(level, 1, { hero: { id: 'knight', xp: heroXpFor(12), ranks: { whirlwind: 3 } } })
    const u = e.hero.unit
    for (let i = 0; i < foes; i++) {
      const foe = e.spawnEnemy('golem', 0, 5)
      foe.x = u.x + .1; foe.z = u.z; foe.hp = foe.maxHp = 1e6
    }
    const nova = e.hero.def.skills.find(id => id === 'whirlwind')!
    assert.ok(e.castSkill(nova))
    return Math.max(...e.enemies.map(foe => foe.maxHp - foe.hp))
  }
  const level = getLevel(40), released = getLevel(40, 'normal', false, true, true, true, true, true, true, false)
  for (const [rules, { crowd }] of [[level, HERO_CROWD], [released, HERO_PACE]] as const) {
    assert.ok(Math.abs(blow(rules, crowd) - blow(rules, 1)) < 1e-6, 'a handful is hit at full strength')
    assert.ok(blow(rules, 24) < blow(rules, 1) * .6, 'a crowd is not')
  }
  assert.ok(blow(level, 24) < blow(released, 24) * .8, 'and heroes with skills of their own share it out more')
  for (const other of [unpaced(40), questLevel(QUESTS[9]), endlessLevel({ seed: 7, lanes: 1, biome: 'meadow' })]) {
    assert.ok(Math.abs(blow(other, 24) - blow(other, 1)) < 1e-6)
  }
  assert.ok(blow(unpaced(40), 1) > blow(level, 1) * 1.4, 'and grows more slowly with the campaign')
})

test('new battles save their rules; battles saved by the last release replay to the same end', () => {
  const fight = (def: LevelDef) => {
    const e = new CheckpointEngine(def, 3, { hero: { id: 'knight', xp: 9000 } }), bot = new Bot(e)
    while (e.time < 45) { bot.think(STEP); e.step(); e.drainEvents() }
    return e
  }
  for (const [def, other] of [[getLevel(22), unpaced(22)], [unpaced(22), getLevel(22)]]) {
    const e = fight(def), saved = JSON.parse(JSON.stringify(saveCheckpoint(e)))
    assert.equal(saved.paced, def.paced ? true : undefined)
    assert.ok(isCheckpoint(saved))
    // Whatever level the page offers, the save brings its own rules.
    const loaded = restoreCheckpoint(other, saved)!
    assert.equal(!!loaded.level.paced, !!def.paced)
    assert.deepEqual(loaded.enemies, e.enemies)
    assert.deepEqual(loaded.stats, e.stats)
  }
  assert.equal(isCheckpoint({ ...JSON.parse(JSON.stringify(saveCheckpoint(fight(getLevel(22))))), reinforced: undefined }), false)
  // Whole battles as the release before the paced waves played them, one of them with spiders dying under the hero's blade.
  for (const [n, difficulty, xp, result] of [[6, 'normal', 9000, ['won', 20, 9002, 648, 315]], [19, 'hard', 9000, ['won', 15, 15850, 960, 1120]], [33, 'expert', 9000, ['lost', 0, 7102, 84, 562]]] as const) {
    const e = new Engine(unpaced(n, difficulty), 5, { hero: { id: 'knight', xp }, tech: { archery: 2 } }), bot = new Bot(e)
    while (e.phase !== 'won' && e.phase !== 'lost' && e.time < 700) { bot.think(STEP); e.step(); e.events.length = 0 }
    assert.deepEqual([e.phase, e.lives, Math.round(e.time * 30), Math.round(e.gold), e.stats.kills], result, `level ${n} ${difficulty}`)
  }
})

test('a lost battle says who got through and what would have stopped them', () => {
  const e = new Engine(getLevel(24)), lives = e.lives
  e.hero.unit.hp = 0
  while (e.phase !== 'lost' && e.time < 900) { if (e.canCallWave()) e.callWave(); e.step(); e.events.length = 0 }
  assert.equal(e.phase, 'lost')
  assert.ok([...e.leaks.values()].reduce((t, r) => t + r.lives, 0) >= lives)
  for (const locale of ['zh', 'en'] as const) {
    const html = renderToStaticMarkup(createElement(DefeatReport, { engine: e, locale, stars: 5, lower: true }))
    const [worst] = [...e.leaks].sort((a, b) => b[1].lives - a[1].lives)[0]
    assert.ok(html.includes(ENEMIES[worst].name[locale]))
  }
  // Flyers alone: the report names the towers that reach them, and none that cannot.
  e.leaks.clear()
  e.leaks.set('bat', { count: 20, lives: 20 })
  const html = renderToStaticMarkup(createElement(DefeatReport, { engine: e, locale: 'zh', stars: 0, lower: false }))
  assert.ok(html.includes(TOWERS.archer.name.zh) && !html.includes(TOWERS.cannon.name.zh))
  assert.equal(renderToStaticMarkup(createElement(DefeatReport, { engine: new Engine(getLevel(1)), locale: 'zh', stars: 0, lower: false })), '')
})

test('the catalogue lists the levels under the names the game shows', () => {
  const folder = new URL('../levels/minigames/hero-towers/', import.meta.url), files = readdirSync(folder)
  assert.equal(files.length, LEVEL_COUNT)
  for (const name of files) {
    const { scenario, title } = JSON.parse(readFileSync(new URL(name, folder), 'utf8'))
    assert.deepEqual(title, getLevel(scenario).title, name)
  }
})
