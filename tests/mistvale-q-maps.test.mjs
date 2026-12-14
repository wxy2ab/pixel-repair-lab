import test from 'node:test'
import assert from 'node:assert/strict'
import {qMap} from '../scripts/mistvale-q-maps.mjs'
import {M,mix} from '../scripts/mistvale-ehp-runtime.mjs'

test('independent Q seed blocks reproduce legal, diverse surface expeditions',()=>{
  for(const index of [-1,.5,100000,undefined])assert.throws(()=>qMap(index),RangeError)
  const seen=new Set()
  for(const start of [0,20000,50000,99904]){
    const counts={},races=new Set(),projects=new Set()
    for(let i=start;i<start+96;i++){
      const s=qMap(i),m=M.mapOf(s),c=s.config
      assert.equal(c.seed,431000000+i)
      assert.ok(!seen.has(c.seed))
      seen.add(c.seed)
      assert.equal(c.length,1)
      assert.ok([1,2].includes(c.size)&&[1,2].includes(c.difficulty))
      assert.ok([2,3].includes(c.sides)&&['war','city'].includes(c.mode))
      assert.deepEqual([m.w,m.h],[17+4*c.size,13+3*c.size])
      assert.deepEqual(m.realms,[0])
      assert.ok(!s.shifts&&!s.fog&&!s.quest&&!s.puzzles&&!m.docks?.length)
      // neutral=off excludes additional camps. The generator's three
      // standard treasure guardians still occupy their real map locations.
      assert.equal(s.wild.length,3)
      assert.equal(s.wards?.length??0,0)
      assert.equal(!!s.domains?.length,c.frontier==='sanctums')
      if(c.project!=='off')assert.equal(c.mode,'city')
      races.add(c.race)
      projects.add(c.project)
      for(const key of [c.mode,c.victory,'size'+c.size,'difficulty'+c.difficulty,
        'side'+c.sides,c.frontier,c.townLimits?'capped':'unlimited'])
        counts[key]=(counts[key]??0)+1
    }
    assert.equal(races.size,6)
    assert.ok(projects.size>1)
    for(const key of ['city','war','leaders','eliminate','size1','size2','difficulty1',
      'difficulty2','side2','side3','sanctums','off','capped','unlimited'])
      assert.ok(counts[key]>0,key+' missing from '+start)
    for(const key of ['side3','sanctums'])assert.ok(counts[key]>=10&&counts[key]<=40)
    assert.deepEqual(qMap(start),qMap(start))
  }
})

test('96 complex surface maps play through to real, saveable outcomes',t=>{
  let rounds=0,won=0,timeouts=0
  for(let i=0;i<96;i++){
    const index=i*1019%100000,s=qMap(index)
    const {limit}=M.mapOf(s)
    assert.ok(M.valid(s),'start '+index)
    for(let turns=0;s.phase==='playing';turns++){
      assert.ok(turns<limit*s.gold.length,'turn limit '+index)
      const k=mix(879911^s.round^s.side*719^Math.imul(i,11177))%3
      M.strategyTurn(s,M.strategyReplies(s)[k])
    }
    assert.ok(['won','lost'].includes(s.phase))
    assert.ok(M.valid(s),'final '+index)
    won+=Number(s.phase==='won')
    timeouts+=Number(s.reason==='timeout')
    rounds+=s.round
  }
  assert.ok(won>0&&won<96&&timeouts<48)
  t.diagnostic(JSON.stringify({maps:96,rounds,won,timeouts}))
})
