import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {opportunity,sharedBurst} from '../scripts/mistvale-evolution-inlet-incense-policy.mjs'
import {get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {root} from '../scripts/mistvale-evolution-inlet-incense-matches.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'

test('a single layer refill reaches two runners simultaneously',()=>{
  const here={wave:[{raw:24,need:2},{raw:18,need:2}],refills:2,guards:0}
  assert.equal(sharedBurst(here,56),true)
  assert.equal(sharedBurst({...here,refills:1},56),false)
  assert.equal(sharedBurst({...here,wave:[...here.wave.slice(0,1),{raw:0,need:0}]},30),false)
})
test('a stored dose leaves a later shooter active, with fog, layer, action and side checks',()=>{
  const P={distance:(a,b)=>Math.abs(a.x-b.x),stats:u=>({mp:5,reach:2}),explored:(s,u)=>!!u.seen}
  const ref={id:1,hp:50,side:0,type:'leader',x:0,mp:1},bow={id:16,hp:22,side:0,type:'archer',x:14,mp:0}
  const target={...ref,id:7,x:21,side:1,seen:true}
  const s={fog:true,units:[ref,bow,target,{...bow,id:18,acted:true},{...bow,id:19,z:1},
    {...bow,id:21,side:1},{...bow,id:25,hp:0},{...bow,id:26,x:13}]}
  assert.deepEqual(opportunity(P,s,1),[16])
  target.seen=false
  assert.deepEqual(opportunity(P,s,1),[])
})
test('7503 keeps the original winning refill and strike, and finds a separate win on the other seat',()=>{
  const p=get(root,'map-1'),d=join(root,String(p.i)),{map}=get(d,'plan')
  assert.equal(p.i,7503)
  const [a,b]=p.rows
  assert.deepEqual(a.results.finish,a.results.base)
  assert.equal(a.results.finish.win,true)
  assert.equal(b.results.base.win,false)
  assert.equal(b.results.finish.win,true)
  assert.ok(a.events.finish.decisions.some(t=>t.offset===128&&t.value.shooters.includes(16)))
  for(const t of [a,b]){
    const {one,link}=verified(d,p.key,map,t.seat,'finish')
    assert.equal(t.links.finish,link)
    assert.deepEqual(one.data.repairs,[])
    assert.equal(terminal(one.data,t.seat).hash,t.results.finish.hash)
    if(!t.seat){
      const [use,move,fire]=one.data.trace.slice(-3).map(t=>t[2])
      assert.deepEqual([use.item,use.id,move.kind,move.id,fire.kind,fire.id,fire.target],
        ['tailwind',1,'move',16,'attack',16,7])
    }
  }
})
test('7527 regression remains visible and is not counted as an additional rescue',()=>{
  const p=get(root,'map-2')
  assert.equal(p.i,7527)
  assert.equal(p.rows[0].results.finish.win,false)
  assert.equal(p.stats.panel.finish.gained,1)
  assert.equal(p.stats.panel.finish.lost,0)
})
