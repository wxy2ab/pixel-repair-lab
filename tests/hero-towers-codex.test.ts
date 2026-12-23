import assert from 'node:assert/strict'
import test from 'node:test'
import { BOSS_ENTRIES, bossTraits, matchesBoss } from '../src/web/minigames/hero-towers/bossCodex'
import { BOSSES } from '../src/web/minigames/hero-towers/bosses'
import { bossProfile } from '../src/web/minigames/hero-towers/bossDuels'
import { getLevel } from '../src/web/minigames/hero-towers/levels'

test('all bosses have one codex entry, a real campaign wave, and searchable localized skills', () => {
  assert.equal(BOSS_ENTRIES.length,Object.keys(BOSSES).length)
  assert.deepEqual(new Set(BOSS_ENTRIES.map(e => e.kind)),new Set(Object.keys(BOSSES)))
  for (const entry of BOSS_ENTRIES) {
    const {kind,level,wave,rank} = entry
    const p = bossProfile(kind)!
    assert.equal(p.chapter,rank==='chapter')
    assert.ok(getLevel(level).waves[wave-1].groups.some(g => g.kind===kind && g.count>0), kind)
    assert.equal(matchesBoss(entry,false,String(level)),true)
    for (const locale of ['zh','en'] as const) {
      const terms = [BOSSES[kind].name,p.form,p.first.name,p.second.name]
      if (p.siege) terms.push(p.siege.name)
      for (const term of terms) {
        assert.equal(matchesBoss(entry,false,term[locale]), false)
        assert.equal(matchesBoss(entry,true,term[locale]), true)
      }
      for (const trait of bossTraits(BOSSES[kind],level)) {
        assert.ok(trait[locale].length>0 && !trait[locale].includes('undefined'), kind)
      }
    }
  }
})
