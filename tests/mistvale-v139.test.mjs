import assert from 'node:assert/strict'
import test from 'node:test'
import {M} from '../scripts/mistvale-v139-runtime.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {advantage} from '../scripts/fit-mistvale-v139.mjs'
import {trainJob,schedule,panel} from '../scripts/mistvale-v139-data.mjs'
import {released,fixtures} from '../scripts/calibrate-mistvale-v139.mjs'

test('Team Q compares equal continuations at zero and penalizes trading an army for a setup',()=>{
  const p={power:120,won:false,out:false}
  const base={first:p,second:p}
  assert.equal(advantage({...base,arm:'buff',priority:100},base,0),0)
  const exposed={first:{...p,power:140},second:{...p,power:600,out:true}}
  assert.ok(advantage(exposed,base,0)<0)
  assert.equal(advantage(exposed,base,0),-advantage(base,exposed,0))
  const win={...base,result:{winner:0,reason:'expedition',outAt:[null,29]}}
  const timeout={...base,result:{winner:null,reason:'timeout',outAt:[null,null]}}
  assert.ok(advantage(win,timeout,0)>0)
  assert.equal(advantage(win,win,0),0)
})

test('Search priority explores options but the selector may abstain or prefer a safer partner',()=>{
  const w={margin:1,trees:[['risk',1,2,0],['kill',.5,0,2]]}
  const risky={priority:50,x:{risk:4,kill:1}}
  const safe={priority:3,x:{risk:1,kill:.8}}
  assert.equal(M.v139Pick([],w),-1)
  assert.equal(M.v139Pick([risky],w),-1)
  assert.equal(M.v139Pick([risky,safe],w),1)
  assert.equal(M.v139Pick([risky,safe],null),-1)
})

test('The original plan remains intact on abstention and queued orders stop at cancellation',async t=>{
  const game=open(trainJob(1,0).config)
  t.after(()=>game.dispose())
  const v=game.view(),old=structuredClone(v)
  const mem={},ref={}
  const a=M.v139Turn(v,{memory:mem,weights:null}),b=M.v138Turn(v,{...M.v138Model,memory:ref})
  assert.equal(a.plan.name,'base')
  assert.deepEqual(mem,ref)
  assert.deepEqual(a.next(v),b.next(v))
  assert.deepEqual(v,old)
  assert.equal(await M.v139Turn(v,M.v139Model,true,()=>false),null)
  let on=true
  const pilot=await M.v139Turn(v,M.v139Model,true,()=>on)
  assert.equal(pilot.next({...v,round:v.round+1}),null)
  assert.equal(pilot.next({...v,seat:v.seat+1}),null)
  on=false
  assert.equal(pilot.next(v),null)
  M.v139Carry(v)
})

test('Hidden opponent health, inventory and random state do not change offers',t=>{
  const job=schedule('head').find(a=>a.config.fog==='all')
  const game=open(job.config)
  t.after(()=>game.dispose())
  const s=game.s
  const unseen=s.units.filter(v=>v.side&&!M.explored(s,v))
  assert.ok(unseen.length)
  const [a,b]=s.units.filter(t=>!t.side&&t.type!=='leader')
  const tile=M.moves(s,a.id,true).find(p=>M.explored(s,p)&&M.distance(a,p)===1)
  assert.ok(tile)
  const v=M.spawn(s,{type:'tidelance',x:tile.x,y:tile.y,z:0,side:1})
  Object.assign(a,{type:'infantry',mp:3})
  Object.assign(b,{type:'infantry',mp:6})
  s.commands[0].points=3
  const before=M.v139Proposals(s)
  assert.ok(before.some(p=>p.target===v.id))
  for(const u of unseen)u.hp=1
  s.gold[1]+=10000
  s.seed=123456
  assert.deepEqual(M.v139Proposals(s),before)
})

test('A disappeared target invalidates only the suffix and returns control to Tides',t=>{
  const game=open({seed:135,size:3,races:[0,4],townLimits:{actions:1,trade:1}})
  t.after(()=>game.dispose())
  const {s}=game
  s.round=17
  s.units=s.units.filter(v=>v.type==='leader')
  const add=(x,y,type,side=0)=>Object.assign(M.spawn(s,{x,y,z:0,type,side}),{ffa:true})
  add(14,7,'archer').mp=0
  add(17,7,'gryphon')
  const target=add(14,10,'tidelance',1)
  const seen=[]
  const driver=M.v139Turn(game.view(),{greedy:true,memory:{},track:k=>seen.push(k)})
  const first=driver.next(game.view())
  assert.equal(first.kind,'move')
  assert.ok(game.act(first))
  s.units=s.units.filter(v=>v.id!==target.id)
  const next=driver.next(game.view())
  assert.ok(next&&next.target!==target.id)
  assert.equal(seen.at(-1),'aura/stop')
  assert.ok(game.act(next))
})

test('The published model and the next sampling pass use the previous fitted weights',()=>{
  const w=M.v139Weights
  assert.deepEqual(w,released())
  const league=new Set(['head','transfer'].flatMap(k=>schedule(k).map(t=>t.config.seed)))
  assert.ok(fixtures().every(t=>!league.has(t.config.seed)))
  assert.ok(Buffer.byteLength(JSON.stringify(w))<180000)
  const first=panel('train/1'),second=panel('train/2')
  assert.ok(first.some(t=>!t.groups.length))
  assert.ok(first.every(t=>t.root.selected.every(([,k])=>k==='base')))
  assert.ok(second.some(t=>t.root.selected.some(([,k])=>k!=='base')))
  const examples=[...first,...second].flatMap(t=>t.groups.flatMap(g=>g.rows.slice(1)))
  const q=examples.map(p=>M.v139Q(p.x,w))
  assert.ok(q.every(Number.isFinite)&&q.some(y=>y>0)&&q.some(y=>y<=0))
  for(const r of examples)for(const k of ['seed','terrainHash','map','race','seat','enemy','winner','rng','round'])
    assert.ok(!(k in r.x))
})
