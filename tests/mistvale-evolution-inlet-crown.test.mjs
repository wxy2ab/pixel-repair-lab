import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {game} from '../scripts/mistvale-evolution-estuary-series.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {domain} from '../scripts/mistvale-evolution-inlet-flow.mjs'
import {actor} from '../scripts/mistvale-evolution-inlet-grid.mjs'
import {artifact} from '../scripts/mistvale-evolution-inlet-grid-snap.mjs'
import {root as trial,schedule,summary} from '../scripts/mistvale-evolution-inlet-crown-trial.mjs'
import {conflict,proposal,driver} from '../scripts/mistvale-evolution-inlet-crown-command.mjs'
import {frozen,root as guard} from '../scripts/mistvale-evolution-inlet-crown-guard.mjs'
import {trigger,setup} from '../scripts/mistvale-evolution-inlet-crown-match.mjs'
import {combined} from '../scripts/mistvale-evolution-inlet-crown-combined.mjs'
import {readPage} from '../scripts/mistvale-evolution-inlet-crown-feed.mjs'
import {root as forecast} from '../scripts/mistvale-evolution-inlet-crown-forecast.mjs'
import {score,report} from '../scripts/mistvale-evolution-inlet-crown-calibrate.mjs'
import {predict} from '../scripts/mistvale-evolution-inlet-crown-estimate.mjs'
import {choice,scores,expanded,effects} from '../scripts/mistvale-evolution-inlet-crown-effect.mjs'
import {read,root as ledger} from '../scripts/mistvale-evolution-inlet-crown-ledger.mjs'
import {root as study} from '../scripts/mistvale-evolution-inlet-crown-study.mjs'
import {root as safety,checkAt} from '../scripts/mistvale-evolution-inlet-crown-safety.mjs'

