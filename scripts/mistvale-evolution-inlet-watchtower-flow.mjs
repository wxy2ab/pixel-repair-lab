// Freeze each model before opening a page. No partial seats, future
// archives or labels from the current page are inputs to the model.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as input,setup,summary} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as scan} from './mistvale-evolution-inlet-watchtower-scan.mjs'
import {styles} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {samples,fit,decisions,report} from './mistvale-evolution-inlet-watchtower-fit.mjs'
const revision=version([...sources('mistvale-evolution-inlet-watchtower-flow.mjs')])
export const root=join(home,'watchtower-flow',revision)
const eq=assert.deepEqual
export function inspect(m,t,key,source){
  const {i,seat,first,arm,from,results,links}=t
  eq([i,seat,t.players,t.key,t.empty,arm,first,links.shoal,results.shoal],
    [m.i,source.seat,m.players,key,source.empty,source.arm,source.first,source.link,source.y])
  const used=new Map()
  for(const k of styles){
    const index=first?.picks[k]??-1,origin=index<0?'shoal':used.get(index)??k
    eq(from[k],origin)
    eq([links[k],results[k]],[links[origin],results[origin]])
    if(origin===k){
      used.set(index,k)
      const q=verified(input,key,m,seat,k)
      eq([q.link,q.one.data.repairs,q.receipt.repairs,terminal(q.one.data,seat)],[links[k],[],0,results[k]])
    }
  }
}
export async function run(mode){
  assert.ok(['follow','run','verify'].includes(mode))
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  try{
    const spec=setup(),{key}=spec
    eq(get(input,'plan'),spec.plan)
    const plan={source:key,revision,split:'search',pages:36,scope:'Complete fixed pages. One live intervention. One completed challenger for offline search, no command cap.'}
    save(root,'plan',plan,verify)
    const history=[],rows=[],processed=[],stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan)
    console.log(root)
    for(let b=0;b<plan.pages;b++){
      const model=fit(history),ticket={chain,b,past:digest(history),model}
      if(stop()||verify&&!existsSync(join(root,'closed-'+b+'.json')))return
      save(root,'ticket-'+b,ticket,verify)
      while(!existsSync(join(input,'closed-'+b+'.json'))){
        if(verify)throw Error('Missing sealed source page')
        if(mode!=='follow'||stop())return
        await wait(15000)
      }
      const page=get(input,'rows-'+b),seal=get(input,'closed-'+b)
      const maps=spec.plan.maps.slice(b*6,b*6+6),sources=new Map()
      for(const [j,m] of maps.entries()){
        const data=get(scan,'map-'+(b*6+j))
        eq([data.key,data.batch.map(t=>[t.i,t.seat])],[spec.plan.source,m.seats.map(k=>[m.i,k])])
        for(const t of data.batch)sources.set(t.i+'/'+t.seat,t)
      }
      processed.push(...page)
      eq(seal,{key,b,hash:digest(page),stats:summary(processed)})
      const labels=[],batch=[]
      for(const t of page){
        const {i,seat,first,results,from}=t,m=maps.find(m=>m.i===i),id=i+'/'+seat
        inspect(m,t,key,sources.get(id))
        assert.ok(sources.delete(id))
        const routes={shoal:'shoal',trade:'trade',protect:'protect',...decisions(model,m.config,first,results.shoal.win)}
        batch.push({i,seat,results,from,routes})
        labels.push(...samples(m.config,t))
      }
      eq([sources.size,batch.length],[0,18])
      history.push(...labels);rows.push(...batch)
      const receipt={chain,ticket:digest(ticket),input:digest(seal),rows:digest(batch),labels:digest(labels),
        page:report(batch),all:report(rows)}
      save(root,'rows-'+b,batch,verify)
      save(root,'closed-'+b,receipt,verify)
      chain=digest(receipt)
      console.log(b,history.length,JSON.stringify(receipt.all))
    }
    save(root,'summary',{chain,stats:report(rows),model:fit(history)},verify)
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.slice(2))
