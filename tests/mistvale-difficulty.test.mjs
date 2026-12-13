import assert from 'node:assert/strict'
import test from 'node:test'
for(const name of ['campaign','legacy','units','creatures','abilities','heroes','studies','hero-ai','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library'])
  await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
const roundtrip=s=>JSON.parse(JSON.stringify(s))

test('each authored chapter offers three consistent settings without changing terrain or defense scripts',()=>{
  for(let chapter=0;chapter<M.chapters.length;chapter++){
    const runs=[0,1,2].map(d=>M.startClassic(chapter,d,777))
    const [easy,normal,hard]=runs.map(M.mapOf)
    assert.equal(normal,M.chapters[chapter])
    assert.deepEqual(runs[1],M.newGame(chapter,777))
    assert.ok(easy.gold[0]>normal.gold[0]&&normal.gold[0]>=hard.gold[0])
    assert.ok(easy.gold[1]<=normal.gold[1]&&normal.gold[1]<hard.gold[1])
    assert.ok(easy.enemyLimit<(normal.enemyLimit??4)&&hard.enemyLimit>(normal.enemyLimit??4))
    if(normal.mission==='hold')assert.deepEqual([easy.limit,hard.limit],[normal.limit,normal.limit])
    else assert.ok(easy.limit>normal.limit&&normal.limit>hard.limit)
    for(const [d,s] of runs.entries()){
      const map=M.mapOf(s)
      assert.equal(M.difficultyOf(s),d)
      assert.equal(map,M.scenarioMap(roundtrip(s)))
      assert.equal(map.layers,normal.layers)
      assert.equal(map.portals,normal.portals)
      assert.equal(map.waves,normal.waves)
      assert.ok(map.goal.zh.includes(map.limit+' 回合'))
      if(normal.mission!=='hold')assert.ok(map.goal.en.includes('round '+map.limit))
      assert.ok(M.valid(roundtrip(s)))
      assert.deepEqual(M.retryClassic(runs[2],d),s)
      assert.ok((map.waves??[]).every(w=>w.round<=map.limit))
      assert.equal(M.mapOf(runs[1]),normal)
    }
  }
})

test('restarting on a new difficulty keeps opening heroes, equipment, custom wards and the source snapshot',()=>{
  const s=M.startClassic(0,0,80)
  assert.ok(M.act(s,{kind:'economy',op:'build',type:'hall'}))
  const [{id}]=M.act(s,{kind:'hireHero',hero:'odan'})
  assert.ok(M.act(s,{kind:'learn',id,skill:'battlecry'}))
  const lord=s.units[0]
  M.gainHeroXP(lord,100)
  assert.ok(M.act(s,{kind:'levelHero',id:lord.id,method:'xp'}))
  const initial=M.startClassic(1,1,81,M.veterans(s,[id]),{boots:1})
  assert.ok(M.setWards(initial,[]))
  const frozen=roundtrip(initial)
  const hard=M.retryClassic(initial,2)
  assert.ok(M.valid(roundtrip(hard)))
  assert.deepEqual(roundtrip(initial),frozen)
  assert.deepEqual(hard.wards,[])
  assert.deepEqual(hard.bag,{boots:1})
  assert.deepEqual(hard.units.filter(u=>!u.side),initial.units.filter(u=>!u.side))
  assert.equal(M.heroInfo(hard.units.find(u=>u.hero?.id==='regent')).level,2)
  assert.equal(hard.units.find(u=>u.hero?.id==='odan').learned[0],'battlecry')
  assert.deepEqual(M.retryClassic(hard,1),initial)
})

test('saves use exactly one difficulty source and generated saves select the correct layout revision',()=>{
  const old=M.newGame(0,123)
  assert.equal(M.difficultyOf(old),1)
  for(const d of [-1,3,1.5,null,'1',false])assert.equal(M.valid({...old,difficulty:d}),false)
  assert.equal(M.valid({...old,generator:2}),false)
  const cfg=M.scenario({length:2,difficulty:2,stages:[null,{difficulty:0}]})
  const exp=M.createExpedition(cfg)
  assert.equal(exp.generator,3)
  assert.equal(M.difficultyOf(exp),2)
  assert.equal(M.difficultyOf(M.createExpedition(cfg,1)),0)
  assert.ok(M.valid(roundtrip(exp)))
  assert.equal(M.valid({...exp,difficulty:0}),false)
  assert.equal(M.valid({...exp,generator:4}),false)
  assert.throws(()=>M.retryClassic(exp,1))
  assert.throws(()=>M.startClassic(0,7))
})