const eq=assert.deepEqual
test('a delayed intervention never preempts exploration, trading, support or a shot at any lord',()=>{
  const plan={target:7,prob:.83,hp:48,shots:[{id:3,move:false,target:7,attack:0}]}
  const v={units:[{id:3,side:0,type:'archer'},{id:8,side:1,type:'leader'}]}
  const view={ordinary:plan}
  for(const kind of ['move','skill','use','economy','recruit','order'])eq(proposal({},v,{kind,id:3},true,'wait',view),null)
  eq(proposal({},v,{kind:'attack',id:3,target:8},true,'wait',view),null)
  eq(conflict(plan,{kind:'attack',id:4}),false)
  eq(conflict(plan,{kind:'attack',id:3}),true)
  eq(conflict(plan,{kind:'end'}),true)
  assert.throws(()=>driver('none'))
})
test('7397/2 still faces lethal third-party fire after removing the intended victim',()=>{
  const {jobs}=schedule(),j=jobs.findIndex(t=>t.map.i===7397)
  const {group,map,j:index}=jobs[j],ref=artifact(group,index,'base')
  const rows=get(safety,'rows-'+(j+1)),r=rows[2],seat=get(join(trial,'7397'),'seat-2')
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const risk=checkAt(M,mask,map,ref,seat)
    eq(risk,r.risk)
    eq([risk.hold,risk.growth,risk.exposed],[true,true,true])
    assert.ok(risk.pressure>risk.hp)
    eq(new Set(risk.threats.map(t=>t.id)).size,risk.threats.length)
    eq([r.base.win,r.rush.win,r.protected.win],[true,false,true])
    const actual=verified(safety,digest(get(safety,'plan')),map,2,'protected')
    eq([actual.link,actual.one.data.trace,actual.one.data.result],[r.proof,ref.one.data.trace,ref.one.data.result])
  }finally{mask.close();undo()}
})
test('a projected horn authorizes a quoted purchase only, not another free attack',()=>{
  const order={kind:'economy',op:'buy',type:'metal',amount:3}
  const supplied={target:7,hp:45,prob:.54,shots:[{id:6,refresh:'skyhorn',move:false,loss:0}]}
  const v={units:[{id:6,type:'archer',acted:true}]}
  const view={ordinary:null,order,supplied}
  eq(proposal({},v,{kind:'end'},false,'supply',view).action,order)
  eq(proposal({},v,{kind:'end'},false,'wait',view),null)
})
test('all pilot seats remain paired and non-interventions can have a distinct archive receipt',()=>{
  const {plan,jobs}=schedule(),proof=get(trial,'pilot'),rows=[]
  eq(proof.key,digest(plan))
  for(const [j,{map}] of jobs.slice(0,24).entries()){
    const d=join(trial,String(map.i)),ts=map.seats.map(k=>get(d,'seat-'+k)),seal=get(trial,'map-'+(j+1))
    eq([digest(seal),seal.rows,seal.windows],[proof.receipts[j],digest(ts),digest(get(d,'windows'))])
    rows.push(...ts)
  }
  eq([digest(rows),summary(rows)],[proof.rows,proof.all])
  const t=rows.find(t=>t.i===7332&&t.seat===0)
  eq([t.base.win,t.rush.launch,t.rush.y.hash,t.rush.y.actions],[true,null,t.base.hash,253])
  assert.notEqual(t.rush.link,t.source)
  const win=rows.find(t=>t.i===7335&&t.seat===0)
  eq([win.base.win,win.rush.y.win,win.rush.y.rounds,win.rush.y.losses],[false,true,10,3])
  eq(win.rush.commands.filter(a=>a.kind==='attack').map(t=>[t.id,t.target]),[[5,7],[6,7],[13,7]])
})
test('the frozen classifier sees only decision-time fields, and its transfer errors reproduce',()=>{
  const {model,seen}=frozen(2),dir=join(forecast,'2')
  const rows=[]
  for(let i=205;i<=210;i++){
    const sample=readPage(i,2),updated=get(dir,'model-'+i)
    assert.ok(sample.every(t=>!seen.has(t.terrain)))
    const part=score(model,updated,sample)
    eq(digest(part),get(dir,'closed-'+i).rows)
    rows.push(...part)
  }
  eq(report(rows),get(dir,'summary').stats)
  const p=readPage(203,2).find(t=>t.i===7332&&t.seat===0).points[0]
  const value=predict(model.context,p.x,p.step)
  eq(predict(model.context,{...p.x,seed:9043,winner:2,killed:false},p.step),value)
  assert.throws(()=>predict(model.context,{...p.x,topProb:NaN},p.step))
})
test('resource and reply effects are paired, and the live player cannot read reply labels',()=>{
  const a={killed:0,down:1,attacks:0,loss:7},b={killed:1,down:0,attacks:3,loss:1}
  eq(effects(a,b),[1,1,3,1])
  eq(effects(b,a),[-1,-1,-3,-1])
  const params=get(study,'model-0'),s=get(study,'summary'),records=get(study,'rows')
  eq([s.rows,s.chain],[digest(records),get(ledger,'summary').chain])
  for(const [j,t] of read(1).entries()){
    const z=expanded(t.z,t.reserve),out=scores(params.weights,t.x,z)
    eq([out,choice(out)],[records[j].p,records[j].routes.effects])
  }
  eq(Object.values(s.stats.search).map(t=>t.spent),Array(4).fill(2624271))
})
test('both veto outcomes match full native commands, including an alternative economic opening',()=>{
  const {jobs,plan}=schedule()
  const {spec,p}=setup()
  eq([spec.ids.length,spec.split],[180,'dev'])
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const {group,map,j}=jobs.find(t=>t.map.i===7335)
    const ref=artifact(group,j,'base'),prior=verified(join(trial,'7335'),digest(plan),map,0,'rush')
    const head=get(join(forecast,'2'),'model-205').context
    const start=k=>actor(domain(map.config),k,{player:p.config.weights.player,model:p.config.weights.selector})
    const q=trigger(M,mask,map,0,ref,head)
    eq([q.offset,q.rule.allow],[178,true])
    eq(get(guard,'rows-5')[0].choices.context,q.rule)
    const yes=game(M,mask,map,0,combined(start('base'),head))
    eq(yes.data.trace,prior.one.data.trace)
    const reject={...head,weights:head.weights.map((_,j)=>j?0:12)}
    const no=game(M,mask,map,0,combined(start('base'),reject))
    eq([no.data.trace,no.orders[0].length],[ref.one.data.trace,0])
    const guild=artifact(group,j,'guild')
    const test=game(M,mask,map,0,combined(start('guild'),reject))
    eq(test.data.trace,guild.one.data.trace)
    for(const e of test.orders[0])eq(test.data.trace[e.offset],[0,e.round,e.action])
  }finally{mask.close();undo()}
})
