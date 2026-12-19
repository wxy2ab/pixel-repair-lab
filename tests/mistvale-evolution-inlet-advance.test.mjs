import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {first,state,step,ready} from '../scripts/mistvale-evolution-inlet-advance-policy.mjs'
import {root as bank} from '../scripts/mistvale-evolution-inlet-advance-bank.mjs'
import {root as flow} from '../scripts/mistvale-evolution-inlet-advance-flow.mjs'
import {load} from '../scripts/mistvale-evolution-inlet-advance-fit.mjs'
import {features,choose} from '../scripts/mistvale-evolution-inlet-advance-value.mjs'
import {liveFit,accept,assess,pause,reference,order} from '../scripts/mistvale-evolution-inlet-advance-learn.mjs'
import {assign,update,summary} from '../scripts/mistvale-evolution-inlet-advance-roll.mjs'
import {decide} from '../scripts/mistvale-evolution-inlet-advance-delay.mjs'
import {openings,recovery,recipe,learn,context,order as rank} from '../scripts/mistvale-evolution-inlet-advance-procure.mjs'
import {statistics} from '../scripts/mistvale-evolution-inlet-advance-match.mjs'

const eq=assert.deepEqual
const data=load(),{rows,heads}=data
const x=rows[0].trigger.x
test('paired training includes prior wins, harmful departures and skipped actions',()=>{
  eq(rows.length,91)
  const a=rows.slice(0,43),b=rows.slice(43),ids=new Set(a.map(t=>t.i))
  assert.ok(b.every(t=>!ids.has(t.i)))
  const r=assess(liveFit(a),b)
  eq(r,data.result.evaluation)
  eq([r.n,r.old,r.gained,r.lost,r.wins,accept(r)],[48,35,1,5,31,false])
  eq(accept({...r,gained:6,timeout:1}),false)
  eq(assess(data.model,rows).chosen,11)
  eq(liveFit([rows[0],rows[0]]).evidence.together<=1,true)
})
test('an opening is public and consumed once even when declined',()=>{
  const memory=state(),quiet={...heads,player:{...heads.player,pause:true}}
  assert.ok(ready(x)&&!ready({...x,round:4})&&!ready({...x,us3:2}))
  eq(step(quiet,x,memory),{kind:'wave'})
  eq(step(quiet,x,memory),undefined)
  const p={seat:0,x,offset:12,round:x.round}
  eq(first(quiet,[{...p,seat:1},p,{get x(){throw Error('future')}}],0),
    {kind:'wave',offset:12,round:x.round,x})
  eq(features(x),features({...x,seed:42,win:true,winner:1,enemyBag:999}))
  assert.throws(()=>features({...x,health:NaN}))
  eq(choose({...data.model,hold:true},x),'base')
})
test('rejected gate is evaluated in shadow and repeated regressions trigger fallback',()=>{
  const b={old:8,shadow:9,live:7,timeouts:0,oldTimeout:0,shadowTimeout:0,hits:1,fixed:2}
  eq(update(data,[],[]).fit.hold,true)
  eq(update(data,[],[b]).fit.hold,false)
  eq(update(data,[],[{...b,shadowTimeout:1}]).fit.hold,true)
  const both=update(data,[],[b,b])
  eq([both.fit.hold,both.search.hold],[true,true])
  eq(pause([b,{...b,hits:2}],'search'),false)
  eq(order(both.search,null),reference)
  const v=features(x),k='later-sprint'
  const model={hold:false,weights:{[k]:v},evidence:{[k]:1},margin:0}
  eq(decide(model,x),'base')
  model.evidence[k]=2
  eq(decide(model,x),k)
})
test('fresh boards and complete seat rotations precede the first update',()=>{
  const plan=get(bank,'manifest'),all=plan.duels.concat(plan.groups)
  eq(get(bank,'verified').key,digest(plan))
  eq([plan.split,plan.duels.length,plan.groups.length],['search',48,48])
  for(const k of [m=>m.i,m=>m.terrain,m=>m.config.seed])eq(new Set(all.map(k)).size,96)
  for(const n of [3,4]){
    const ms=plan.groups.filter(t=>t.players===n)
    eq(ms.length,24)
    for(const seat of ms[0].seats)eq(ms.filter(t=>t.seat===seat).length,24/n)
  }
  const d=join(flow,'block-1'),ticket=get(d,'plan'),first=get(d,'models')
  eq(ticket.scheduled,plan.duels.slice(0,8).map((m,slot)=>({...m,slot})))
  eq(ticket.models,digest(first))
  eq(first,update(data,[],[]))
  const batch=ticket.scheduled.flatMap(m=>get(join(d,String(m.i)),'rows').rows)
  eq(batch.map(t=>t.seat),Array.from({length:16},(_,j)=>j%2))
  for(const t of batch)eq(t.picks,assign(data,first,t.trigger,t.control))
  const stats=summary(batch)
  eq(stats,get(flow,'closed-1').report)
  eq([stats.live,stats.old,stats.polished,stats.rescued],[7,7,1,0])
  eq(get(join(flow,'block-2'),'models'),update(data,batch,[stats]))
  const a=batch.find(t=>t.i===432900&&t.seat===0),z=batch.find(t=>t.i===432906&&t.seat===1)
  eq([a.control.y.rounds,a.together.y.rounds,a.together.y.losses],[9,8,0])
  eq([z.control.y.win,z.sprint.y.win,z['later-sprint'].y.win],[true,false,true])
  assert.ok(stats.distinct<stats.attempts)
})
test('recovery trades timing and procurement separately and shares duplicate credit',()=>{
  eq(openings.map(k=>recipe(k).start),[5,5,6,6])
  eq(recovery.map(k=>recipe(k).build),['caravan','caravan','foundry','foundry'])
  assert.throws(()=>recipe('guild-4'))
  const group=context({rounds:9,losses:1}),credit={}
  eq(group,'raid')
  const matches=openings.map((arm,j)=>({arm,y:{win:j>1,hash:j>1?'same':String(j)},novel:j!==0}))
  learn(credit,group,matches)
  eq(credit['all/line-6'].wins,.5)
  eq(credit['raid/guild-6'].wins,.5)
  eq(credit['raid/guild-5'].unique,0)
  eq(rank(credit,group,1)[0],'guild-6')
  eq(rank(credit,group,2),recovery)
})
test('paired statistics include every seat and count timeouts as non-wins on synthetic maps',()=>{
  const maps=Array.from({length:256},(_,i)=>({i,seats:[0,1],players:2,config:{townLimits:{actions:1}}}))
  const trials=maps.flatMap(m=>m.seats.map(seat=>{
    const base={hash:'b',win:!seat,timeout:false}
    return {i:m.i,seat,players:2,results:{base,purse:base,outlook:base,
      advance:{hash:'a',win:!!seat,timeout:!seat}}}
  }))
  const {all}=statistics(maps,trials)
  eq([all.games,all.arms.advance.timeouts,all.arms.advance.winRate],[512,256,.5])
  eq(all.pairs.advanceVsBase.ci95PP,[0,0])
  assert.throws(()=>statistics(maps,trials.slice(1)))
})
