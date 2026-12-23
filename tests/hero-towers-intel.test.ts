import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { EnemyGuide, EnemyStatus } from '../src/web/minigames/hero-towers/EnemyGuide'
import { BossHud, bossSnapshot, warningSpeed } from '../src/web/minigames/hero-towers/BossHud'
import { bossProfile, breakPercent } from '../src/web/minigames/hero-towers/bossDuels'
import { NextWave } from '../src/web/minigames/hero-towers/NextWave'
import { ENEMY_GLYPHS } from '../src/web/minigames/hero-towers/enemyGlyphs'
import { enemyIntel, tacticName } from '../src/web/minigames/hero-towers/enemyTactics'
import { endlessLevel } from '../src/web/minigames/hero-towers/endless'
import { Engine } from '../src/web/minigames/hero-towers/engine'
import { getLevel } from '../src/web/minigames/hero-towers/levels'

test('a wave warns of the caster first and its guide uses the actual rules in both languages', () => {
  const level = getLevel(64)
  const group = { gap: .2, delay: 0, path: 0 }
  const waves = [{ horde: true, groups: [
    { ...group, kind: 'skeleton', count: 120 }, { ...group, kind: 'stormchief', count: 1 },
  ] }]
  for (const tactics of [true, false]) {
    const engine = new Engine({ ...level, waves, tactics })
    const wave = engine.upcoming()!
    for (const locale of ['zh', 'en'] as const) {
      const hud = renderToStaticMarkup(createElement(NextWave, { wave, locale, onIntel: () => {} }))
      const guide = renderToStaticMarkup(createElement(EnemyGuide, { engine, locale, initial: { wave: 0 }, onClose: () => {} }))
      assert.ok(hud.includes('×121'))
      assert.equal(hud.includes(tacticName('warcry')[locale]), tactics)
      for (const { kind } of wave.groups) for (const skill of enemyIntel(kind, level.number)) {
        assert.equal(guide.includes(skill.detail[locale]), tactics)
        assert.equal(guide.includes(skill.counter[locale]), tactics)
      }
    }
  }
})

test('the wave bar previews only the lead squad and intel lists every timed attack and counter in both languages', () => {
  const attacks = Array.from({length:5}, (_, i) => ({
    path: i % 2, delay: i * 2.5,
    name: { zh: '突击队' + i, en: 'Raiders ' + i },
    counter: { zh: '应对方案' + i, en: 'Countermeasure ' + i },
  }))
  const groups = [{ kind:'skeleton', count:120, gap:.2, delay:0, path:0 }]
  const level = getLevel(1)
  const waves = [1, 5].map(count => ({ groups, plan: {
    name:attacks[0].name, counter:attacks[0].counter, attacks:attacks.slice(0, count),
  }}))
  const engine = new Engine({ ...level, waves })
  for (const locale of ['zh', 'en'] as const) {
    const bar = (index: number) => renderToStaticMarkup(createElement(NextWave, {
      wave:engine.upcoming(index)!, locale, onIntel: () => {},
    }))
    assert.ok(!bar(0).includes('ht-next-more'))
    const hud = bar(1)
    assert.ok(hud.includes(locale === 'zh' ? '+4 队' : '+4 squads'))
    assert.ok(hud.includes(attacks[0].name[locale]) && hud.includes(attacks[0].counter[locale]))
    assert.ok(!hud.includes(attacks[1].counter[locale]))
    const guide = renderToStaticMarkup(createElement(EnemyGuide, { engine, locale, initial:{ wave:1 }, onClose: () => {} }))
    const rows = guide.split('<li>').slice(1, 6)
    assert.equal(rows.length, attacks.length)
    for (const [i, a] of attacks.entries()) {
      const row = rows[i].split('</li>')[0]
      assert.ok(row.includes('+' + a.delay + (locale === 'zh' ? ' 秒' : 's')))
      assert.ok(row.includes(locale === 'zh' ? '第 ' + (a.path + 1) + ' 路' : 'Lane ' + (a.path + 1)))
      assert.ok(row.includes(a.name[locale]) && row.includes(a.counter[locale]))
    }
  }
})

test('a selected enemy shows the same cast and simultaneous buffs and debuffs as the battlefield', () => {
  const engine = new Engine(getLevel(64))
  const enemy = engine.spawnEnemy('stormchief', 0, 0)
  enemy.combat!.cast = { kind: 'warcry', remaining: .3, duration: .9, r: 2.5 }
  enemy.hasteT = 1
  enemy.poisonT = 1
  const html = renderToStaticMarkup(createElement(EnemyStatus, { enemy, locale: 'zh' }))
  for (const id of ['warcry', 'march', 'poison', 'shock'] as const) assert.ok(html.includes(ENEMY_GLYPHS[id].path))
  assert.ok(html.includes(tacticName('warcry').zh))
  assert.ok(html.includes('<progress'))
})

