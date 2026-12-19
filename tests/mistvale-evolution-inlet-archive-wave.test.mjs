import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {root,snapshot,feedback,cut} from '../scripts/mistvale-evolution-inlet-archive-wave.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
test('only an entirely repeated first pair allows a backup, and traces share one credit',()=>{
  const j={i:4,problem:'pressure',hashes:['a']},q={pair:['x','y'],backup:['g','h']}
  const trial=(arm,hash,novel)=>({arm,novel,y:{hash,win:true}})
  const ts=[trial('x','a',false),trial('y','a',false),trial('g','b',true),trial('h','b',false)]
  assert.deepEqual(feedback(j,q,ts).map(t=>[t.novel,t.wins]),[[0,0],[1,1]])
  assert.throws(()=>feedback(j,q,ts.slice(0,2)))
  assert.throws(()=>feedback(j,q,[trial('x','c',true),...ts.slice(1)]))
  assert.throws(()=>feedback(j,q,[...ts.slice(0,3),trial('h','b',true)]))
})
test('a polished branch must reproduce the entire prefix and diverge at its announced action',()=>{
  const old={data:{trace:[[0,1,{}],[1,1,{kind:'end'}]]}},next=structuredClone(old)
  const b={point:{offset:1,round:1},action:{kind:'move'}}
  next.data.trace[1][2]=b.action
  cut(old,next,1,b)
  assert.throws(()=>cut(old,old,1,b))
  next.data.trace[0][1]=2
  assert.throws(()=>cut(old,next,1,b))
})
test('the four sealed visits and six polish receipts replay into the same immutable training snapshot',()=>{
  const key='993447d2ec513442b7883b3aedc5a3af46a31904d2817c99ff7f0a68c7420049'
  const s=snapshot(key),d=join(root,key),p=get(d,'plan'),rows=get(d,'changes'),additions=get(d,'additions')
  assert.deepEqual([digest(rows),digest(additions),s.visits],[p.changes,p.additions,4])
  assert.deepEqual([s.stats.attempts-s.before.attempts,s.stats.unique-s.before.unique,s.stats.wins-s.before.wins],[20,8,7])
  const hits=rows.filter(t=>t.effect!=='unchanged')
  assert.deepEqual(hits.map(t=>[t.i,t.seat,t.effect,t.next[0].label,t.next[0].rounds,t.next[0].losses]),
    [[432164,2,'rescued','guild-reserve',35,48],[7113,0,'improved','g162s3',22,7]])
  assert.equal(s.before.pending-s.stats.pending,1)
  assert.equal(get(d,'pending').some(([i,seat])=>i===432164&&seat===2),false)
  assert.deepEqual(additions.filter(t=>t.stream==='fastprefix-polish').map(t=>t.weight),[1,1,1,1,1,1])
  assert.throws(()=>snapshot('../bad'))
})
