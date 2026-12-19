import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {input} from '../scripts/mistvale-evolution-council-games.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {baseline} from '../scripts/mistvale-evolution-pivot-source.mjs'
import {masked} from '../scripts/mistvale-evolution-relief-mask.mjs'
import {sighting} from '../scripts/mistvale-evolution-rendezvous-sight.mjs'
import {book,check} from '../scripts/mistvale-evolution-wardpair-games.mjs'
import {partners,formationValue,beam} from '../scripts/mistvale-evolution-wardpair-policy.mjs'
import {features,learn,predict,player} from '../scripts/mistvale-evolution-wardpair-learn.mjs'
import {kernel} from '../scripts/mistvale-evolution-wardpair-port.mjs'

const M=runtime(),front={x:4,y:4,z:0,side:0,hp:36,type:'ironwall',id:10}
const back={x:4,y:5,z:0,side:0,hp:30,type:'smith',id:23}
test('a screen has to intervene along the approach and survive it',()=>{
  const lane={axis:{x:4,y:1,z:0},post:front,rear:back,w:1}
  const defended=formationValue(M,[lane],front,back)
  const exposed=formationValue(M,[lane],back,front)
  assert.equal(defended.cover,1)
  assert.equal(exposed.cover,0)
  assert.ok(defended.value>exposed.value)
  const opposite={...lane,axis:{x:4,y:8,z:0},w:.3}
  const split=formationValue(M,[{...lane,w:.7},opposite],front,back)
  assert.equal(split.cover,.7)
  assert.ok(split.value<defended.value)
  const pick=(hp,role,reach)=>partners(M,{anchor:front,roles:[
    {role:'screen',u:{...front,hp},r:{hp:40,physicalDefense:4}},{role,u:back,r:{reach}}]})
  assert.equal(pick(19,'medic',1),undefined)
  assert.equal(pick(36,'striker',1),undefined)
  assert.equal(pick(36,'archer',2).front,10)
  assert.equal(pick(36,'medic',1).back,23)
})

test('public decision at the turn 8 fork reproduces the pair and detects changed prefixes',()=>{
  const db=book(33),t=db.tasks.find(t=>t.i===1201&&t.seat===0)
  const src=input()(t),old=baseline(t,src).data
  const {game}=packed(join(db.dir,'pair','1201-0.json.gz'))
  const p=check(t,old,game),first=game.log[0]
  assert.equal(p.round,8)
  const g=open(src.proof.row.config),restore=installKnownForts(M)
  try{
    for(const [,,a] of old.trace.slice(0,p.offset))assert.ok(g.act(a))
    const v=g.view(),P=masked(M)
    v.config.seed=0
    const s=P.v4Visible(v),before=JSON.stringify(s.units),frame=sighting(P,v)
    const plan=beam(P,s,frame,p.lanes,p.pair,3)
    assert.deepEqual(plan,first.plan)
    assert.equal(JSON.stringify(s.units),before)
    for(const step of plan.path){
      assert.notDeepEqual(step.front,step.back)
      assert.ok(step.commands.every(a=>a.id===p.pair.front||a.id===p.pair.back))
    }
    assert.notDeepEqual(beam(P,s,frame,p.lanes,p.pair,1).path[0],plan.path[0])
    assert.equal(beam(P,s,frame,[],p.pair),null)
    const bad=structuredClone(old)
    bad.trace[0][1]++
    assert.throws(()=>check(t,bad,game))
  }finally{restore();g.dispose()}
})

test('retry labels, identities, later commands and outcome never enter a live proposal',()=>{
  const e={round:8,pair:{role:'archer',score:4,back:6},lanes:[{press:.2}],
    plan:{path:Array.from({length:3},()=>({gain:1,cover:0,commands:[{id:6}]}))}}
  const x=features(e,3)
  assert.deepEqual(x,features({...e,i:-1,seat:-1,terrain:'other',sent:[{id:100}],held:[1],break:'blocked',win:true},3))
  assert.equal(x.length,15)
  const no={actions:400,win:false},yes={actions:400,win:true}
  const results={base:no,pair:no,short:no,release:yes}
  const prev={},model=learn(prev,[{x,results},{x,results:{...results,base:yes}}])
  assert.deepEqual(prev,{})
  assert.equal(model.switch.n,2)
  assert.equal(model['gain/pair'].n,1)
  assert.deepEqual(Object.keys(player(model)),['switch'])
  assert.equal(predict(player(model),x).play,'release')
  assert.equal(predict(model,x).order[0],'release')
  assert.equal(predict({},x).play,'pair')
  assert.deepEqual(learn(prev,[{x:null}]),{})
  assert.throws(()=>learn(prev,[{x,results:{}}]))
  assert.throws(()=>features({...e,lanes:[]},3))
})
test('standalone kernel does not depend on optimizer artifacts',()=>{
  const code=kernel()
  assert.ok(code.includes('formationValue'))
  assert.doesNotMatch(code,/node:|\.seed|\.rng|witnessed|trajectory|readFileSync/)
})
