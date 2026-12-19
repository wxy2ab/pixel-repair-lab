import assert from 'node:assert/strict'
import {test,after} from 'node:test'
import {M,createFFA} from '../scripts/mistvale-free-for-all.mjs'
import {masked} from '../scripts/mistvale-evolution-relief-mask.mjs'
import {visible} from '../scripts/mistvale-evolution-harbor-clear.mjs'
import {publicField} from '../scripts/mistvale-evolution-detach-lanes.mjs'
import {begin,landings,place} from '../scripts/mistvale-evolution-contact-field.mjs'
import {barrage} from '../scripts/mistvale-evolution-cairn-damage.mjs'
import {warning} from '../scripts/mistvale-evolution-cairn-warning.mjs'

const P=masked(visible(M))
const game=createFFA({seed:1,races:[0,0],size:3})
after(()=>game.dispose())
function board(){
  const s=P.v4Visible(game.view())
  const a=s.units.find(u=>u.side&&u.type==='archer')
  const b=s.units.find(u=>!u.side&&u.type==='leader')
  Object.assign(a,{x:2,y:2,acted:true,mp:0})
  Object.assign(b,{x:4,y:3})
  s.units=[a,b]
  for(const k of ['seed','rng','bag'])Object.defineProperty(s,k,{
    enumerable:true,get(){throw Error('Read forbidden field '+k)}
  })
  return {s,a,b}
}
const none={risk:0,threats:[]}

test('an exhausted shooter refreshes and uses only hypothetical supplies',()=>{
  const {s,a,b}=board(),before=structuredClone(s.units)
  const {risk,threats}=warning(P,s)
  assert.equal(threats.length,1)
  const shot=threats[0]
  assert.equal(shot.id,a.id)
  assert.equal(shot.side,a.side)
  assert.ok(risk>.5&&risk<=1)
  assert.equal(risk,shot.kill)
  assert.equal(shot.horns,1)
  assert.equal(shot.refills,0)
  const u={...a,x:shot.x,y:shot.y,mp:0,acted:false,gear:'prism',
    tonic:{item:'hawkbrew',until:s.round+1},training:{skill:'flurry'}}
  const v=Object.create(s,{side:{value:a.side},units:{value:[u,b]}})
  const q=barrage(P,v,u,b,shot.attack,1)
  for(const k of Object.keys(q))assert.equal(shot[k],q[k])
  assert.deepEqual(s.units,before)
})

test('routes can chain two movement refills without bypassing fog',()=>{
  const {s,a,b}=board()
  Object.assign(a,{x:0,y:6})
  Object.assign(b,{x:16,y:6})
  const r=M.stats(a)
  assert.ok(M.distance(a,b)>2*r.mp+r.reach)
  const [shot]=warning(P,s).threats
  assert.equal(shot.refills,2)
  assert.ok(M.distance(shot,b)<=r.reach)
  const {w,h}=P.mapOf(s)
  const mask=new Array(w*h).fill('1')
  for(const p of [a,b])mask[p.y*w+p.x]='0'
  s.fog=[mask.join('')]
  assert.deepEqual(warning(P,s),none)
})

test('active tonic and occupied skill slots cannot be overwritten',()=>{
  const {s,a}=board()
  a.tonic={item:'oakbalm',until:s.round+1}
  a.training={skill:'focus'}
  let calls=0
  const watch=Object.create(P,{forecast:{value:(state,shooter,...args)=>{
    calls++
    assert.equal(shooter.training.skill,'focus')
    assert.equal(shooter.tonic.item,'oakbalm')
    return P.forecast(state,shooter,...args)
  }}})
  warning(watch,s)
  assert.ok(calls>0)
})

test('warning serializes with its five helpers and ranks the strongest threat first',()=>{
  const {s,a}=board()
  s.units.push({...a,id:101,x:7,y:2},{...a,id:102,x:3,y:1})
  const run=Function([begin,landings,place,publicField,barrage,warning]
    .map(t=>t.toString()).join('\n')+'\nreturn warning')()
  const out=run(P,s)
  assert.deepEqual(out,warning(P,s))
  assert.equal(out.threats.length,3)
  assert.equal(out.risk,Math.max(...out.threats.map(t=>t.kill)))
  assert.equal(new Set(out.threats.map(t=>t.id)).size,3)
})

test('no visible shooter or no live leader means no inferred kill',()=>{
  const {s,a,b}=board()
  a.transport={airborne:true}
  assert.deepEqual(warning(P,s),none)
  delete a.transport
  b.hp=0
  assert.deepEqual(warning(P,s),none)
  s.units=[a]
  assert.deepEqual(warning(P,s),none)
})
