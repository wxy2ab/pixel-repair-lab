// Fit only after a complete seat rotation. Freeze this batch's public
// recommendations before reading the trial book and generating new heads.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {attempts} from './mistvale-evolution-pivot-learn.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home} from './mistvale-evolution-crossfire-source.mjs'
import {setup,book} from './mistvale-evolution-crossfire-games.mjs'
import {forecast,train,player,guardrail} from './mistvale-evolution-crossfire-learn.mjs'

const revision=version([import.meta.url,...['crossfire-games','crossfire-source','crossfire-learn','crossfire-driver',
  'campaign-stats','pivot-learn'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const keys=['hunt','pass','learned']
export function second(t){
  const {prediction,results}=t
  return {...t,results:Object.fromEntries(keys.map(k=>{
    const name=k==='learned'?prediction.retry:k
    const use=name&&t.trials[name]
    return [k,use?attempts(results,'base',name):{...results.base,used:['base']}]
  }))}
}
function compare(rows){
  const play=report(rows,['base','pass','cover','hunt','safe','learned'])
  const retries=rows.map(second)
  const search=report(retries,keys)
  const effort=Object.fromEntries(keys.map(k=>[k,{
    trials:retries.reduce((n,t)=>n+t.results[k].used.length,0),
    actions:retries.reduce((n,t)=>n+t.results[k].actions,0)}]))
  const calls=rows.filter(t=>t.prediction.choice==='hunt').length
  const safe=rows.filter(t=>guardrail(t.point?.proposal??{})==='hunt').length
  return {play,search,effort,calls,safe}
}
export function fixed(n,model,prior,verify){
  const o=setup(n)
  const plan={revision,n,prior,games:o.key,net:digest(model)}
  const key=digest(plan),dir=join(home,'forecasts',key)
  const choices=o.db.rows.map(t=>({i:t.i,seat:t.seat,...forecast(model,t.point?.proposal,t.players)}))
  write(dir,'plan',plan,verify)
  write(dir,'model',model,verify)
  write(dir,'choices',choices,verify)
  write(dir,'commit',{key,hash:digest(choices)},verify)
  return {dir,key,choices,o}
}
export function run(through,{verify=false,next=false}={}){
  assert.ok(Number.isSafeInteger(through)&&through>=33&&through<=42)
  let net={},prior=null
  const all=[],maps=new Set(),history=[]
  for(let j=33;j<=through;j++){
    const {choices,key}=fixed(j,net,prior,verify)
    const db=book(j)
    for(const terrain of new Set(db.rows.map(t=>t.terrain))){
      assert.ok(!maps.has(terrain))
      maps.add(terrain)
    }
    const rows=db.rows.map((t,i)=>{
      const prediction=choices[i]
      assert.deepEqual([prediction.i,prediction.seat],[t.i,t.seat])
      const {results:r}=t
      const chosen=prediction.choice
      if(!t.point)assert.equal(chosen,'base')
      const safe=guardrail(t.point?.proposal??{})
      return {...t,prediction,results:{...r,safe:r[safe],learned:r[chosen]}}
    })
    net=train(net,rows)
    prior=digest([prior,key,db.summary.hash,digest(rows),digest(net)])
    history.push({n:j,forecast:key,observed:db.summary.hash,weights:digest(net),prior})
    all.push(...rows)
  }
  const plan={through,revision,history},key=digest(plan),dir=join(home,'fit',key)
  const summary={key,hash:digest(all),overall:compare(all),later:through===33?null:compare(all.filter(t=>t.index>33)),
    net:digest(net),player:digest(player(net))}
  write(dir,'plan',plan,verify)
  write(dir,'rows',all,verify)
  write(dir,'net',net,verify)
  write(dir,'player',player(net),verify)
  write(dir,'summary',summary,verify)
  const test=summary.later??summary.overall
  console.log(JSON.stringify({through,key,arms:test.play.all.arms,calls:test.calls,safe:test.safe,
    retries:test.search.all.arms,effort:test.effort,delta:test.play.all.pairs.huntVsPass}))
  if(next){
    const preview=fixed(through+1,net,prior,verify)
    console.log(JSON.stringify({index:through+1,key:preview.key,complete:existsSync(join(preview.o.dir,'summary.json')),
      hash:digest(get(preview.dir,'choices'))}))
  }
  return {dir,key,summary,all}
}
if(import.meta.main)run(Number(process.argv[2]),{verify:process.argv.includes('--verify'),next:process.argv.includes('--next')})
