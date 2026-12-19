import assert from 'node:assert/strict'
import test from 'node:test'
import {mainCluster} from '../scripts/mistvale-evolution-rendezvous-clusters.mjs'
import {frontDesign,frontPredict} from '../scripts/mistvale-evolution-rendezvous-front.mjs'
import {explain} from '../scripts/mistvale-evolution-rendezvous-diagnose.mjs'
import {nextClash} from '../scripts/mistvale-evolution-rendezvous-labels.mjs'
import {gap} from '../scripts/mistvale-evolution-rendezvous-zones.mjs'

function event(offset,actor,defender,from,to,round=1,x=6){
  return {offset,actor,defender,round,kind:'attack',
    from:{id:from,x,y:2},to:{id:to,x:x+1,y:2}}
}
test('opening cluster requires both teams, distinct participants and the same rival',()=>{
  const scout=event(0,1,2,41,72,1,16)
  const a=event(1,1,0,42,12),b=event(2,1,0,43,13),c=event(3,1,0,42,13)
  assert.equal(mainCluster([scout,a],1),null)
  assert.equal(mainCluster([a,c],1),null)
  assert.equal(mainCluster([scout,{...a,from:{...a.from,x:16},to:{...a.to,x:17}}],1),null)
  assert.equal(mainCluster([scout,a,b,c],1),a)
  assert.equal(mainCluster([a,{...b,round:4}],1),null)
  const other=event(3,0,1,14,44,4)
  assert.equal(mainCluster([a,other],1),a) // physical round 4, still the third reply window
  assert.equal(mainCluster([a,{...other,round:5}],1),null)
  assert.equal(mainCluster([a,{...b,from:{...b.from,x:12}}],1),null)
  assert.equal(mainCluster([],1),null)
  assert.equal(nextClash([mainCluster([a,b],1)],1,0,1).other,0)
})
const leaf=(...xs)=>({mean:xs,trees:[xs]})
const model={clock:leaf(.4),when:leaf(4.5,.6),opponent:leaf(.5),location:leaf(.38,.4)}
function scene(round,visible=true){
  const homes=[{side:2,x:15,y:8},{side:0,x:1,y:1},{side:1,x:15,y:1}]
  const unit=(side,id,x,y,type='leader')=>({side,id,x,y,type,hp:30,mp:4,reach:2,fly:0})
  const units=[unit(0,1,1,1),unit(0,2,round+1,1,'archer'),unit(0,3,3,3,'guard')]
  if(visible)units.push(unit(1,41,15,1),unit(1,42,13-round,1,'archer'))
  return {players:3,round,w:17,h:10,tiles:Array(10).fill('.......??????????'),homes,units,
    city:1,limited:0,leaders:1,fog:1,gold:12,wind:0,dew:0}
}
test('motion and number of allies affect arrival features even if the commander stays put',()=>{
  const s=scene(3),front=h=>frontDesign(h,1).fronts[0]
  const active=front([scene(1),scene(2),s]),idle=front([s,s,s])
  assert.notDeepEqual(active.x,idle.x)
  const fewer=structuredClone(s)
  fewer.units.splice(2,1)
  assert.notDeepEqual(active.plans[0].x,front([scene(1),scene(2),fewer]).plans[0].x)
  const rotated=structuredClone(s)
  rotated.homes.reverse()
  assert.deepEqual(front([s]),front([rotated]))
})
test('empty enemy visibility uses public homes, deterministic bounded proposals and both endpoints',()=>{
  const s=scene(4,false)
  for(const k of ['result','rng','actions','winner','actual','seed'])
    Object.defineProperty(s,k,{get(){throw Error('Unexpected private field '+k)}})
  const data=frontDesign([s],1),p=frontPredict(model,data)
  assert.equal(data.fronts.length,2)
  for(const f of data.fronts){
    assert.ok(f.x.every(Number.isFinite))
    assert.ok(f.plans.every(t=>t.x.every(Number.isFinite)))
  }
  assert.deepEqual(p,frontPredict(model,data))
  assert.equal(p.zones.length,3)
  for(const [j,v] of p.zones.entries()){
    assert.equal(v.score,.2)
    assert.equal(v.step,5)
    for(const q of p.zones.slice(0,j))assert.ok(v.side!==q.side||
      Math.max(gap(v.own,q.own),gap(v.foe,q.foe))>=5)
  }
})
test('oracle separates missing candidates, opponent mistakes and misranking',()=>{
  const target={other:2,own:{x:1,y:2},foe:{x:3,y:2}}
  const hit={side:1,own:target.own,foe:target.foe,kind:'lane'}
  const far={...hit,foe:{x:9,y:2}},wrong={...hit,side:2}
  const reason=(...zones)=>explain(zones,{zones},target,1,3).reason
  assert.equal(reason(far,wrong),'missing')
  assert.equal(reason(wrong,hit),'opponent')
  assert.equal(reason(far,hit),'location')
  assert.equal(reason(hit),'hit')
})
