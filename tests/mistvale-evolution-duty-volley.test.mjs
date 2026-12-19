import test from 'node:test'
import assert from 'node:assert/strict'
import {engage} from '../scripts/mistvale-evolution-duty-engage.mjs'
import {volley} from '../scripts/mistvale-evolution-duty-volley.mjs'
import {firstDuty} from '../scripts/mistvale-evolution-duty-first.mjs'
import {contrast} from '../scripts/mistvale-evolution-duty-streams.mjs'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {roster} from '../scripts/mistvale-evolution-duty-roster.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
const get=(s,id)=>s.units.find(t=>t.id===id)
function field(){
 const g=open({seed:135,size:3,races:[0,1],fog:'off',victory:'leaders',mode:'war'})
 g.s.units=g.s.units.filter(u=>[1,2,3,4,5,7,9].includes(u.id))
 for(const w of g.s.wild??[])Object.assign(w,{phase:'fallen',hp:0})
 return g
}

function scenario(t){
  const g=field(),restore=installKnownForts(M)
  t.after(()=>{g.dispose();restore()})
  for(let k=0;k<2;k++)g.act({kind:'end'})
  Object.assign(get(g.s,9),{x:5,y:12})
  return g
}
function start(g,controller=volley,accept=()=>true){
  const events=[],hand=[]
  const fallback=v=>{hand.push(v);return {next:()=>({kind:'end'})}}
  const constant=(...x)=>({mean:x,trees:[x]})
  const model={when:constant(4,0),clock:constant(.8),opponent:constant(1),location:constant(.8,.9)}
  const policy=controller(M,{fallback,notify:t=>events.push(t)},model,'close',accept)
  const driver=policy(g.view())
  return {events,hand,next:()=>{
    const a=driver.next(g.view())
    if(a.kind!=='end')g.act(a)
    return a
  }}
}
test('screen and shot precede the inherited turn which observes the true position',t=>{
  const g=scenario(t),v=g.view(),snap=structuredClone(v)
  const p=engage(M,v,roster(M,v))
  assert.deepEqual(v,snap)
  assert.deepEqual(p.moves.map(a=>a.id),[3,2])
  assert.equal(p.x.counter,1)
  const d=start(g)
  for(const a of [...p.moves,p.shot])assert.deepEqual(d.next(),a)
  assert.equal(d.hand.length,0)
  for(let i=0;i<4&&d.next().kind!=='end';i++){}
  assert.equal(d.hand.length,1)
  assert.equal(get(d.hand[0],3).acted,true)
  assert.equal(get(d.hand[0],3).mp,0)
  assert.equal(M.distance(get(d.hand[0],3),p.rear),0)
  assert.equal(d.events.filter(e=>e.opening).length,1)
})
test('a stationary, spent front still screens without a fictitious move',t=>{
  const g=scenario(t),v=g.view(),p=engage(M,v,roster(M,v))
  for(const a of p.moves)g.act(a)
  Object.assign(get(g.s,p.guard),{mp:0,acted:true})
  const d=start(g)
  assert.deepEqual(d.next(),p.shot)
  assert.equal(d.events[0].stage,'fire')
  assert.equal(d.events[0].x.stationary,1)
  assert.equal(d.events[0].x.counter,1)
  assert.equal(d.events[0].opening,true)
  assert.equal(d.next().kind,'end')
})
test('a learned damage spell is allowed and consumes the real action',t=>{
  const g=scenario(t)
  Object.assign(get(g.s,3),{type:'mage',sp:50,learned:['eclipse']})
  const d=start(g)
  for(let j=0;j<3;j++)if(d.next().kind==='skill')break
  const e=d.events.at(-1)
  assert.equal(e.action.skill,'eclipse')
  assert.equal(e.stage,'fire')
  assert.equal(get(g.s,3).acted,true)
})
test('interruption after rear move cancels stale shot and remaining plan',t=>{
  const g=scenario(t),d=start(g)
  assert.equal(d.next().id,3)
  Object.assign(get(g.s,2),{mp:0,acted:true})
  assert.equal(d.next().kind,'end')
  assert.equal(d.next().kind,'end')
  assert.equal(d.events.length,1)
  assert.equal(d.hand.length,1)
})
test('declining the visible opening hands the unchanged turn to the original policy',t=>{
  for(const c of [volley,firstDuty]){
    const g=scenario(t)
    let offered=0
    const d=start(g,c,()=>{offered++;return false})
    assert.equal(offered,1)
    assert.equal(d.next().kind,'end')
    assert.deepEqual(d.events,[])
    assert.deepEqual(d.hand[0].units,g.view().units)
  }
})
test('combat sensitivity never counts a selected winning witness in estimates',()=>{
  const r=(stream,a,b)=>({stream,base:{win:a,hash:'a'},first:{win:b,hash:'b'}})
  assert.deepEqual(contrast([r(0,false,true),r(1,true,false),r(2,true,true)]),
    {pairs:2,base:2,first:1,gained:0,lost:1,changed:2})
})
