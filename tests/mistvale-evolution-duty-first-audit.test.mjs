import test from 'node:test'
import assert from 'node:assert/strict'
import {cooperation,track,describe} from '../scripts/mistvale-evolution-duty-first-audit.mjs'

test('a joint kill needs a death, two contributors with positive damage and a pair member',()=>{
  const shot=(offset,id,target,damage,death=false,directed=true)=>({offset,id,target,damage,death,directed})
  const kills=cooperation({gun:1,guard:2,shots:[
    shot(0,1,10,3),shot(1,2,10,5,true),
    shot(2,1,11,3),shot(3,3,11,5,true,false),
    shot(4,1,12,0),shot(5,2,12,3,true),
    shot(6,1,13,2),shot(7,1,13,2,true),
    shot(8,1,14,2),shot(9,2,14,2),
    shot(10,3,15,2),shot(11,4,15,2,true),
    shot(12,1,16,2),shot(13,2,16,2,true,false)
  ]})
  assert.deepEqual(kills.map(k=>[k.target,k.both,k.bothDirected]),[
    [10,true,true],[11,false,false],[16,true,false]])
})

test('a later move can undo a guard, and later rounds do not count as the initial volley',()=>{
  const rear={id:1,x:0},front={id:2,x:4},s={seat:0,units:[rear,front]}
  function act(view,c){
    if(c.kind==='move'){view.units.find(t=>t.id===c.id).x=c.x;return []}
    return [{kind:'strike',id:c.id,target:5,damage:3},
      {kind:'strike',id:5,target:c.id,damage:12},...(c.id===2?[{kind:'death',id:5}]:[])]
  }
  const M={act,distance:(a,b)=>Math.abs(a.x-b.x)}
  const trace=[[0,7,{kind:'move',id:2,x:1}],[0,7,{kind:'attack',id:1,target:5}],
    [0,7,{kind:'move',id:2,x:3}],[0,7,{kind:'attack',id:2,target:5}],
    [0,8,{kind:'move',id:1,x:2}],[0,8,{kind:'attack',id:1,target:5}]]
  const data={trace,events:[{offset:0,stage:'guard',plan:{gun:1,guard:2}},{offset:1,stage:'fire'}]}
  const {pairs}=track(M,data,0,()=>{for(const [,,c] of trace)M.act(s,c)})
  assert.equal(M.act,act)
  const [p]=pairs
  assert.deepEqual(p.shots.map(o=>[o.id,o.tag,o.damage]),[[1,'fire',3],[2,'fallback',3]])
  assert.equal(p.split.mover,'guard')
  assert.equal(p.split.offset,2)
  assert.equal(p.gapAtHandoff,3)
  assert.equal(p.rejoined.offset,4)
  assert.equal(p.kills[0].both,true)
  const stats=describe([{pairs:[{...p,sources:[]}],aborted:0,shots:[],results:{control:{win:false}}}])
  assert.equal(stats.sameTurn.bothFired,1)
  assert.equal(stats.sameTurn.jointByBoth,1)
  assert.equal(stats.sameTurn.jointBothDirected,0)
  assert.equal(stats.formation.handoffSeparatedSource.fallback,1)
  assert.throws(()=>track(M,data,0,()=>{throw Error('interrupted')}),/interrupted/)
  assert.equal(M.act,act)
})
