// Forward-only collection. Predict an entire generation before executing
// either post-contact alternative, then refit on all paired outcomes.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,get,design,source,run as locate} from './mistvale-evolution-pivot-source.mjs'
import {revision as games,run as play,book} from './mistvale-evolution-pivot-games.mjs'
import {pick,player,attempts,fit} from './mistvale-evolution-pivot-learn.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const revision=version([import.meta.url,'mistvale-evolution-pivot-learn.mjs','mistvale-evolution-campaign-stats.mjs'])
const by=(xs,f)=>Object.fromEntries(xs.map(k=>[k,f(k)]))
const choices=['reinforce','drive']
const path='staged'
export function train(net,panel){
  const copy=structuredClone(net)
  for(const row of panel)fit(copy,row.state,row.outcomes)
  return copy
}
export function measure(rows){
  const evaluate=keys=>report(rows,keys)
  const play=evaluate(['stay','reinforce','drive','primary'])
  const search=evaluate(['pressureFirst','reinforceFirst','driveFirst','learned','combined'])
  const total=(k,f)=>rows.reduce((n,t)=>n+Number(f(t.results[k])),0)
  const arms=Object.keys(rows[0].results)
  const costs=by(arms,k=>({attempts:total(k,t=>t.used?.length??1),actions:total(k,t=>t.actions)}))
  for(const k of ['driveFirst','reinforceFirst','learned'])assert.equal(costs[k].attempts,costs.pressureFirst.attempts)
  const best=(tr,f)=>tr.filter(f).length
  const gains=rows.filter(t=>!['stay','pressure','flank'].some(k=>t.outcomes[k].win)
    &&choices.some(k=>t.outcomes[k].win)).map(t=>[t.i,t.seat,choices.filter(k=>t.outcomes[k].win)])
  const menu=rows.filter(t=>t.state!==null)
  const distribution=by(['primary','afterStay','retry'],key=>Object.fromEntries(Object.entries(Object.groupBy(menu,t=>t.pick[key])).map(([k,a])=>[k,a.length])))
  const coverage=best(rows,t=>Object.values(t.outcomes).some(a=>a.win))
  const resume=['reinforce','drive'].map(k=>({
    k,changed:best(menu,t=>t.outcomes[k].hash!==t.outcomes.stay.hash),
    gained:best(menu,t=>!t.outcomes.stay.win&&t.outcomes[k].win),
    lost:best(menu,t=>t.outcomes.stay.win&&!t.outcomes[k].win)
  }))
  const counts=by(arms,k=>total(k,t=>t.win))
  const promote=play.all.pairs.primaryVsStay.ci95PP?.[0]>0
  const preferred=['pressureFirst','reinforceFirst','driveFirst'].sort((a,b)=>counts[b]-counts[a])[0]
  const beatsFixed=['PressureFirst','ReinforceFirst','DriveFirst'].every(name=>search.all.pairs['learnedVs'+name].ci95PP?.[0]>0)
  const recommendation={player:promote?'primary':'stay',search:beatsFixed?'learned':preferred}
  return {n:rows.length,maps:new Set(rows.map(t=>t.terrain)).size,eligible:menu.length,counts,coverage,gains,resume,
    distribution,costs,play,search,recommendation}
}
export function outcome(t,pick,other,alternates){
  const state=t.point?.state??null
  const {staged:stay,pressure}=other.results,flank=other.results.flank??pressure
  assert.deepEqual(t.source,stay)
  assert.deepEqual([t.seat,t.i,t.terrain,t.players],[other.seat,other.i,other.terrain,other.players])
  const outcomes={stay,pressure,flank,...by(choices,k=>state?alternates[k].score:stay)}
  const {primary,afterStay,retry}=pick
  const search=k=>attempts(outcomes,'stay',k)
  const results={stay,reinforce:outcomes.reinforce,drive:outcomes.drive,primary:outcomes[primary],
    pressureFirst:search('pressure'),reinforceFirst:search(state?'reinforce':'pressure'),
    driveFirst:search(state?'drive':'pressure'),learned:search(afterStay),combined:attempts(outcomes,primary,retry)}
  const {i,index,seat,players,terrain}=t
  return {i,index,seat,players,terrain,state,pick,outcomes,results}
}
export async function run(through,{collect=false,verify=false,threads=3}={}){
  assert.ok(Number.isSafeInteger(through)&&through>=34&&through<16384)
  assert.ok(!collect||!verify)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const chain=[],rows=[],seen=new Set()
  let net={},prior=null
  for(let n=33;n<=through;n++){
    const input=design(n,path)
    if(collect&&!existsSync(join(input.dir,'summary.json')))await locate(n,path,false,threads)
    const panel=source(n,path)
    for(const [terrain,all] of Map.groupBy(panel.rows,t=>t.terrain)){
      assert.ok(!seen.has(terrain))
      seen.add(terrain)
      assert.equal(all.length,all[0].players)
    }
    const schema={revision,games,prior,source:digest(panel.summary),initial:digest(net),n,calibration:n<=34}
    const key=digest(schema),dir=join(home,'fit',key)
    write(dir,'plan',schema,verify)
    write(dir,'initial',net,verify)
    const picks=panel.rows.map(t=>pick(net,t.point?.state))
    write(dir,'picks',picks,verify)
    if(collect&&n>=35)for(const arm of choices)await play(n,path,arm,false,threads)
    const samples=by(choices,k=>book(n,path,k))
    const parents=get(join(home,'../detach/cycle',panel.plan.cycle),'rows')
    assert.equal(digest(parents),get(join(home,'../detach/cycle',panel.plan.cycle),'summary').hash)
    let j=-1
    const block=panel.rows.map((t,i)=>{
      if(t.point)j++
      const alts=by(choices,k=>t.point?samples[k].rows[j]:null)
      return outcome(t,picks[i],parents[i],alts)
    })
    net=train(net,block)
    const summary={key,hash:digest(block),model:digest(net),receipts:by(choices,k=>digest(samples[k].summary)),...measure(block)}
    write(dir,'rows',block,verify)
    write(dir,'summary',summary,verify)
    write(dir,'model',net,verify)
    write(dir,'player',player(net),verify)
    prior=digest(summary)
    chain.push({n,key,prior})
    if(n>=35||through===34)rows.push(...block)
    console.log(JSON.stringify({n,key,counts:summary.counts,coverage:summary.coverage,new:summary.gains.length}))
  }
  const plan={chain,revision,games,from:through===34?33:35,through}
  const key=digest(plan),dir=join(home,'forward',key),s={key,model:digest(net),hash:digest(rows),...measure(rows)}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'model',net,verify)
  write(dir,'player',player(net),verify)
  write(dir,'summary',s,verify)
  console.log(JSON.stringify({key,from:plan.from,through,n:s.n,counts:s.counts,coverage:s.coverage,netNew:s.gains.length,recommendation:s.recommendation}))
  return {dir,plan,rows,key,summary:s}
}
if(import.meta.main)await run(Number(process.argv[2]??34),{verify:process.argv.includes('--verify'),
  collect:process.argv.includes('--collect'),threads:Number(process.env.PIVOT_WORKERS||3)})
