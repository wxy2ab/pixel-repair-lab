import test from 'node:test'
import assert from 'node:assert/strict'
import {analyze,category,cost,contrast,exposure,riskSet,unique,validate,windows}
  from '../scripts/mistvale-evolution-adapt-economy.mjs'

function frame(round=7){
  return {round,firstContact:0,firstLoss:0,losses:0,stock:{gold:30,wood:0,stone:0,metal:0,gem:0,crystal:0},
    items:{},units:5,hp:150,heroes:0,income:20,points:2,buildings:3,
    totals:{end:round-1},expenses:{},purchases:{}}
}
function row(terrain,seat,win,frames=[frame()]){
  return {terrain,index:33,seat,players:2,hash:terrain+'-'+seat,frames,rule:{mode:'war'},label:{win,timeout:false}}
}
test('Pay each resource in its own units and exclude positive flows',()=>{
  const f=frame()
  assert.deepEqual(cost(f.stock,{...f.stock,wood:4,gold:21}),{...f.stock,gold:9})
  assert.equal(category({kind:'economy',op:'capital'}),'construction')
  assert.equal(category({kind:'economy',op:'craft'}),'craft')
  assert.equal(category({kind:'use'}),null)
  assert.equal(category({kind:'hireHero'}),'hireHero')
})
test('Identical full games are counted once, independent of labels and row order',()=>{
  const a=row('a',0,true),b=row('a',1,false)
  b.hash=a.hash
  validate([a,b])
  const chosen=unique([a,b])[0].seat
  a.label.win=false;b.label.win=true
  assert.deepEqual(unique([b,a]).map(t=>t.seat),[chosen])
  assert.throws(()=>unique([a,{...b,terrain:'other'}]))
  assert.throws(()=>validate([a,a]))
  assert.throws(()=>validate([a,{...b,frames:[frame(13)]}]))
})
test('Only turns entered are at risk. The same prefix cannot change with later play',()=>{
  const a=row('a',0,true),b=row('a',1,false,[frame(),frame(13)])
  const flags=riskSet([a,b],7).map(x=>x.flags)
  b.frames[1].purchases.recruit=100
  b.label.win=true
  assert.deepEqual(riskSet([a,b],7).map(x=>x.flags),flags)
  const report=analyze([a,b],13)
  assert.deepEqual(report.eligible,{n:1,wins:1,rate:1})
  assert.deepEqual(report.excluded,{n:1,wins:1,rate:1})
  assert.equal(report.flags.recruited3.yes.n,1)
  assert.throws(()=>riskSet([b],8))
})
test('Net cash removes current income and replacement uses interval deltas only',()=>{
  const f=frame(13),p=frame()
  p.purchases={recruit:1,hireHero:2};p.losses=5
  f.purchases={recruit:4,hireHero:7};f.losses=13
  const x=exposure(f,p)
  assert.equal(x.stock30,true)
  assert.equal(x.carry10,true)
  assert.equal(x.carry20,false)
  assert.equal(x.lost8,true)
  assert.equal(x.replenished,false)
  f.purchases.recruit++
  assert.equal(exposure(f,p).replenished,true)
})
test('Map contrasts weight each mixed map once and omit maps with only one exposure',()=>{
  const xs=[['a',1,1],['a',0,0],['b',1,0],['b',0,1],['b',0,1],['c',1,1]].map(
    ([terrain,high,win])=>({t:{terrain,label:{win}},flags:{high}}))
  assert.deepEqual(contrast(xs,'high'),{mixed:2,n:5,positive:1,negative:1,delta:0,se:1})
  assert.equal(contrast(xs.slice(-1),'high').delta,null)
})
test('Order timing counts distinct actors, earlier crafts and no orders from the cutoff',()=>{
  const M={skills:{fire:{kind:'attack'},ward:{kind:'buff'}}}
  const trace=[],a=(r,action)=>trace.push([1,r,action]),fire=id=>({kind:'attack',id})
  const item='skyhorn',craft={kind:'economy',op:'craft',type:item}
  for(let r=1;r<=7;r++){
    trace.push([0,r,craft])
    if(r===2){a(r,craft);a(r,{kind:'use',item});a(r,fire(1));a(r,fire(2))}
    if(r===3)a(r,craft)
    if(r===5){
      a(r,fire(7));a(r,{kind:'order',order:'charge'});a(r,{kind:'use',item})
      a(r,fire(8));a(r,fire(8));a(r,{kind:'skill',skill:'fire',id:9});a(r,{kind:'skill',skill:'ward',id:10})
    }
    if(r===7)a(r,{kind:'use',item})
    a(r,{kind:'end'})
  }
  const f=frame()
  f.totals['use/skyhorn']=2
  const x=windows(M,trace,1,[f])[0]
  assert.equal(x.flags.burst3,true)
  assert.equal(x.flags.chargeBurst,false)
  assert.equal(x.flags.priorCraftUsed,true)
  assert.equal(x.flags.priorCraftBurst,false)
  assert.equal(x.turns[1].uses[0].earlier,false)
  assert.equal(x.turns[4].uses[1].after,2)
  assert.equal(x.turns[4].uses[1].earlier,true)
})
