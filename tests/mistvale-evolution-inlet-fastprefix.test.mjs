import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {test} from 'node:test'
import {constants,setPriority} from 'node:os'
import {supported,validate} from '../scripts/mistvale-evolution-inlet-fastprefix.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {amend} from '../scripts/mistvale-evolution-inlet-revisit-rank.mjs'

if(import.meta.main)setPriority(constants.priority.PRIORITY_BELOW_NORMAL)
const map={seats:[0,1],terrain:'demo',config:{seed:123,sides:2,victory:'leaders',townLimits:{actions:1}}}
const policy={arm:'caravan',group:'leaders/limited/2',edits:[{round:7,method:'finish'}]}
const trace=[[0,6,{kind:'end'}],[1,6,{kind:'end'}],[0,7,{kind:'move'}],[0,7,{kind:'end'}]]
const data={terrain:map.terrain,trace,hash:traceHash(trace),repairs:[]}

test('cut must be the start of a live target turn in an intact training trace',()=>{
  assert.equal(validate(map,0,policy,data,2),7)
  for(const offset of [0,1,1.5,3,4])assert.throws(()=>validate(map,0,policy,data,offset))
  for(const seed of [0,-1,0x80000000,0xffffffff])
    assert.throws(()=>validate({...map,config:{...map.config,seed}},0,policy,data,2),/Training only/)
  for(const bad of [{repairs:[{}]},{terrain:'other'},{hash:'bad'},{trace:trace.slice(0,3)}])
    assert.throws(()=>validate(map,0,policy,{...data,...bad},2))
  assert.throws(()=>validate(map,1,policy,data,2))
})
test('unknown or mixed interventions cannot use the incumbent fast path',()=>{
  assert.ok(supported('leaders/open/4','base'))
  assert.ok(!supported('leaders/open/4','selector'))
  assert.ok(!supported('leaders/open/2','caravan'))
  assert.ok(!supported('leaders/limited/2','unknown'))
  const contact={arm:'base',contact:'early'}
  assert.equal(validate(map,0,contact,data,2),7)
  for(const p of [{...policy,group:'leaders/open/2'},{...policy,edits:[{round:7,method:'unknown'}]},
    {...contact,arm:'caravan'},{...contact,contact:'unknown'},{...contact,edits:policy.edits}])
    assert.throws(()=>validate(map,0,p,data,2))
})
test('three siblings at a cut retain both earlier and later edits from one parent',()=>{
  const parent=[{round:5,method:'cover'},{round:10,method:'finish'}]
  const original=structuredClone(parent)
  for(const method of ['finish','rotate','advance']){
    const edits=amend(parent,{round:7,method})
    assert.deepEqual(edits,[original[0],{round:7,method},original[1]])
    assert.equal(validate(map,0,{...policy,edits},data,2),7)
  }
  assert.deepEqual(parent,original)
})

const key='cc7af38a11153ab76f5a411b8ac0301d87a781e89afd912682e323504263d060'
const entry='bbec609f9cbada6284808bf864db520d20bacc9a67fb765b2a5f62f76860cf69'
const dir=new URL('../training/mistvale/evolution/inlet-fastprefix/'+key+'/',import.meta.url)
const get=name=>JSON.parse(readFileSync(new URL(name+'.json',dir),'utf8'))
test('sealed audit links all five trajectories to a SEARCH plan and matching counters',
  {skip:!existsSync(dir)},()=>{
    const plan=get('plan'),result=get('timing-'+entry)
    assert.deepEqual([digest(plan),digest(result),result.key,plan.split],[key,entry,key,'search'])
    assert.equal(result.rows.length,5)
    assert.equal(plan.cases.length,result.rows.length)
    let total=0,reused=0,calls=0
    for(const [i,row] of result.rows.entries()){
      const {normal,fast}=row.timing,p=plan.cases[i],cut=row.proof.cut
      assert.deepEqual([p.i,p.seat,p.offset,p.link],[row.i,row.seat,row.offset,row.link])
      assert.equal(cut.offset,row.offset)
      assert.equal(cut.memories.length,row.players)
      assert.equal(cut.rounds.length,row.players)
      assert.equal(normal.initialized,fast.initialized)
      assert.equal(normal.reused,0)
      assert.ok(fast.reused>0&&fast.reused<=row.offset&&row.offset<row.actions)
      total+=row.actions
      reused+=fast.reused
      calls+=fast.initialized
    }
    assert.deepEqual([total,reused,calls],[2451,2029,142])
    for(const mode of ['normal','fast'])for(const metric of ['wall','cpu']){
      const sum=f=>result.rows.reduce((n,{timing:t})=>n+f(t[mode],t),0)
      assert.deepEqual(result.summary[mode+'_'+metric],{
        prefix:sum(m=>m.prefix[metric]),game:sum(m=>m.elapsed[metric]),
        withBothChecks:sum((m,t)=>t.parent[metric]+m.elapsed[metric]+m.validation[metric])
      })
    }
  })
