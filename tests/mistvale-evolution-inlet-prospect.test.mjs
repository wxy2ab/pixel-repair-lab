import test from 'node:test'
import assert from 'node:assert/strict'
import {attack,life,frame,trajectory} from '../scripts/mistvale-evolution-inlet-prospect-state.mjs'
import {route} from '../scripts/mistvale-evolution-inlet-prospect-policy.mjs'
import {empty} from '../scripts/mistvale-evolution-inlet-contact-model.mjs'
import {columns,predict} from '../scripts/mistvale-evolution-inlet-prospect-value.mjs'
import {foldOf,dataset,sample,metrics,fit} from '../scripts/mistvale-evolution-inlet-prospect-train.mjs'

const r={hp:51,mp:5,reach:2,attacks:[{damage:8,strikes:3,reach:1},{damage:6,strikes:2,reach:2}]}
const P={distance:(a,b)=>Math.abs(a.x-b.x),formation:()=>'',v4Visible:v=>v,
  stats:u=>{assert.ok(!u.hidden);return r},explored:(s,u)=>!u.hidden,evasion:()=>0,
  townLimits:()=>({actions:2}),income:()=>8,capitalLevel:()=>1}
const unit=(side,x)=>({side,x,type:'leader',mp:5,hp:40})
function position(){
  return {round:1,units:[unit(0,0),unit(1,12)],bag:{tailwind:1},fog:true,
    config:{sides:2,richness:2,fog:'all'},commands:[{points:1}],gold:[10]}
}
const features=()=>trajectory()(frame(P,position()))
test('range of every weapon is evaluated separately before and after a refill',()=>{
  const a={u:unit(0,0),r}
  const volley=x=>attack(P,a,{u:unit(1,x),guards:[],evasion:0},true).damageByRefill
  assert.deepEqual(volley(12),[0,12,24,24])
  assert.deepEqual(volley(7),[12,24,24,24])
  assert.deepEqual(volley(22),[0,0,0,12])
  const v=position()
  v.units.push({...unit(0,0),type:'archer'})
  assert.equal(frame(P,v).burst,.6)
  v.units[2].acted=true
  assert.equal(frame(P,v).burst,.3)
})
test('phoenix revives both sides at half unequipped health rounded up',()=>{
  const v=position()
  for(const u of v.units){
    u.gear='phoenix'
    assert.equal(life(P,{u}),66)
  }
  const x=frame(P,v)
  assert.equal(x.oneRefill,x.burst)
  assert.equal(x.burst,.1818)
})
test('hidden units, ids and seed have no effect, history uses only previous turns',()=>{
  const v=position(),extend=trajectory(),x=frame(P,v)
  v.units.push({...unit(2,1),hidden:true})
  v.config.seed=123
  v.units[0].id=70
  assert.deepEqual(frame(P,v),x)
  for(let i=1;i<=5;i++){
    const f=extend({...x,round:i,hp:i*i})
    assert.equal(f.change_hp,i*i-Math.max(1,i-3)**2)
  }
  assert.throws(()=>extend({...x,round:5}))
  assert.deepEqual(columns(features()),columns({...features(),win:true,i:42,winner:0,offset:5}))
})
test('fold boundaries, terrain exclusion, seat weight and deterministic ridge fit',()=>{
  assert.deepEqual([184,188,189,200,204,205,210].map(foldOf),[0,0,1,3,4,5,5])
  assert.throws(()=>foldOf(211))
  const x=features()
  const m={index:184,i:1,terrain:'A',players:2,rows:[0,1].map(seat=>({seat,y:{winner:0,win:seat===0},
    observations:Array.from({length:seat===0?4:1},(_,i)=>({x:{...x,round:i+1,hp:seat?5:60}}))}))}
  assert.throws(()=>dataset([m,{...m,i:2}]))
  assert.throws(()=>dataset([{...m,i:6661}]))
  const rows=sample(dataset([m]))
  assert.equal(rows[0].weight*4,rows[4].weight)
  const model=fit(rows)
  assert.deepEqual(model,fit(rows))
  assert.ok(predict(model,{...x,hp:60})>predict(model,{...x,hp:5}))
  assert.throws(()=>predict({weights:[]},x))
})
test('metrics give maps equal weight, count ties as half',()=>{
  const a={i:1,k:0,p:.5,base:.5,y:1},b={i:2,k:0,p:0.1,base:.5,y:0}
  assert.equal(metrics([a,a,a,b]).model,.13)
  assert.equal(metrics([a,b]).turnAUC,1)
  assert.equal(metrics([a,{...b,p:.5}]).turnAUC,.5)
  assert.equal(metrics([]),null)
})
test('a strong baseline is protected, recovery can be selected separately',()=>{
  const long=empty(),model={long,recent:long,head:'balanced'}
  long.arms.paired.live.all={n:20,q:20,s:20}
  const x={players:3,flags:'111',counter:0,order:1,visible:4,own:6,ranged:3}
  assert.equal(route(model,x,.9).live,'paired')
  assert.equal(route(model,x,.9).selective,'base')
  assert.equal(route(model,x,.33).selective,'paired')
  model.head='base'
  assert.equal(route(model,x,.01).recover,'paired')
  assert.equal(route(model,null,null).selective,'base')
  assert.throws(()=>route(model,x,NaN))
})
