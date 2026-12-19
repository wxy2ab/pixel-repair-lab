import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {evaluate} from '../scripts/mistvale-evolution-adapt-situation.mjs'
import {roster} from '../scripts/mistvale-evolution-duty-roster.mjs'
import {travel} from '../scripts/mistvale-evolution-march-field.mjs'
import {publicField} from '../scripts/mistvale-evolution-detach-lanes.mjs'

const M=runtime()
const portable=runInNewContext('(()=>{'+[roster,travel,publicField].join('\n')+
  '\nreturn '+evaluate.toString()+'})()')
function fixture(t,fog){
  const g=open({seed:135,size:3,races:[0,4,1,2],fog})
  t.after(()=>g.dispose())
  const foe=g.s.units.find(u=>u.side===3)
  return {g,foe}
}
for(const fog of ['off','partial','all'])test('defensive recommendation is legal on a live '+fog+' board',t=>{
  const {g,foe}=fixture(t,fog)
  Object.assign(foe,{x:26,y:4})
  const live=g.view(),copy=structuredClone(live)
  const result=evaluate(M,live)
  assert.deepEqual(live,copy)
  assert.deepEqual(JSON.parse(JSON.stringify(result)),result)
  assert.deepEqual(structuredClone(portable(M,live)),result)
  assert.ok(result.defending&&result.strong)
  const {move,deployment:p}=result
  assert.deepEqual(p.action,move)
  assert.ok(p.score>0&&p.after.defense>p.before.defense&&p.after.direct<=p.before.direct)
  const actor=live.units.find(u=>u.id===move.id)
  assert.equal(actor.side,0)
  assert.notEqual(actor.type,'leader')
  const dest=M.moves(live,move.id).find(q=>!M.distance(q,move))
  assert.ok(dest&&dest.path.every(q=>M.explored(live,q)))
  assert.ok(g.act(move))
  assert.equal(M.distance(g.s.units.find(u=>u.id===move.id),move),0)
})
test('late encounters are refreshed and visibility loss clears the target',t=>{
  const {g,foe}=fixture(t,'all')
  g.s.round=40
  Object.assign(foe,{x:26,y:4})
  const at=evaluate(M,g.view())
  assert.ok(at.defending&&at.zones.length)
  assert.ok(at.roles.some(r=>r.target===foe.id))
  g.s.round++
  Object.assign(foe,{x:2,y:18})
  const clear=evaluate(M,g.view(),at)
  assert.ok(!clear.zones.length&&!clear.strong&&!clear.defending&&!clear.move)
  assert.ok(clear.roles.every(r=>r.target===null))
  assert.ok(clear.teams.every(q=>q.intent==='unknown'))
  assert.ok(clear.history.every(u=>!u.side))
})
test('friend and enemy approach are distinguished, with new roles after casualties',t=>{
  const {g,foe}=fixture(t,'off')
  const v=g.view()
  v.units=v.units.filter(u=>!u.side||u.id===foe.id)
  const enemy=v.units.find(u=>u.side)
  Object.assign(enemy,{x:18,y:4})
  const prior=evaluate(M,v),saved=structuredClone(prior)
  const shield=prior.roles.find(r=>r.screen)
  v.round++
  v.units=v.units.filter(u=>u.id!==shield.id)
  enemy.x+=4
  const next=evaluate(M,v,prior)
  assert.ok(next.teams[0].advance>0&&next.teams[0].tracked===1)
  assert.ok(next.roles.every(r=>r.id!==shield.id&&r.partner!==shield.id))
  assert.deepEqual(prior,saved)
  assert.equal(evaluate(M,v,next).teams[0].tracked,0)
  v.round++
  enemy.x-=4
  assert.ok(evaluate(M,v,next).teams[0].advance<0)
})
test('masked cells, hidden enemies, random values and map identity cannot enter a decision',t=>{
  const {g,foe}=fixture(t,'all')
  Object.assign(foe,{x:26,y:4})
  const v=g.view(),expected=evaluate(M,v)
  const fail=()=>{throw Error('private read')}
  for(const [obj,k] of [[v,'rng'],[v,'seed'],[v.config,'seed']])Object.defineProperty(obj,k,{get:fail})
  const map=M.mapOf(v),layer=map.layers[0]
  const tiles=layer.tiles.map((row,y)=>new Proxy(Array.from(row),{
    get(a,k){
      if(typeof k==='string'&&/^\d+$/.test(k)&&!M.explored(v,{x:+k,y,z:0}))fail()
      return a[k]
    }
  }))
  const proxy=Object.create(M)
  proxy.mapOf=()=>({...map,layers:[{...layer,tiles}]})
  proxy.moves=fail
  assert.deepEqual(evaluate(proxy,v),expected)
  const unseen=g.s.units.find(u=>u.side&&!M.explored(v,u))
  unseen.hp=1
  assert.deepEqual(evaluate(M,g.view()),expected)
})
