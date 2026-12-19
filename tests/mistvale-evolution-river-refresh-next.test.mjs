import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {first} from '../scripts/mistvale-evolution-river-refresh-fit.mjs'
import {selection,reuse,frozen,proposal} from '../scripts/mistvale-evolution-river-refresh-next.mjs'
import {hash,home} from '../scripts/mistvale-evolution-river-refresh-scan.mjs'
import {signature} from '../scripts/mistvale-evolution-river-distinct.mjs'

const more={schema:1,stage:20,strategyLimit:1,heads:{strategy:{margin:.25,
  trees:[['achoice_battery',0,0,['bchoice_levy',0,0,['afoes',0,0,1]]]]}}}
const trace=[[1,4,{kind:'end'}],[0,5,{kind:'move',x:0,y:1,id:5}]]
const root={win:true,timeout:false,winner:0,hash:hash(trace)}
const node={round:5,offset:1,prefix:hash(trace,1),options:[
  {name:'levy',x:{foes:2,choice_levy:1}},
  {name:'battery',x:{foes:2,choice_battery:1}}]}
const c=first([node],more)
const trial={...node,choice:c.choice,at:3,parent:-1,kind:'strategy',naturalIndex:0,
  baseline:root,natural:node.options[0],a:node.options[1],after:root,suffix:trace.slice(1)}
const row={seat:0,root,trace,trials:[trial]}
test('the following batch can reuse a matched root no-op but not an edited parent',()=>{
  const hit=reuse(row,node,c)
  assert.equal(hit.source,'search')
  assert.equal(hit.hash,root.hash)
  assert.equal(hit.at,3)
  assert.equal(reuse({...row,trials:[],probe:{trials:[trial]}},node,c).source,'probe')
  assert.equal(reuse({...row,trials:[{at:1,parent:-1},{...trial,parent:0}]},node,c),null)
  assert.equal(reuse({...row,trials:[{...trial,prefix:'else'}]},node,c),null)
  assert.equal(reuse({...row,trials:[{...trial,choice:2}]},node,c),null)
  assert.equal(reuse(row,node,null),null)
})
test('the continuation is bound to the actual menu, prefix, terminal hash and winning seat',()=>{
  assert.throws(()=>reuse(row,node,{...c,prefix:'else'}))
  assert.throws(()=>reuse(row,node,{...c,offset:0}))
  assert.throws(()=>reuse({...row,trace:[trace[1],trace[1]]},node,c))
  assert.throws(()=>reuse({...row,trials:[{...trial,suffix:[]}]},node,c))
  assert.throws(()=>reuse({...row,seat:1},node,c))
  assert.throws(()=>reuse({...row,trials:[{...trial,natural:node.options[1]}]},node,c))
})
test('the next-batch proposal is pinned to pass 1 before the following block',t=>{
  const dir=join(home,'proposals',frozen)
  if(!existsSync(join(dir,'pass-1/summary.json')))return t.skip('Optional training archive')
  const pick=selection()
  assert.equal(signature(pick.model),proposal)
  assert.deepEqual(pick.inputs.map(t=>t.stage),[18,19])
  assert.equal(pick.through,19)
  const draft=n=>read(join(dir,'pass-'+n,'draft.json'))
  const result=n=>read(join(dir,'pass-'+n,'summary.json'))
  assert.equal(result(1).draft,digest(draft(1)))
  if(!existsSync(join(dir,'pass-3/summary.json')))return
  const prior=draft(1).choices[0].search.candidates
  assert.equal(new Set([1,2,3].map(n=>result(n).policy)).size,3)
  for(const n of [2,3]){
    assert.equal(result(n).previous,digest(result(n-1)))
    const s=draft(n).choices[0].search
    assert.ok(s.structural>=n-1)
    assert.equal(s.candidates[0].unseen.length,0)
  }
  const revised=draft(2).choices[0]
  assert.equal(prior.findIndex(t=>t.id===revised.signature),5)
  assert.ok(prior[5].unseen.length>0)
  assert.equal(revised.search.candidates[0].id,revised.signature)
  assert.deepEqual(pick.model,read(join(dir,'pass-1/model.json')))
})
