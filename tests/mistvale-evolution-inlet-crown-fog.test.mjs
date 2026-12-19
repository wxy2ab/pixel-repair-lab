import test from 'node:test'
import assert from 'node:assert/strict'
import {createRisk} from '../scripts/mistvale-evolution-inlet-crown-fog.mjs'
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {setPriority,constants} from 'node:os'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual
const M={
  distance:(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y),Math.abs(a.x+a.y-b.x-b.y)),
  v4Visible:v=>v,explored:(v,t)=>!v.fog||t.x<v.boundary,
  mapOf:()=>({w:30,h:25,get tiles(){throw Error('unexplored tile')}}),
  stats:u=>({mp:u.speed??5,reach:2}),formation:u=>u.role??'line'
}
const point={x:14,y:11,z:0}
const unit=(x,id=1)=>({x,y:11,z:0,hp:20,id,side:1})
function turn(round,units,boundary=30){
  const v={round,seat:0,side:0,fog:boundary!==30,units,boundary}
  for(const k of ['rng','seed','commands','bag','gold'])Object.defineProperty(v,k,{get(){throw Error(k)}})
  return v
}
test('counts only a legal distance band and no assumed enemy order pool',()=>{
  const risk=createRisk(M)
  const s=turn(1,[unit(7),unit(6,2),unit(4,3),unit(3,4)])
  risk.observe(s)
  const r=risk.risk(s,point)
  eq([r.visible,r.direct,r.march,r.remembered,r.closing],[4,1,2,0,0])
  eq([r.fog,r.edge,r.exposure],[0,8,0])
  assert.ok(r.extra>0&&r.total>1)
  eq(Object.keys(r).length,12)
  assert.ok(Object.values(r).every(Number.isFinite))
})
test('unknown troops, undiscovered terrain and private state are never read',()=>{
  const ghost={x:20,y:11,z:0}
  for(const k of ['id','side','type','hp','speed'])Object.defineProperty(ghost,k,{get(){throw Error(k)}})
  const v=turn(1,[unit(10),ghost],17)
  const r=createRisk(M);r.observe(v)
  const a=r.risk(v,point)
  eq(a.visible,1)
  eq(a.edge,3)
  assert.ok(a.fog>0&&a.exposure>0)
  eq(a,r.risk(turn(1,[unit(10)],17),point))
  eq(r.risk(turn(1,[],30),point).fog,0)
})
test('last observed trajectory is copied, one update per turn, lost contact expires',()=>{
  const t=unit(25),r=createRisk(M)
  r.observe(turn(1,[t]))
  t.x=22
  const v=turn(2,[t])
  r.observe(v);r.observe(turn(2,[]))
  const active=r.risk(v,point)
  eq(active.closing,1);eq(active.intent,1)
  const lost=turn(3,[],18)
  r.observe(lost);eq(r.risk(lost,point).remembered,1)
  const end=turn(5,[],18)
  r.observe(end);eq(r.risk(end,point).remembered,0)
})
test('independent histories, seat changes and hypothetical moves never contaminate memory',()=>{
  const a=createRisk(M),b=createRisk(M),v=turn(1,[unit(24)])
  a.observe(v);const q=turn(2,[unit(22)])
  a.observe(q);b.observe(q)
  eq(a.risk(q,point).closing,1);eq(b.risk(q,point).closing,0)
  const z={...q,seat:1};a.observe(z)
  eq(a.risk(z,point).closing,0)
  assert.throws(()=>a.observe({...z,side:1}))
  const ally={...unit(13),side:0}
  const current=turn(3,[ally]);a.observe(current)
  eq(a.risk(current,point).screen,1)
  eq(a.risk(current,{...point,id:ally.id}).screen,0)
  ally.x=2
  eq(a.risk(current,point).screen,0)
})
test('archived 24-map SEARCH counterfactuals remain deduplicated and capture a move / march / move attack',()=>{
  const folder=new URL('../training/mistvale/evolution/inlet-crown-fog/',import.meta.url)
  const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
  const key=hash(['-audit',''].map(k=>hash(readFileSync(new URL('../scripts/mistvale-evolution-inlet-crown-fog'+k+'.mjs',import.meta.url),'utf8'))))
  assert.ok(readdirSync(folder).includes(key))
  const get=k=>JSON.parse(readFileSync(new URL(key+'/'+k+'.json',folder),'utf8'))
  const data=get('records'),s=get('summary')
  eq([hash(data),data.length,s.maps,s.seats,s.trials,s.active],[s.hash,s.unique.n,24,48,144,88])
  eq(data.length,new Set(data.map(t=>t.id)).size)
  const r=data.find(t=>t.i===7320&&t.seat===0&&t.arms.some(a=>a.arm==='brace'))
  const h=r.hits.find(t=>t.id===26)
  eq([h.kind,h.march,h.visible.excess],['march',true,1])
  eq(h.commands.map(t=>t.j),[443,453,454,455])
  assert.ok(r.after.march>=1&&r.after.closing>=1)
})
