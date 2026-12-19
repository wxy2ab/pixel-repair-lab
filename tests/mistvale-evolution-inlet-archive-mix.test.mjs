import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {summarize} from '../scripts/mistvale-evolution-inlet-coverage.mjs'
import {indexSeat} from '../scripts/mistvale-evolution-inlet-frontier.mjs'
import {sealed,layout,checkCut} from '../scripts/mistvale-evolution-inlet-archive-mix-source.mjs'
import {extend,snapshot,root} from '../scripts/mistvale-evolution-inlet-archive-mix.mjs'

test('page zero is the pilot, gaps fail and unfinished directories cannot issue credit',()=>{
  assert.equal(sealed(['7611','432001','map-0.json','map-1.json','map-2.json.tmp','plan.json']),2)
  assert.throws(()=>sealed(['map-1.json']))
  assert.throws(()=>sealed(['map-0.json','map-2.json']))
})
test('hybrids account for prerequisite controls and aliases exactly once',()=>{
  const order=['base','commit','redirect','screen','relay']
  const row={results:{base:0,relay:1,screen:2,commit:3,redirect:1},cuts:{commit:{},redirect:null},
    aliases:{redirect:'relay'},played:['screen','commit','relay']}
  row.links={...row.results}
  row.actions={...row.results}
  assert.deepEqual(layout(row,order,['base']).played,row.played)
  for(const edit of [r=>r.played.push('redirect'),r=>r.links.redirect=4,r=>r.actions.redirect=5,
    r=>r.results.redirect=3,r=>r.links.commit=2,r=>r.played.reverse()]){
    const copy=structuredClone(row)
    edit(copy)
    assert.throws(()=>layout(copy,order,['base']))
  }
})
test('a different controller call can hand off to the same actual action',()=>{
  const open={kind:'attack',id:2,target:8},next={kind:'attack',id:3,target:9}
  const cmd=(offset,why,action)=>({stage:'command/volley',offset,why,action,round:14})
  const old={data:{trace:[[0,14,open],[0,14,next]]},orders:[[cmd(0,'opening',open)]]}
  const alt=structuredClone(old)
  alt.orders[0].push(cmd(1,'redirect',next))
  const event={round:14,offset:1,before:null,after:next}
  assert.deepEqual(checkCut(old,alt,0,event),{offset:1,first:null})
  assert.throws(()=>checkCut(old,alt,0,{...event,before:next}))
  alt.data.trace[0][2].target=77
  assert.throws(()=>checkCut(old,alt,0,event))
})

const y=(hash,rounds,losses,win=true)=>({hash,rounds,losses,win,winner:win?0:null,timeout:false})
const entry=(link,t)=>({link,y:t,label:link,stream:'mix',page:'map-1'})
function initial(a){
  const records=[{i:7,seat:0,...indexSeat([{stream:'gap',label:'base',link:'a',y:a}])}]
  const maps=[{i:7,seats:[0],terrain:'field',players:1}]
  return {maps,records,summary:{stats:summarize(records)}}
}
test('an extra win can be a duplicate, a dominated result, a tradeoff or a strict replacement',()=>{
  const old=y('a',26,10),data=initial(old),[map]=data.maps
  const load=(...rs)=>extend(data,(_,add)=>rs.forEach(t=>add(map,0,t,{local:true})))
  assert.equal(load(entry('b',old)).additions[0].weight,0)
  assert.equal(load(entry('b',y('b',30,11))).changes[0].effect,'unchanged')
  assert.equal(load(entry('b',y('b',27,9))).changes[0].effect,'tradeoff')
  assert.equal(load(entry('b',y('b',26,10))).changes[0].effect,'tie')
  const r=load(entry('b',y('b',25,9)),entry('c',y('c',23,8)))
  assert.deepEqual(r.records[0].frontier,['c'])
  assert.deepEqual(r.additions.map(a=>a.kept),[false,true])
  assert.equal(r.changes[0].effect,'improved')
  assert.throws(()=>load(entry('a',old)))
  assert.throws(()=>load(entry('b',y('a',11,1))))
  assert.deepEqual(data.records[0].frontier,['a'])
  assert.equal(extend(initial(y('a',40,40,false)),(_,add)=>add(map,0,entry('b',y('b',35,8)),{})).effects.rescued,1)
})
test('the first signed cut reopens without consulting unfinished later pages',()=>{
  const key='4f3abd892dc67280caadde90a384e4cc9b0d64f7d75bb440e6cd9b4eb9815dd2',dir=join(root,key),s=snapshot(key)
  assert.deepEqual([s.pages,s.controls,s.aliases,s.effects.improved],[13,102,30,1])
  assert.deepEqual([s.stats.attempts-s.before.attempts,s.stats.unique-s.before.unique,s.stats.wins-s.before.wins],[40,25,9])
  const changes=get(dir,'changes'),plan=get(dir,'plan')
  assert.equal(digest(changes),plan.changes)
  const [hit]=changes.filter(t=>t.effect==='improved')
  assert.deepEqual([hit.i,hit.seat,hit.next[0].rounds,hit.next[0].losses],[432008,2,35,47])
  const focus=changes.filter(t=>[7611,432002].includes(t.i))
  assert.equal(focus.length,5)
  assert.ok(focus.every(t=>t.effect==='unchanged'))
  assert.equal(focus.find(t=>t.i===432002&&t.seat===0).next[0].label,'focus')
  assert.deepEqual(s.byStream['breach-caravan'].timeout,2)
})
