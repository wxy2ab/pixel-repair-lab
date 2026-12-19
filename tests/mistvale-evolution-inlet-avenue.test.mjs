import assert from 'node:assert/strict'
import test from 'node:test'
import {arrival,board,corridor} from '../scripts/mistvale-evolution-inlet-avenue-view.mjs'
import {disposition} from '../scripts/mistvale-evolution-inlet-avenue-intent.mjs'
import {choose,timing,features} from '../scripts/mistvale-evolution-inlet-avenue-policy.mjs'
import {sites,starts} from '../scripts/mistvale-evolution-inlet-avenue-sites.mjs'
import {select,contact} from '../scripts/mistvale-evolution-inlet-avenue-evaluate.mjs'
import {plans,predict} from '../scripts/mistvale-evolution-inlet-avenue-train.mjs'
import {propose,evaluate} from '../scripts/mistvale-evolution-inlet-avenue-aim.mjs'

const forbid=()=>assert.fail('Data outside the observation window')
function arena(n){
  const unit=(side,x,type='leader')=>({x,y:0,side,hp:10,type})
  const spawns=[unit(0,0),unit(1,n-1)]
  const s={units:structuredClone(spawns),round:5}
  const map={spawns,w:n,h:1,tiles:['.'.repeat(n)]}
  const M={mapOf:()=>map,neighbors:x=>[x+1,x-1].map(x=>({x,y:0})),
    distance:(a,b)=>Math.abs(a.x-b.x),v4Visible:s=>s,formation:u=>u.type,
    explored:(_,p)=>p.x<2,sight:()=>true,terrainInfo:()=>({cost:1,defense:30}),
    stats:u=>({mp:3,hp:10,reach:1,heal:u.type==='medic'?5:0,attacks:[{damage:4,strikes:2}]})}
  return {M,s,map,unit}
}
test('movement discards unusable MP, skips a transit landing and never crosses a wall',()=>{
  const {M,s}=arena(6)
  M.terrainInfo=(_,x)=>({cost:[1,2,2,1,Infinity,1][x],defense:50,transit:x===2})
  const {eta,defense}=arrival(M,s,board(M,s),s.units[0])
  assert.equal(eta[0],0)
  assert.ok(Math.abs(eta[1]-2/3)<1e-6)
  assert.equal(eta[2],9)
  assert.equal(eta[3],2)
  assert.equal(defense[3],50)
  assert.equal(eta[5],9)
})
test('unexplored terrain and unseen units supply no combat power',()=>{
  const {M,s,map}=arena(12)
  s.fog=true
  map.tiles=[new Proxy(['.','w'],{get:(t,k)=>Number(k)<2?t[k]:forbid()})]
  M.terrainInfo=(_,x)=>x===0?{cost:1,defense:30}:forbid()
  const {summary:a}=corridor(M,s)
  assert.equal(a.visible,0)
  assert.equal(a.theirs,0)
  assert.equal(a.confirmed,0)
  assert.equal(a.guessed,1)
  assert.equal(disposition(M,s).enemyOut,0)
  s.units[1].x=3
  assert.deepEqual(corridor(M,s).summary,a)
})
test('visible reinforcements replace the spawn prior and each round re-evaluates support',()=>{
  const {M,s,unit}=arena(17)
  s.units.push(unit(0,7,'armor'),unit(0,7,'medic'),unit(1,9,'line'))
  const a=corridor(M,s).summary
  assert.equal(a.guessed,0)
  assert.ok(a.theirs>0&&a.backed>0)
  s.round++
  s.units=s.units.filter(t=>t.type!=='medic')
  const b=corridor(M,s).summary
  assert.equal(b.backed,0)
  assert.ok(b.unhealed>0)
})
const zeros=o=>new Proxy(o,{get:(t,k)=>t[k]??0})
function state(){
  return {invest:zeros({players:2}),enlist:{x:zeros({players:2}),stats:zeros({})},
    offers:{guild:{metrics:zeros({})},line:{metrics:zeros({})}},
    rule:'leaders',race:1,avenue:zeros({}),intent:zeros({})}
}
const weights=(size,first)=>[first,...Array(size-1).fill(0)]
test('neither future fights, alternative results nor receipts enter a live decision',()=>{
  const t=state(),size=features(t,'intent',.5).length
  Object.defineProperties(t,{attack:{get:forbid},paid:{get:forbid},results:{get:forbid}})
  const heads={timing:weights(timing(t).length,.5),
    intent:{mode:'intent',head:[weights(size,.3),weights(size,.2)],margin:.1}}
  assert.equal(choose(heads,t,'intent'),'guild')
  t.offers.guild.metrics.failed=1
  assert.equal(choose(heads,t,'intent'),'line')
  t.offers.line.metrics.failed=1
  assert.equal(choose(heads,t,'intent'),'base')
})
test('no premature switches on one lucky batch, excess timeouts or a recent stall',()=>{
  const page=(gain,extra=0)=>{
    const st={two:7},base={wins:6,timeouts:1,noise2:0}
    const task={previous:st,rank:st,extend:{two:7+gain},free:st}
    return {live:{base,quote:base,guarded:base,intent:base,
      terrain:{wins:6+gain,timeouts:1+extra,noise2:Math.abs(gain)}},polish:task,rescue:task}
  }
  assert.equal(select([page(9),page(0),page(0)]).polish,'previous')
  const past=[page(3),page(3),page(1)]
  assert.equal(select(past).live,'terrain')
  assert.equal(select([...past,page(3,1)]).live,'base')
  const result=select([...past,page(0),page(0),page(0)])
  assert.equal(result.rescue,'previous')
  assert.ok(result.notes.includes('rescue/extend/stalled'))
})
test('a skipped recruitment window cannot request the outcome of a retry',()=>{
  const t={results:{base:{win:false},get guild(){return forbid()}},enlist:null}
  const q=plans({old:{}},t)
  assert.equal(q.previous.a,'caravan')
  assert.notEqual(q.free.a,q.free.b)
  assert.equal(predict({old:{},live:{}},[t])[0].live.intent,'base')
})
test('missing locations never become zero-distance hits',()=>{
  const ts=[{enlist:{},avenue:{found:0},attack:{nearest:null,first:null}}]
  const r=contact(ts,[{chance:.1}]).all
  assert.deepEqual([r.contact,r.hit,r.first3,r.within3],[1,0,0,0])
})
test('reserve sites for both capitals and the lane, without reading the outcome',()=>{
  const {M,map}=arena(39)
  const field=starts(M,map)
  const zone=[{x:20,y:0},{x:21,y:0},{x:19,y:0}]
  const options=sites(M,field,zone,{defend:.6,raid:.3,cross:.1},3)
  assert.equal(options.length,3)
  assert.deepEqual(options[0],{x:0,y:0,k:'defend'})
  const t={...state(),field,zone,get attack(){return forbid()}}
  const q=propose(M,[0,1,2].map(()=>weights(22,.5)),t)
  assert.equal(q.options.learned.length,zone.length)
  assert.equal(new Set(q.options.full.map(p=>p.x)).size,q.options.full.length)
  const r=evaluate(M,[{attack:{x:0,y:0}}],[q])
  assert.equal(r.original.within3,0)
  assert.equal(r.learned.within3,1)
  assert.equal(r.original.points,r.learned.points)
})
