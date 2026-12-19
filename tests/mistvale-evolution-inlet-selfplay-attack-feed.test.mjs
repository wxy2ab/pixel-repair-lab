import test from 'node:test'
import assert from 'node:assert/strict'
import {constants,setPriority} from 'node:os'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {root as raw,verifyPrefix} from '../scripts/mistvale-evolution-inlet-watchtower-trial.mjs'
import {root as active} from '../scripts/mistvale-evolution-inlet-watchtower-active.mjs'
import {root,canonical,complete,examples,preference,read} from '../scripts/mistvale-evolution-inlet-selfplay-attack-feed.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual,{rows,labels,pairs,receipt}=read(0)
const maps=get(raw,'plan').maps.slice(0,6)
const config=t=>maps.find(m=>m.i===t.i).config
const same=(t,s)=>t.i===s.i&&t.seat===s.seat

test('first sealed SEARCH page includes each map in full and keeps failures',()=>{
  eq([get(root,'plan').split,receipt.input],['search',digest(get(active,'closed-0'))])
  complete(maps,rows)
  eq(receipt.stats,{seats:18,remnant:1,decisions:15,alternatives:17,pairs:19,rescued:2,lost:2,bothWon:4,bothLost:9,refined:1})
  assert.throws(()=>complete(maps,[...rows.slice(1),rows[1]]))
  assert.throws(()=>complete(maps,rows.slice(1)))
  for(const b of [-1,0.5,36])assert.throws(()=>read(b))
})
test('each distinct replacement has a label and each unordered pair is counted once',()=>{
  for(const t of rows){
    const ex=examples(config(t),t),ks=canonical(t)
    eq(ex.labels,labels.filter(r=>same(t,r)))
    eq(ex.pairs,pairs.filter(r=>same(t,r)))
    eq(ex.pairs.length,ks.length*(ks.length+1)/2)
    if(!t.first){eq(ex,{labels:[],pairs:[]});continue}
    for(const set of [ex.labels,ex.pairs])assert.ok(Math.abs(set.reduce((s,r)=>s+r.w,0)-3/t.players)<1e-12)
    for(const r of ex.labels){
      eq(r.v.length,33)
      eq(r.aliases.filter(k=>t.from[k]!==r.k),[])
      eq([r.delta,r.preference],[+r.y.win-Number(r.b.win),preference(r.b,r.y)])
    }
    for(const p of ex.pairs)eq(p.preference,preference(t.results[p.left],t.results[p.right]))
  }
})
test('exclude remnant controls and reject mismatched action aliases',()=>{
  const t=structuredClone(rows.find(r=>r.from.protect==='trade'))
  eq(canonical(t),['trade'])
  assert.throws(()=>canonical({...t,remnant:true}))
  assert.throws(()=>canonical({...t,from:{...t.from,protect:'protect'}}))
  assert.throws(()=>canonical({...t,links:{...t.links,protect:'stale'}}))
  const s=rows.find(r=>r.remnant)
  eq(canonical(s),[])
  eq(labels.some(t=>same(s,t)),false)
})
test('inputs do not expose downstream results and mutually lost positions have no false preference',()=>{
  const t=structuredClone(rows.find(r=>canonical(r).length===2)),c=config(t)
  const before=examples(c,t).labels
  for(const y of Object.values(t.results))y.win=false
  const after=examples(c,t).labels
  eq(before.map(t=>t.v),after.map(t=>t.v))
  assert.ok(after.every(t=>!t.preference&&!t.delta&&!t.better))
  const best={win:true,rounds:9,losses:1},slow={win:true,rounds:10,losses:1}
  eq([preference(best,slow),preference(slow,best),preference(best,{...slow,losses:0})],[-1,1,0])
})
test('the same-prefix guard rejects a changed earlier move and any repair',()=>{
  const seat=0,round=2,prior={kind:'attack',id:4,target:2},a={...prior,target:3}
  const q={round,prior,offset:1},data={combat:6,trace:[[1,1,{kind:'end'}],[seat,round,prior]]}
  const other={...data,repairs:[],trace:[data.trace[0],[seat,round,a]]}
  verifyPrefix(data,other,seat,q,a)
  assert.throws(()=>verifyPrefix(data,{...other,repairs:[1]},seat,q,a))
  assert.throws(()=>verifyPrefix(data,{...other,trace:[[1,1,{}],other.trace[1]]},seat,q,a))
})
