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
