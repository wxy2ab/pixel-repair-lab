import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {folder,source,adjacent,summarize,study} from '../scripts/mistvale-evolution-horizon-prefix.mjs'

function pair(){
  const original={kind:'recruit',type:'archer',x:3,y:5,z:0}
  const action={kind:'hireHero',hero:'korm'}
  const pre=[0,11,{kind:'end'}],cut={before:30,after:92,state:'same'}
  const edit={offset:1,round:12,original,action}
  const a={trace:[pre,[1,12,original]],edits:[],cut,result:{winner:2}}
  const b={trace:[pre,[1,12,action]],edits:[edit],cut,result:{winner:2}}
  return {a,b}
}

test('a different command with the same outcome is not a duplicate',()=>{
  const {a,b}=pair()
  assert.equal(adjacent(a,b,1),true)
  assert.equal(adjacent(b,structuredClone(b),1),false)
  assert.throws(()=>adjacent(b,{...b,result:{winner:1}},1))
  assert.throws(()=>adjacent(b,{...b,trace:a.trace},1))
})

test('each additional hire must bind to the exact previous trajectory',()=>{
  const {a,b}=pair()
  for(const mutate of [
    t=>t.cut.state='different',
    t=>t.cut.after++,
    t=>t.trace[0][0]++,
    t=>t.trace[1][0]++,
    t=>t.edits[0].original.type='mage',
    t=>t.edits[0].action=t.edits[0].original,
    t=>t.edits.push(t.edits[0])
  ]){
    const changed=structuredClone(b)
    mutate(changed)
    assert.throws(()=>adjacent(a,changed,1))
  }
})

test('separate incremental effects from paired gain over the original plan',()=>{
  const trial=(statuses,n=3)=>({runs:statuses.map((win,cap)=>({
    win,timeout:false,edits:Math.min(n,cap),duplicate:cap>n
  }))})
  const stats=summarize([
    trial([false,true,false,true]),
    trial([true,true,false,false],2),
    trial([false,false,false,false],1)
  ])
  assert.deepEqual(stats.map(t=>t.wins),[1,2,0,1])
  assert.deepEqual(stats.map(t=>t.duplicates),[0,0,1,2])
  assert.deepEqual(stats.map(t=>t.changedSameResult),[0,2,0,0])
  assert.deepEqual(stats.map(t=>t.extraLosses),[0,0,2,0])
  assert.deepEqual([stats[3].gained,stats[3].lost,stats[3].extraWins],[1,1,1])
})

test('verify bounds before touching any archive',async()=>{
  for(const threads of [0,3,1.5])await assert.rejects(study({threads,verify:true}))
})

const training=join(folder,'plan.json')
test('pinned winning record starts on a real archer order and contains three hires',
  {skip:!existsSync(training)},()=>{
    const t=source()
    assert.equal(t.control.win,false)
    assert.equal(t.treatment.win,true)
    assert.deepEqual([t.first.offset,t.first.round,t.first.original.type],[910,12,'archer'])
    assert.deepEqual(t.edits.map(e=>[e.round,e.action.hero]),[[12,'korm'],[13,'yuno'],[14,'mira']])
  })

test('completed archive preserves all paired runs and separates original from fresh rolls',
  {skip:!existsSync(join(folder,'summary.json'))},async()=>{
    const {pairs,fresh}=await study({verify:true})
    assert.equal(pairs.length,9)
    assert.equal(new Set(pairs.flatMap(t=>t.runs.map(r=>r.link))).size,36)
    assert.deepEqual(pairs[0].runs.map(t=>t.win),[false,false,false,true])
    assert.deepEqual(summarize(pairs.slice(1)),fresh)
    for(const s of fresh.slice(1))
      assert.equal(s.duplicates+s.extraWins+s.extraLosses+s.changedSameResult,8)
  })
