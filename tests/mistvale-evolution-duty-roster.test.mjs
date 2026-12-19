import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {roster} from '../scripts/mistvale-evolution-duty-roster.mjs'

const M=runtime(),inline=runInNewContext('('+roster.toString()+')')
function board(t,fog='off'){
  const g=open({seed:135,size:3,races:[0,4,1,2],fog})
  t.after(()=>g.dispose())
  return g
}
const at=(rows,u)=>rows.find(r=>r.id===u.id)
function checked(v,p=null,prev=[]){
  const copy=structuredClone([v,p,prev]),rows=roster(M,v,p,prev)
  assert.deepEqual(structuredClone(inline(M,v,p,prev)),rows)
  assert.deepEqual(JSON.parse(JSON.stringify(rows)),rows)
  assert.deepEqual([v,p,prev],copy)
  const visible=M.v4Visible(v).units
  assert.deepEqual(rows.map(r=>r.id),visible.filter(u=>!u.side&&u.hp>0).map(u=>u.id))
  for(const r of rows){
    const u=visible.find(u=>u.id===r.id)
    assert.ok(r.partner===null||r.partner!==r.id&&rows.some(b=>b.id===r.partner))
    assert.ok(r.target===null||visible.some(b=>b.side&&b.hp>0&&b.id===r.target))
    assert.equal(r.screen,['line','armor'].includes(M.formation(u)))
    assert.equal(r.heal,M.stats(u).heal)
    if(r.role==='guard')assert.ok(r.screen)
    if(r.role==='medic')assert.ok(r.heal>0)
    for(const k of ['power','mobility','reach','hpRatio','priority'])assert.ok(Number.isFinite(r[k]))
  }
  return rows
}

test('overlapping duties preserve several screens and archers, and reassign a fallen escort',t=>{
  const g=board(t,'all'),v=g.view(),ours=v.units.filter(u=>!u.side)
  const [lord,line,archer,healer]=ours
  const extra={...line,id:101},bow={...archer,id:102}
  v.units.push(extra,bow)
  const rows=checked(v)
  assert.equal(rows.filter(r=>r.screen).length,2)
  assert.equal(rows.filter(r=>r.role==='ranged').length,2)
  assert.equal(at(rows,healer).role,'medic')
  assert.equal(at(rows,lord).role,'lord')
  assert.equal(at(rows,line).role,'guard')
  assert.equal(at(rows,extra).role,'front')
  line.hp=0
  const next=checked(v,null,rows)
  assert.equal(at(next,extra).role,'guard')
  assert.equal(at(next,lord).partner,extra.id)
  assert.ok(next.every(r=>r.partner!==line.id))
  v.units=v.units.filter(u=>u.type==='rider'||u.type==='leader')
  const short=checked(v,null,next)
  assert.equal(short.find(t=>t.role==='front').screen,false)
  assert.ok(!short.some(t=>t.role==='guard'||t.role==='medic'))
})

test('recovery persists until healed, and a passive healer pairs with the wounded unit',t=>{
  const v=board(t,'all').view(),[lord,shield,bow,medic]=v.units.filter(u=>!u.side)
  bow.hp=3
  const wounded=checked(v)
  assert.equal(at(wounded,bow).role,'recover')
  assert.equal(at(wounded,bow).partner,medic.id)
  assert.equal(at(wounded,medic).partner,bow.id)
  bow.hp=14
  assert.equal(at(checked(v,null,wounded),bow).role,'recover')
  assert.equal(at(checked(v),bow).role,'ranged')
  bow.hp=M.stats(bow).hp
  lord.hp=2
  const healed=checked(v,null,wounded)
  assert.equal(at(healed,bow).role,'ranged')
  assert.equal(at(healed,lord).role,'lord')
  assert.equal(at(healed,shield).partner,lord.id)
})

test('equipment, buffs, promotion progress, SP and the forecast change the assessment',t=>{
  const v=board(t,'all').view(),[,shield,bow]=v.units.filter(u=>!u.side)
  const base=at(checked(v),bow)
  bow.gear='keenlens'
  const lens=at(checked(v),bow)
  assert.ok(lens.power>base.power)
  bow.effects=[{skill:'rally',source:shield.id,until:v.round+1}]
  const boosted=at(checked(v),bow)
  assert.ok(boosted.power>lens.power)
  bow.xp=11
  const ready=at(checked(v),bow)
  assert.ok(ready.priority>boosted.priority)
  const near=checked(v,{chance:.95,zones:[{own:{x:bow.x,y:bow.y},side:1}]})
  assert.ok(at(near,bow).priority>ready.priority)
  shield.learned=['cometfall']
  shield.sp=M.skillCap(shield)
  assert.equal(at(checked(v),shield).reach,M.skills.cometfall.reach)
  shield.sp=0
  assert.equal(at(checked(v),shield).reach,1)
})

test('a visible attacker attracts a guard and disappears from the plan under fog',t=>{
  const v=board(t).view(),[lord,guard,bow]=v.units.filter(u=>!u.side)
  const archer=v.units.find(u=>u.side===1)
  Object.assign(archer,{type:'archer',x:14,y:10})
  Object.assign(lord,{x:14,y:7})
  Object.assign(guard,{x:14,y:8})
  Object.assign(bow,{x:13,y:7})
  v.units=[lord,guard,bow,archer]
  const before=checked(v)
  assert.equal(at(before,guard).target,archer.id)
  assert.equal(at(before,guard).partner,lord.id)
  const map=M.mapOf(v),m=map.layers[0],mask=Array(m.w*m.h).fill('1')
  for(const u of [lord,guard,bow])mask[u.y*m.w+u.x]='0'
  v.fog=[mask.join('')]
  const after=checked(v,null,before)
  assert.ok(after.every(a=>a.target===null))
  assert.ok(at(before,lord).priority>at(after,lord).priority)
  const denied=()=>assert.fail('private information or forbidden engine action')
  const tiles=m.tiles.map((row,y)=>new Proxy([...row],{get(row,x){
    if(mask[y*m.w+Number(x)]==='1')denied()
    return row[x]
  }}))
  const engine={...M,moves:denied,act:denied,mapOf:()=>({...map,layers:[{...m,tiles}]})}
  for(const [o,k] of [[v,'rng'],[v,'seed'],[v.eco,'rng'],[v.config,'seed'],[archer,'hp'],[archer,'gear']])
    Object.defineProperty(o,k,{get:denied})
  assert.deepEqual(roster(engine,v,null,before),after)
})
