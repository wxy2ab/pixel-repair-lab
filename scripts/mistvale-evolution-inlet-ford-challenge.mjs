// Prospective shadow comparison for the second contact model. Block one
// was in progress at design time and is always excluded from future scores.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as flow} from './mistvale-evolution-inlet-ford-flow.mjs'
import {panel} from './mistvale-evolution-inlet-ford-fit.mjs'
import {layout} from './mistvale-evolution-inlet-ford-learn.mjs'
import {train,decide,analyze} from './mistvale-evolution-inlet-ford-choice.mjs'
import {predictRank,trainRank} from './mistvale-evolution-inlet-ford-priority.mjs'
import {tape,attempt} from './mistvale-evolution-inlet-ford-cost.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ford-challenge.mjs')])
export const root=join(home,'ford-challenge',revision)
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
export function fit(history){
  const keys=layout(history,'move')
  return {policy:train(history,keys),ranking:trainRank(history,keys)}
}
export function assess(model,t){
  const {i,seat,x,z,results,offset}=t
  const decision=decide(model.policy,x,z)
  const context={x,z,offset,results:{base:results.base}}
  const q={...t.q,priority:predictRank(model.ranking,context),joint:predictRank(model.ranking,context,decision.chosen)}
  const runs={}
  for(const [k,sequence] of Object.entries(q)){
    runs[k]=attempt(results.base,offset,sequence,tape(t),{refine:true})
    if(t.shadow[k])eq(runs[k].hit,t.shadow[k].hit)
  }
  return {i,seat,x,results,decision,routes:{...t.routes,contrast:decision.chosen,force:decision.forced},q,runs}
}
export function totals(rows){
  const play={},search={}
  for(const k of ['map','frozen','auto','contrast','force'])play[k]=analyze(rows,k)
  for(const k of Object.keys(rows[0].runs)){
    const r=search[k]={hits:0,rescues:0,polished:0,further:0,spent:0}
    for(const t of rows){
      const call=t.runs[k]
      r.spent+=call.spent
      if(!call.hit)continue
      r.hits++;r[t.results.base.win?'polished':'rescues']++
      r.further+=call.best.length-1
    }
  }
  return {play,search}
}
function report(rows){
  const hit=rows.map(t=>{
    const results={},routes={}
    for(const [k,v] of Object.entries(t.runs)){
      results[k]={win:!!v.hit,timeout:false}
      routes[k]=k
    }
    return {i:t.i,seat:t.seat,results,routes}
  })
  return {...totals(rows),vsOpening:compare(rows,'contrast','map'),vsAuto:compare(rows,'contrast','auto'),
    vsTable:compare(hit,'joint','table'),hintEffect:compare(hit,'joint','priority')}
}
export async function run(last,mode){
  const verify=mode==='verify'
  assert.ok(['run','follow','verify'].includes(mode)&&Number.isInteger(last)&&last>=1&&last<=30)
  const unlock=verify?()=>{}:lock(root)
  const stop=()=>!verify&&existsSync(join(root,'STOP'))
  try{
    console.log(root)
    const source=get(flow,'plan'),start=panel(1,33)
    eq([source.split,source.initial],['search',digest(start)])
    const established=has(root,'plan')
    if(!established)assert.ok(!has(join(flow,'block-2'),'ticket'))
    const plan={revision,source:digest(source),split:'search',warmup:1,future:[2,30],
      protocol:'Re-fit from complete earlier blocks. Score once on the next complete panel. Rank using shared-prefix rewards. Shadow costs are reconstructed, not executed twice.'}
    save(root,'plan',plan,verify)
    let upstream=digest(source),chain=digest(plan)
    const history=start.slice(),future=[],seen=new Set(start.map(t=>t.terrain))
    for(let b=1;b<=last;b++){
      if(stop())return
      const d=join(flow,'block-'+b),known=has(root,'ticket-'+b)
      const model=known&&!verify?get(root,'model-'+b):fit(history)
      const ticket={b,chain,upstream,prior:digest(history),model:digest(model)}
      save(root,'model-'+b,model,verify||known)
      save(root,'ticket-'+b,ticket,verify||known)
      console.log(JSON.stringify({frozen:b,n:history.length,weights:ticket.model}))
      while(!has(flow,'closed-'+b)){
        if(mode==='run'||stop())return
        assert.ok(!verify&&alive(flow),'Check Ford Flow')
        await wait(30000)
      }
      const prior=get(flow,'closed-'+b),data=get(d,'rows')
      eq([prior.chain,prior.ticket,prior.rows,prior.b,data.length],[upstream,digest(get(d,'ticket')),digest(data),b,36])
      const maps=Map.groupBy(data,t=>t.terrain)
      eq(maps.size,12)
      for(const [terrain,rs] of maps){
        assert.ok(!seen.has(terrain))
        seen.add(terrain)
        eq(rs.map(t=>t.seat),Array.from({length:rs[0].players},(_,i)=>i))
      }
      const rows=data.map(t=>assess(model,t))
      upstream=digest(prior)
      if(b>1)future.push(...rows)
      history.push(...data)
      const receipt={b,chain,ticket:digest(ticket),source:upstream,rows:digest(rows),stats:totals(rows),
        future:future.length?totals(future):null}
      save(root,'rows-'+b,rows,verify)
      save(root,'closed-'+b,receipt,verify)
      chain=digest(receipt)
    }
    if(last===30)save(root,'summary',{chain,n:future.length,results:report(future)},verify)
  }finally{unlock()}
}
if(import.meta.main)await run(Number(process.argv[2]),process.argv[3]?.replace(/^--/,'')??'run')
