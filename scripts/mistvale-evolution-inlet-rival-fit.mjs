// Historical check, then one full SEARCH refit for future interventions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as data,plan as source,read} from './mistvale-evolution-inlet-rival-data.mjs'
import {train,assess} from './mistvale-evolution-inlet-rival-learn.mjs'

const revision=version([...sources('mistvale-evolution-inlet-rival-fit.mjs')].sort())
export const root=join(home,'rival-fit',revision)
export const plan={revision,source:digest(source),split:'search',penalty:3,
  rule:'Fit 184-202. Report 203-210 as one historical check. Refit 184-210 for the separate R4 panel.'}
const eq=assert.deepEqual
export function archive(){
  eq(get(data,'plan'),source)
  let chain=plan.source
  const maps=[]
  for(let b=source.first;b<=source.last;b++){
    const page=read(b,chain)
    chain=digest(page)
    maps.push(...page.maps)
  }
  const total=maps.reduce((s,t)=>s+t.rows.length,0)
  eq(get(data,'summary'),{total,chain})
  eq([maps.length,new Set(maps.map(m=>m.terrain)).size,new Set(maps.map(m=>m.i)).size],[972,972,972])
  return {maps,chain}
}
export function load(){
  eq(get(root,'plan'),plan)
  const s=get(root,'summary'),model=get(root,'model'),{maps,chain}=archive()
  eq([s.plan,s.source,s.model],[digest(plan),chain,digest(model)])
  return {maps,model,chain:digest(s)}
}
export async function run(mode){
  const verify=mode==='verify'
  assert.ok(['run','follow','verify'].includes(mode))
  const unlock=verify?()=>{}:lock(root)
  try{
    save(root,'plan',plan,verify)
    while(!existsSync(join(data,'summary.json'))){
      if(mode!=='follow')throw Error('Missing complete archive')
      if(existsSync(join(root,'STOP')))return
      await wait(10000)
    }
    const {maps,chain}=archive(),cut=(source.fitThrough-source.first+1)*36
    const prior=train(maps.slice(0,cut),plan.penalty),test=maps.slice(cut)
    save(root,'initial',prior,verify)
    const report={all:assess(prior,test),multi:assess(prior,test.filter(m=>m.n>2)),
      open:assess(prior,test.filter(m=>m.n>2&&!m.limited&&m.rule==='leaders')),
      clear:assess(prior,test.filter(m=>m.n>2&&m.fog==='off')),
      fog:assess(prior,test.filter(m=>m.n>2&&m.fog!=='off'))}
    save(root,'report',report,verify)
    const model=train(maps,plan.penalty)
    save(root,'model',model,verify)
    save(root,'summary',{source:chain,plan:digest(plan),initial:digest(prior),report:digest(report),model:digest(model)},verify)
    console.log(root,JSON.stringify(report))
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2))
}