test('the chapter trio takes priority over regular formations and intel explains every linked skill', () => {
  const engine = new Engine(endlessLevel({ seed:444, lanes:3, biome:'meadow' }))
  engine.wave = 99
  const wave = engine.upcoming()!
  const encounter = wave.encounter!
  assert.equal(encounter.members.length, 3)
  assert.ok(encounter.finisher && wave.plan)
  for (const locale of ['zh', 'en'] as const) {
    const hud = renderToStaticMarkup(createElement(NextWave, { wave, locale, duels:true, onIntel: () => {} }))
    assert.ok(hud.includes(locale === 'zh' ? '章节首领 · 三首领' : 'Chapter boss · Boss trio'))
    assert.ok(hud.includes(encounter.name[locale]) && hud.includes(encounter.counter[locale]))
    const guide = renderToStaticMarkup(createElement(EnemyGuide, { engine, locale, initial:'next', onClose: () => {} }))
    assert.ok(guide.includes(encounter.detail[locale]) && guide.includes(encounter.counter[locale]))
    assert.ok(guide.indexOf('ht-guide-encounter') < guide.indexOf(wave.plan.attacks[0].counter[locale]))
    for (const skill of [...encounter.members.map(m => m.skill), encounter.finisher]) {
      assert.ok(guide.includes(skill.name[locale]) && guide.includes(skill.detail[locale]) && guide.includes(skill.counter[locale]))
    }
  }
})

test('linked boss meters follow the closest cast, mark the finisher and exclude dead or unrelated allies', () => {
  const engine = new Engine(endlessLevel({ seed:444, lanes:3, biome:'meadow' }))
  engine.wave = 99
  const encounter = engine.upcoming()!.encounter!
  engine.callWave()
  const [leader, guard, herald] = encounter.members.map(m => engine.spawnEnemy(m.kind, m.path, 0))
  leader.duel!.phase = 2
  leader.hp = leader.maxHp * .34
  leader.wardT = guard.hasteT = 1
  const snapshot = () => bossSnapshot([herald, guard, leader])!
  const hud = () => renderToStaticMarkup(createElement(BossHud, { boss:snapshot(), locale:'zh', requested:3, inspect: () => {} }))
  assert.equal(snapshot().id, leader.id)
  const html = hud()
  assert.equal(html.match(/role="meter"/g)?.length, 3)
  for (const hint of ['ht-boss-quarter', 'ht-boss-judgment', encounter.finisher!.name.zh, '减伤', '加速']) assert.ok(html.includes(hint))
  for (const enemy of [guard, herald]) {
    const skill = enemy.duel!.bond!.member.skill
    enemy.duel!.cast = { skill, duration:skill.windup, remaining:enemy === herald ? 1.8 : 1.2, zones:[], broken:20, threshold:100, partners:[leader.id] }
  }
  assert.equal(snapshot().id, guard.id)
  assert.equal(snapshot().others.filter(o => o.linked).length, 1)
  assert.ok(hud().includes(guard.duel!.cast!.skill.counter.zh))
  assert.ok(hud().includes('ht-boss-quarter'))
  const live = renderToStaticMarkup(createElement(EnemyGuide, { engine, locale:'zh', initial:{ selected:guard.id }, onClose: () => {} }))
  const guardCard = live.split('<article>')[1].split('</article>')[0]
  assert.ok(guardCard.includes('盾卫') && guardCard.includes('打断还需 80 伤害'))
  assert.equal(guardCard.match(/data-current="true"/g)?.length, 1)
  guard.dead = true
  assert.equal(snapshot().id, herald.id)
  assert.equal(snapshot().others.length, 1)
  herald.duel!.bond!.wave = 90
  assert.equal(snapshot().others.length, 0)
  herald.dead = true
  leader.duel!.bond!.finisherUsed = true
  assert.equal(snapshot().finisher, undefined)
})

test('the guide shows both boss phases, siege and break rules only in new battles', () => {
  const level = getLevel(80)
  const waves = [{ boss: 3 as const, groups: [{ kind: 'demonKing', count: 1, gap: .2, delay: 0, path: 0 }] }]
  const profile = bossProfile('demonKing')!
  for (const duels of [true, false]) {
    const engine = new Engine({ ...level, waves, duels })
    for (const locale of ['zh', 'en'] as const) {
      const html = renderToStaticMarkup(createElement(EnemyGuide, { engine, locale, initial: 'next', onClose: () => {} }))
      for (const skill of [profile.first, profile.second, profile.siege!]) {
        assert.equal(html.includes(skill.name[locale]), duels)
        assert.equal(html.includes(skill.counter[locale]), duels)
      }
      assert.equal(html.includes(breakPercent(3, true) + '%'), duels)
    }
  }
})

test('a boss windup takes the bar, temporarily limits speed and shows the actual remaining damage', () => {
  const e = new Engine(getLevel(80))
  const king = e.spawnEnemy('demonKing', 0, 0)
  const mini = e.spawnEnemy('hogBoss', 0, 0)
  const skill = mini.duel!.profile.first
  assert.equal(bossSnapshot(e.enemies)?.id, king.id)
  mini.duel!.cast = { skill, duration: skill.windup, remaining: 1.2, zones: [], broken: 32, threshold: 106 }
  const boss = bossSnapshot(e.enemies)!
  assert.equal(boss.id, mini.id)
  assert.equal(warningSpeed(e.enemies, 3), 1.5)
  assert.equal(warningSpeed(e.enemies, 1), 1)
  const html = renderToStaticMarkup(createElement(BossHud, { boss, requested: 3, locale: 'zh', inspect: () => {} }))
  assert.ok(html.includes(skill.name.zh) && html.includes(skill.counter.zh) && html.includes('打断还需 74 伤害'))
  mini.duel!.cast = undefined
  king.duel!.cast = { skill: king.duel!.profile.first, duration: 2.6, remaining: 2, zones: [], broken: 0, threshold: 300 }
  king.hp = king.maxHp * .5 + 50
  assert.equal(bossSnapshot(e.enemies)?.cast?.needed, 50)
  assert.equal(warningSpeed(e.enemies, 3), 1)
  king.duel!.cast = undefined
  assert.equal(warningSpeed(e.enemies, 3), 3)
})
