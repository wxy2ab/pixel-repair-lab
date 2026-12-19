import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {landings,place,begin} from '../scripts/mistvale-evolution-contact-field.mjs'

function field(t,fog='off'){
  t.after(installKnownForts(M))
  const game=open({seed:135,size:3,races:[0,1],fog})
  t.after(()=>game.dispose())
  return game
}
const at=(p,q)=>M.distance(p,q)===0
const archer=(s,side=0)=>s.units.find(u=>u.side===side&&u.type==='archer')

test('the root keeps the live overlay, lists legal paths and flags special cells without dropping them',t=>{
  const g=field(t),s=M.v4Visible(g.view()),u=archer(s)
  const all=M.moves(s,u.id,false),out=landings(M,s,u.id,{root:true})
  assert.deepEqual(out[0],{x:u.x,y:u.y,z:u.z??0,cost:0,hold:true,special:false,path:[]})
  assert.deepEqual(out.slice(1).map(({special,hold,...p})=>p),all)
  assert.ok(out.some(p=>p.special))
  assert.ok(out.every(p=>!p.special||!p.hold))
  assert.deepEqual(landings(M,s,archer(s,1).id),[])
  const p=out.find(q=>!q.hold&&!q.special),before=structuredClone(s)
  const next=place(s,u.id,p),v=archer(next)
  assert.equal(next.ffaId,s.ffaId)
  assert.notEqual(next.config,s.config)
  assert.ok(at(v,p))
  assert.equal(v.mp,u.mp-p.cost)
  assert.deepEqual(s,before)
  assert.deepEqual(place(s,u.id,out[0]).units,before.units)
  assert.throws(()=>place(s,u.id,{...p,cost:u.mp+1}),/budget/)
  g.act({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z})
  assert.equal(archer(g.s).mp,v.mp)
  assert.ok(at(archer(g.s),v))
})

test('the public forecast detaches the FFA board and honors a nonzero active side',t=>{
  const s=M.v4Visible(field(t).view()),v=archer(s,1)
  // Merely switching side with the live config still asks the real side zero.
  assert.equal(M.moves({...s,side:1},v.id,false).length,0)
  assert.equal(landings(M,{...s,side:1},v.id,{root:true}).length,1)
  assert.ok(landings(M,{...s,side:1},v.id).length>1)
  const next=begin(M,s,1,s.round)
  assert.notEqual(next.config,s.config)
  assert.equal(next.ffaId,s.ffaId)
  assert.equal(next.side,1)
  const legal=M.moves(next,v.id,false),options=landings(M,next,v.id)
  assert.ok(legal.length>1)
  assert.equal(options.length,legal.length+1)
  const dest=options.find(p=>!p.hold&&!p.special)
  const moved=place(next,v.id,dest)
  assert.ok(at(archer(moved,1),dest))
  assert.ok(at(archer(next,1),v))
  // A projected friendly blocker must disappear from the landing list.
  const other=next.units.find(u=>u.side===1&&u.id!==v.id)
  Object.assign(other,{x:dest.x,y:dest.y,z:dest.z})
  assert.ok(!landings(M,next,v.id).some(p=>at(p,dest)))
})

test('fog excludes a path with an unseen intermediate step even when its destination is known',t=>{
  const g=field(t,'all'),u=archer(g.s),map=M.mapOf(g.s)
  const dest=M.moves(g.s,u.id,false).find(p=>p.path.length>=3)
  const hidden=dest.path[1],i=map.w*hidden.y+hidden.x
  g.s.fog=['0'.repeat(i)+'1'+'0'.repeat(map.w*map.h-i-1)]
  const s=M.v4Visible(g.view())
  assert.ok(M.explored(s,dest))
  assert.ok(M.moves(s,u.id,false).some(p=>at(p,dest)))
  const choices=landings(M,s,u.id,{root:true})
  assert.ok(!choices.some(p=>at(p,dest)))
  assert.ok(choices.every(p=>p.path.every(q=>M.explored(s,q))))
})

test('begin expires statuses and orders and restores the active side without healing or RNG access',t=>{
  const s=M.v4Visible(field(t).view()),ally=archer(s),foe=archer(s,1)
  for(const u of [ally,foe])Object.assign(u,{acted:true,mp:0,order:'ward',sp:1,hp:8,
    effects:[{skill:'ward',until:2},{skill:'rally',until:3}],tonic:{item:'veilmist',until:1}})
  const before=structuredClone(s.units)
  const forbidden={enumerable:true,get(){throw Error('Private random source')}}
  for(const [obj,key] of [[s,'rng'],[s,'seed'],[s.eco,'rng'],[s.config,'seed']])
    Object.defineProperty(obj,key,forbidden)
  const next=begin(M,s,0,2),a=archer(next),f=archer(next,1)
  assert.equal(a.mp,M.stats(a).mp)
  assert.equal(a.acted,false)
  assert.equal(a.hp,8)
  assert.equal(a.sp,1+M.skillRegen(next,a))
  assert.equal(a.order,undefined)
  assert.deepEqual(a.effects.map(e=>e.skill),['rally'])
  assert.equal(a.tonic,undefined)
  assert.deepEqual([f.mp,f.acted,f.sp,f.order,f.effects.length],[0,true,1,'ward',2])
  const enemyTurn=begin(M,next,1,2)
  assert.ok(landings(M,enemyTurn,f.id).length>1)
  assert.equal(archer(enemyTurn,1).effects.length,1)
  assert.deepEqual(s.units,before)
  assert.equal(place(next,a.id,landings(M,next,a.id)[0]).ffaId,s.ffaId)
})

test('the three exported functions can each run offline without module closures',t=>{
  const s=M.v4Visible(field(t).view())
  const portable=fn=>runInNewContext('('+fn.toString()+')')
  const next=portable(begin)(M,s,1,s.round),u=archer(next,1)
  const [hold,...moves]=portable(landings)(M,next,u.id)
  assert.ok(hold.hold&&moves.length)
  const p=moves.find(t=>!t.special)
  assert.ok(at(archer(portable(place)(next,u.id,p),1),p))
})
