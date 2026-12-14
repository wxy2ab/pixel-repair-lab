import assert from 'node:assert/strict'
import test from 'node:test'
import { arenas, duel, loadRules, simulate } from '../scripts/simulate-mistvale-channels.mjs'

const M = await loadRules()
const fields = arenas(M)
const arena = name => fields.find(f=>f.name===name)
const battle = (mode,extra={}) => duel(M,{
  left:'!mage',right:'archer',branches:[2,1],seed:137,phase:2,first:0,arena:arena('plain'),mode,...extra,
})

test('channel controls run deterministic, legal volleys, count replies and clip lethal hits',()=>{
  for (const first of [0,1]) for (const field of fields) {
    const fixture={first,arena:field}
    const rows=battle('bare',fixture)
    assert.deepEqual(rows,battle('bare',fixture))
    const [a,b]=rows
    assert.equal(a.hp,M.baseRank({type:'mage',side:1,branch:2}).hp)
    assert.equal(b.hp,M.baseRank({type:'archer',side:0,branch:1}).hp)
    assert.equal(a.win+b.win+a.draw,1)
    assert.equal(a.draw,b.draw)
    assert.equal(a.dealt,b.received)
    assert.equal(b.dealt,a.received)
    for (const row of rows) {
      assert.ok(row.hits<=row.strikes && row.crit+row.perfect<=row.hits)
      assert.ok(row.received<=row.hp)
      assert.equal(row.casts,0)
    }
  }
})

test('typed equipment, support spells and learned attacks alter live battle results',()=>{
  const counts={}
  for (const mode of ['bare','gear','support','learned','combined']) {
    const total=counts[mode]={longShot:0,casts:0,skillDamage:0,replies:0}
    for (let seed=1;seed<=40;seed++) {
      const fixture={seed:Math.imul(seed,2654435761)>>>0}
      // Against a defender out of range, stronger attacks cannot reduce the
      // number of replies and thereby lower total damage on both sides.
      total.longShot+=battle(mode,{...fixture,first:1,arena:arena('range3')})[1].dealt
      const rows=battle(mode,fixture)
      for (const row of rows) {
        total.casts+=row.casts
        total.skillDamage+=row.skillDamage
        total.replies+=row.counters
      }
    }
  }
  assert.ok(counts.bare.replies>0)
  assert.ok(counts.gear.longShot>counts.bare.longShot)
  assert.ok(counts.support.longShot>counts.bare.longShot)
  assert.equal(counts.support.casts,0)
  for (const mode of ['learned','combined']) {
    assert.ok(counts[mode].casts>0)
    assert.ok(counts[mode].skillDamage>0)
  }
})

test('two screened formations use both seats and all ranks without biasing the full roster denominator',()=>{
  const {bare}=simulate(M,{modes:['bare'],fields:[arena('screen')]})
  assert.equal(bare.count,5*3*2*6*2*4)
  assert.equal(bare.positions.screen.n,bare.count)
  assert.deepEqual(bare.overall,{})
  assert.deepEqual(bare.direct,{})
  assert.ok(bare.positions.screen.counters>0)
})

test('specialists can switch attack type against armor and benefit from a clear stationary firing line',()=>{
  const testField=arena('plain')
  let physical=0, magical=0, unguarded=0, guarded=0
  for (let i=0;i<32;i++) {
    const seed=Math.imul(i+1,2654435761)>>>0
    const combat={left:'lamplancer',right:'ironwall',branches:[0,0],seed,arena:testField}
    physical+=battle('bare',combat)[0].dealt
    magical+=battle('bare',{...combat,magic:true})[0].dealt
    const line={...combat,left:'skybow',right:'archer',first:1}
    unguarded+=battle('bare',line)[0].received
    guarded+=battle('bare',{...line,ally:{x:2,y:1,type:'windward'}})[0].received
  }
  assert.ok(magical>physical)
  assert.ok(guarded<unguarded)
})
