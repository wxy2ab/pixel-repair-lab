import test from 'node:test'
import assert from 'node:assert/strict'
import {prefix} from '../scripts/mistvale-evolution-rank-repair-cohort.mjs'
import {order,rank,fit,simulate,features,menus,movable} from '../scripts/mistvale-evolution-rank-repair-policy.mjs'
import {choices,assess,report,select} from '../scripts/mistvale-evolution-rank-repair-fit.mjs'
import {forecast,learnPrices,metered,next} from '../scripts/mistvale-evolution-rank-repair-prices.mjs'
import {calibrate} from '../scripts/mistvale-evolution-rank-repair-meter.mjs'
const game=(cost,win=false)=>({cost,win,accepted:win,hash:win?'won':'failed'})
function row(supply=false){
  const original={seat:0,config:{sides:3,size:3,mode:'city',victory:'leaders',fog:'all'},
    trace:Array.from({length:8},(_,j)=>[0,j+1,{kind:j===0?'hireHero':'end'}]),
    root:{rounds:8,turns:8,score:-.5,timeout:false,attacks:2},
    trials:[{kind:'strategy',round:2,cost:{actions:4},changed:true,gain:.05,after:{turns:9}}]}
  const plan={plans:[supply?{wind:3}:{mentor:3,hires:9}],experiment:{family:'screen'}}
  return {prefix:prefix(original,plan),base:game(8),paid:supply,chain:[game(4),game(6),game(7),game(5,supply)],
    economy:game(8,!supply),tactic:game(11),original,plan}
}
test('legal orders retain the first edit and never spend a whole-game arm twice',()=>{
  assert.equal(menus.length,13)
  assert.equal(new Set(menus).size,13)
  for(const menu of menus){
    assert.match(menu,/^L[LRT]{3}$/)
    for(const k of 'RT')assert.ok(menu.split(k).length<=2)
  }
  assert.throws(()=>simulate(row(),'LRRL'))
})
test('an independent rollout cannot alter which local child is charged next',()=>{
  const r=row(true)
  r.chain[1]=game(6,true)
  const answer=simulate(r,'LRLL')
  assert.equal(answer.spent,18)
  assert.equal(answer.by,'L')
  assert.equal(answer.tries,3)
  assert.equal(simulate(r,'LLLL').spent,10)
  assert.equal(simulate(r,'LLLL').tries,2)
})
test('overshooting first win is not accepted or skipped, exact ceiling is legal',()=>{
  const r=row()
  r.economy=game(21,true)
  const failed=simulate(r,'LRLL')
  assert.equal(failed.win,false)
  assert.equal(failed.used,4)
  assert.equal(failed.spent,25)
  assert.equal(failed.overflow,true)
  assert.equal(failed.tries,2)
  r.economy.cost=20
  assert.equal(simulate(r,'LRLL').win,true)
  r.base.win=true
  assert.equal(simulate(r,'LRLL').spent,0)
  assert.equal(movable(r),false)
})
test('the prefix can be constructed before any alternative continuation exists',()=>{
  const r=row()
  assert.equal(r.prefix.root.hired,1)
  const deny=()=>assert.fail('read a future result')
  Object.defineProperty(r.original.trials,'1',{get:deny})
  Object.defineProperty(r.original,'probe',{get:deny})
  assert.deepEqual(features(prefix(r.original,r.plan)),features(r.prefix))
  assert.ok(!['i','terrain','seat','seed'].some(k=>k in r.prefix))
  const m=fit([row(),row(true)])
  Object.defineProperty(r,'economy',{get:deny})
  Object.defineProperty(r,'tactic',{get:deny})
  Object.defineProperty(r.chain,'1',{get:deny})
  assert.deepEqual(choices(m,[r]),[order(m,r.prefix)])
})
test('the ranking learns different priorities from resource and supply comparisons',()=>{
  const training=Array.from({length:48},(_,j)=>row(!!(j%2)))
  const model=fit(training)
  assert.deepEqual(model,fit(training))
  const rows=[row(),row(true)],orders=choices(model,rows)
  assert.deepEqual(orders,['LRLL','LLLL'])
  assert.equal(rank(model,rows[0].prefix).length,menus.length)
  const records=assess(rows,model,orders)
  assert.equal(report(records).vsBaseline.net,1)
  rows[0].paid=true
  assert.throws(()=>assess(rows,model,orders))
  assert.throws(()=>select([{summary:{stage:18}}]))
})
test('a price stop never reads future costs and a common first trial always counts',()=>{
  const prices=learnPrices([row()])
  const r=row()
  r.chain[0].cost=22
  r.prefix.first.cost=22
  assert.equal(forecast(prices,r.prefix,'R',1),8)
  for(const key of ['economy','tactic'])
    Object.defineProperty(r,key,{get:()=>assert.fail('unrequested whole replay')})
  Object.defineProperty(r.chain,'1',{get:()=>assert.fail('unrequested next trial')})
  const stopped=metered(r,'LRLL',prices,{factor:.9,reserve:0})
  assert.equal(stopped.stopped,true)
  assert.equal(stopped.tries,1)
  assert.equal(stopped.spent,22)
  assert.equal(stopped.receipt[1].left,2)
  assert.equal(stopped.receipt[1].token,null)
})
test('keeping the local option may restore the original order without skipping a local child',()=>{
  const prices=learnPrices([row()])
  const r=row(true)
  r.chain[0].cost=13
  r.prefix.first.cost=13
  r.chain[1]=game(6,true)
  const decision=next(prices,r.prefix,'LRLL',['L'],13,{factor:1,reserve:1})
  assert.deepEqual([decision.order,decision.token,decision.restored],['LLLL','L',true])
  const kept=metered(r,'LRLL',prices,{factor:1,reserve:1})
  assert.equal(kept.win,true)
  assert.equal(kept.spent,19)
  assert.equal(kept.by,'L')
})
test('unexpected cost overruns are charged in full and cannot credit a late win',()=>{
  const prices=learnPrices([row()])
  const r=row()
  r.economy=game(24,true)
  const q=metered(r,'LRLL',prices,{factor:1,reserve:0})
  assert.equal(q.receipt[1].price,8)
  assert.equal(q.spent,28)
  assert.equal(q.overflow,true)
  assert.equal(q.win,false)
  assert.throws(()=>calibrate([{summary:{stage:18}}],12))
})
test('a zero price factor reproduces all 13 legacy order budgets exactly',()=>{
  const prices=learnPrices([row(),row(true)])
  for(const r of [row(),row(true)])for(const schedule of menus){
    const old=simulate(r,schedule),answer=metered(r,schedule,prices,{factor:0,reserve:0})
    for(const k of ['spent','win','by','tries','overflow'])assert.equal(answer[k],old[k])
  }
})
