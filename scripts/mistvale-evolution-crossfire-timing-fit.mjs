import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {attempts} from './mistvale-evolution-pivot-learn.mjs'
import {book as early} from './mistvale-evolution-crossfire-games.mjs'
import {book as late} from './mistvale-evolution-crossfire-late.mjs'
import {home,book as source} from './mistvale-evolution-crossfire-source.mjs'
import {predict,learn,player} from './mistvale-evolution-crossfire-timing.mjs'

const revision=version([import.meta.url,...['crossfire-timing','crossfire-learn','crossfire-source',
  'crossfire-games','crossfire-late','campaign-stats','pivot-learn'].map(k=>'mistvale-evolution-'+k+'.mjs')])
function ready(n,model,prior,verify){
  const db=source(n)
  const plan={n,revision,source:db.key,hash:db.summary.hash,prior,model:digest(model)}
  const key=digest(plan),dir=join(home,'timing',key)
  const forecast=db.rows.map(t=>({i:t.i,seat:t.seat,...predict(model,t.point?.proposal,t.players)}))
  write(dir,'plan',plan,verify)
  write(dir,'before',model,verify)
  write(dir,'predictions',forecast,verify)
  write(dir,'commit',{key,hash:digest(forecast)},verify)
  return {key,dir,forecast}
}
export function pair(t,u,prediction){
  assert.deepEqual([t.i,t.seat,t.terrain,t.players,t.results.base],[u.i,u.seat,u.terrain,u.players,u.results.base])
  assert.deepEqual([t.i,t.seat],[prediction.i,prediction.seat])
  if(u.point){
    assert.ok(t.point&&u.point.offset>=t.point.offset)
    if(t.point.offset===u.point.offset)assert.deepEqual(t.results.cover,u.results.cover)
  }
  const {i,seat,point,index,players,terrain}=t
  const {base,hunt}=t.results,wait=u.results.cover
  const fixed=point?.proposal.hunt?.benefit>0?'hunt':'wait'
  const raw={base,hunt,wait}
  const results={...raw,safe:raw[fixed],learned:raw[prediction.choice]}
  const available={hunt:!!t.trials.hunt,wait:!!u.trials.cover}
  const retries={}
  for(const [key,order] of Object.entries({hunt:['hunt','wait'],wait:['wait','hunt'],learned:prediction.order})){
    // A completed training trace is available to the offline optimizer.
    // Don't spend a simulation if it contains no matching intervention.
    const next=order.find(k=>available[k])
    retries[key]=next?attempts(results,'base',next):{...base,used:['base']}
  }
  return {i,seat,index,players,terrain,point,prediction,available,results,retries,offset:u.point?.offset??null}
}
function measure(rows){
  const play=report(rows,['base','hunt','wait','safe','learned'])
  const retry=report(rows.map(t=>({...t,results:t.retries})),['hunt','wait','learned'])
  const effort=Object.fromEntries(['hunt','wait','learned'].map(k=>[k,{
    trials:rows.reduce((n,t)=>n+t.retries[k].used.length,0),
    actions:rows.reduce((n,t)=>n+t.retries[k].actions,0)}]))
  const choices=rows.filter(t=>t.prediction.choice==='wait')
  return {play,retry,effort,opportunities:rows.filter(t=>t.point).length,
    waits:choices.length,used:choices.filter(t=>t.available.wait).length}
}
export function run(end,verify=false,next=false){
  assert.ok(Number.isInteger(end)&&end>=33&&end<=42)
  let model={},prior=null
  const all=[],history=[],seen=new Set()
  for(let n=33;n<=end;n++){
    const {dir,key,forecast}=ready(n,model,prior,verify)
    const a=early(n),b=late(n)
    assert.equal(a.rows.length,b.rows.length)
    const rows=a.rows.map((t,j)=>pair(t,b.rows[j],forecast[j]))
    for(const terrain of new Set(rows.map(t=>t.terrain))){
      assert.ok(!seen.has(terrain))
      seen.add(terrain)
    }
    model=learn(model,rows)
    const result={key,early:a.summary.hash,late:b.summary.hash,hash:digest(rows),net:digest(model)}
    prior=digest(result)
    history.push(result)
    write(dir,'rows',rows,verify)
    write(dir,'after',model,verify)
    write(dir,'result',result,verify)
    all.push(...rows)
  }
  const plan={end,revision,history},key=digest(plan),dir=join(home,'timing-fit',key)
  const overall=measure(all),later=end>33?measure(all.filter(t=>t.index>33)):null
  const summary={key,overall,later,hash:digest(all),head:digest(player(model))}
  write(dir,'plan',plan,verify)
  write(dir,'rows',all,verify)
  write(dir,'summary',summary,verify)
  write(dir,'player',player(model),verify)
  console.log(JSON.stringify({key,history:history.map(t=>t.key),arms:overall.play.all.arms,
    delta:overall.play.all.pairs.waitVsBase,forward:later?.play.all.arms,search:later?.retry.all.arms,
    waiting:later?.waits,used:later?.used}))
  if(next)console.log(JSON.stringify({next:end+1,commit:ready(end+1,model,prior,verify).key}))
}
if(import.meta.main)run(Number(process.argv[2]),process.argv.includes('--verify'),process.argv.includes('--next'))
