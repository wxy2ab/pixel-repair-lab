import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {sample,home} from './mistvale-evolution-inlet-panel.mjs'
import {choose,scores} from './mistvale-evolution-inlet-model.mjs'
import {fitPlayer,fitSearch,assess,attempt} from './mistvale-evolution-inlet-learn.mjs'

const revision=version([...sources('mistvale-evolution-inlet-fit.mjs')])
export function load(first,last){
  const {key,dir,plan}=sample(first,last)
  const summary=get(dir,'summary'),rows=get(dir,'rows')
  assert.deepEqual([key,digest(get(dir,'plan')),digest(rows),plan.split],[summary.key,key,summary.hash,'search'])
  assert.equal(rows.length,plan.tasks.length)
  for(const [i,t] of rows.entries()){
    const item=plan.tasks[i]
    assert.deepEqual([t.i,t.seat,t.results.base],[item.i,item.seat,item.base])
    const keys=t.gate?plan.branches:['prior']
    assert.deepEqual(Object.keys(t.links),keys)
  }
  return {key,rows,hash:summary.hash}
}
export function fit(last,verify=false){
  assert.ok([162,174].includes(last))
  const groups=[load(151,162)]
  if(last===174)groups.push(load(163,174))
  const rows=groups.flatMap(t=>t.rows)
  const plan={revision,last,split:'search',inputs:groups.map(({key,hash})=>({key,hash}))}
  const key=digest(plan),dir=join(home,'fit',key)
  const model=fitPlayer(rows),search=fitSearch(rows)
  const summary={key,hash:digest(model),order:digest(search),last,seats:rows.length,activated:search.data.length,
    pairs:search.fixed,bytes:Buffer.byteLength(JSON.stringify(model))}
  for(const [k,x] of Object.entries({plan,model,search,summary}))write(dir,k,x,verify)
  return {key,dir,model,search,summary}
}
export function challenge(verify=false){
  const {key:source,model,search}=fit(162,verify)
  const {key:batch,rows:test,hash}=load(163,174)
  const plan={revision,source,batch,hash}
  const key=digest(plan),dir=join(home,'validation',key)
  const rows=test.map(t=>{
    const {i,index,seat,players,gate,results}=t
    assert.ok(index>162)
    const selected=gate?choose(model,gate.x):'prior'
    const choice={i,index,seat,players,selected,results:{prior:results.prior,selected:results[selected]}}
    if(gate){
      choice.values=scores(model,gate.x)
      for(const k of ['fixed','dynamic'])choice[k]=attempt(search,gate.x,results.prior,a=>results[a],k==='fixed')
    }
    return choice
  })
  const active=rows.filter(t=>t.dynamic)
  const csv=[['batch','map','seat','players','prior','pick','won','first','second','improved','fixed1','fixed2','fixedGain']]
  for(const t of active)csv.push([t.index,t.i,t.seat,t.players,+t.results.prior.win,t.selected,+t.results.selected.win,
    ...t.dynamic.log.map(x=>x.arm),+t.dynamic.improved,...t.fixed.log.map(x=>x.arm),+t.fixed.improved])
  write(dir,'plan',plan,verify)
  const summary={key,hash:digest(rows),actions:table(dir,'choices',csv,verify),order:assess(active),
    picks:Object.fromEntries([...Map.groupBy(active,t=>t.selected)].map(([k,t])=>[k,t.length])),...report(rows,['prior','selected'])}
  write(dir,'rows',rows,verify);write(dir,'summary',summary,verify)
  return {key,dir,summary}
}
if(import.meta.main){
  const verify=process.argv.includes('--verify'),last=+process.argv[2]
  if(last===174){
    const {summary:s}=challenge(verify)
    console.log(JSON.stringify({key:s.key,picks:s.picks,order:s.order,vs:s.all.pairs.selectedVsPrior}))
  }
  console.log(JSON.stringify(fit(last,verify).summary))
}
