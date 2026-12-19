import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {merge,assertCovered} from '../scripts/mistvale-evolution-inlet-archive-index.mjs'
import {count,verifyTrace} from '../scripts/mistvale-evolution-inlet-archive-source.mjs'

const map={i:1,players:1,group:'gap',terrain:digest('terrain')}
const trial=(stream,page,label,hash,rounds=8)=>({
  stream,page,label,y:{hash:digest(hash),win:true,winner:0,losses:5,rounds},link:digest([stream,page,label])})
const basal=trial('gap','map-1','base','same')
const page=(k,n,more,maps=[])=>({k,n,maps,credit:[],changes:[{i:map.i,terrain:map.terrain,seat:0,more}]})
const first=page('gap',1,[basal],[map])
const extra=page('gap-retry',1,[trial('gap-retry','map-1','alt','same')])
const better=page('pivot-forks',1,[trial('pivot-forks','visit-1','line','faster',6)])
const base={rows:[],maps:[]}

test('only sealed contiguous pages count, even if newer work is in progress',()=>{
  assert.equal(count(['visit-2.json','visit-1.json','job-3','visit-3.json.tmp'],'visit-'),2)
  assert.throws(()=>count(['map-1.json','map-3.json'],'map-'))
})
test('an already discovered trace earns no second weight, an improved path remains trainable',()=>{
  const {records}=merge(base,[first,extra,better])
  assert.deepEqual(records[0].attempts.map(t=>t.weight),[1,0,1])
  assert.deepEqual(records[0].frontier,[digest('faster')])
  assert.equal(records[0].improved,true)
})
test('the same sealed page cannot be imported twice, or with contradictory results',()=>{
  assert.throws(()=>merge(base,[first,extra,extra]),/Overlapping/)
  const wrong=structuredClone(extra)
  wrong.changes[0].more[0].y.rounds=12
  assert.throws(()=>merge(base,[first,wrong]),/Conflicting outcome/)
  const alias=structuredClone(extra)
  alias.changes[0].terrain=digest('new terrain')
  assert.throws(()=>merge(base,[first,alias]))
  assert.throws(()=>merge(base,[first,first]),/Conflicting map/)
})
test('projection compares attempt multiplicity independently of arrival order',()=>{
  const saved=merge(base,[first,extra,better]).records
  const mixed=merge(base,[first,better,extra]).records
  assert.equal(assertCovered(mixed,saved),3)
  assert.throws(()=>assertCovered(merge(base,[first,better]).records,saved),/Unmatched/)
  saved[0].attempts.push(saved[0].attempts[0])
  assert.throws(()=>assertCovered(mixed,saved),/Unmatched/)
})
test('reused base references require the original game link and trajectory',()=>{
  const p=structuredClone(extra)
  p.changes[0].baseline={hash:basal.y.hash,link:basal.link}
  assert.doesNotThrow(()=>merge(base,[first,p]))
  p.changes[0].baseline.link=digest('replacement')
  assert.throws(()=>merge(base,[first,p]))
})
test('a changed order or a repaired move invalidates the raw game',()=>{
  const trace=[[0,5,{kind:'move',id:3,x:2,y:1}]]
  const hash=createHash('sha256').update(JSON.stringify(trace[0])+'\n').digest('hex')
  assert.doesNotThrow(()=>verifyTrace({trace,hash,repairs:[]}))
  assert.throws(()=>verifyTrace({trace,hash,repairs:[0]}))
  trace[0][2].x++
  assert.throws(()=>verifyTrace({trace,hash,repairs:[]}))
})
