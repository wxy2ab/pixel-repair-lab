// Resume the historical SEARCH-only second-improvement experiment.
// The pair stream validates its full forecast upstream, then seals 72 limited
// seats. Its own packet is the input to the original market model.
import assert from 'node:assert/strict'
import {join,basename} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {constants,setPriority} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as legacy,score} from './mistvale-evolution-inlet-lance-depth-study.mjs'
import {create} from './mistvale-evolution-inlet-lance-depth.mjs'
import {history} from './mistvale-evolution-inlet-lance-pair-data.mjs'
import {root as pairs,plan as parent} from './mistvale-evolution-inlet-lance-pair-study.mjs'
import {base} from './mistvale-evolution-inlet-lance-pair-replay.mjs'
import {simulate} from './mistvale-evolution-inlet-lance-pair-budget.mjs'
import {freeze} from './mistvale-evolution-inlet-lance-routing-study.mjs'
import {rank} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {group,root as poolRoot} from './mistvale-evolution-inlet-lance-pool-study.mjs'
import {complete,pool,modes} from './mistvale-evolution-inlet-lance-pool.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-depth-continuation.mjs')].sort())
export const root=join(home,'lance-depth-continuation',revision)
const ready=j=>existsSync(join(pairs,'model-'+j+'.json'))
const stop=()=>existsSync(join(root,'STOP'))

function recover(state,seen){
  const p=get(poolRoot,'plan'),end=get(poolRoot,'summary'),q=get(legacy,'plan'),old=get(legacy,'through-9')
  const anchor=get(pairs,'through-9')
  eq([get(pairs,'plan'),parent.split,p.split,q.split,q.revision,q.stamp,p.parent],
    [parent,'search','search','search',basename(legacy),digest(end),digest(anchor)])
  let link=digest(p),source=digest(parent)
  const records=[]
  for(let i=0;i<36;i++){
    const tag=i<27?'grid-'+(184+i):'series-'+(i-26)
    const page=get(pairs,tag),block=get(poolRoot,tag)
    eq([page.chain,block.tag,block.source,block.link],[source,tag,digest(page),link])
    if(i>=21){
      const batch=get(poolRoot,'rows-'+tag)
      eq([digest(batch),batch.length],[block.rows,24])
      records.push(...batch)
    }
    source=digest(page);link=digest(block)
  }
  eq([link,source,anchor.model,records.length],[end.link,anchor.chain,digest(get(pairs,'model-9')),360])
  const result=score(records,state,seen)
  eq(digest({request:digest(q),state:digest(state),...result}),digest(old))
  return {revision,split:'search',legacy:digest(old),source,first:10,last:30,
    rule:'Resume original depth scorer. Bind each pair packet and previous market model to the pair study. Replay original seat budgets before pooling.'}
}

export function bind(j,packet,page,source,prior,after,rows){
  const tag='series-'+j
  eq([packet.tag,packet.group,page.tag,page.group,page.chain,page.seal,page.before,page.after,page.rows],
    [tag,'later',tag,'later',source,packet.seal,digest(prior),digest(after),digest(rows)])
  eq([packet.pairs.length,rows.length,digest(packet.pairs)],[72,72,packet.seal])
  const boards=Map.groupBy(packet.pairs,t=>t.terrain)
  eq(boards.size,24)
  let cursor=0
  for(const [terrain,map] of boards){
    assert.ok([2,3,4].includes(map.length))
    for(const [k,{i,seat,view,results}] of map.entries()){
      const ref=rows[cursor++]
      eq([ref.i,ref.seat,ref.terrain,ref.routes.shoal,seat,view.c.n],
        [i,k,terrain,view.incumbent,k,map.length])
      assert.ok(view.c.slots&&results[view.incumbent])
    }
  }
  return boards
}
function append(network,prior,boards,archive){
  const records=[]
  let offset=0
  for(const [terrain,map] of boards){
    const inputs=map.map(({seat,view,results})=>{
      const incumbent=view.incumbent,b=results[incumbent]
      return {seat,incumbent,b,ranking:rank(prior.market,base(network,view),b.win)}
    })
    const old=inputs.map(({incumbent,b,ranking},k)=>{
      const q=simulate(incumbent,b,seen=>ranking.find(t=>!seen[t.arm]).arm,a=>map[k].results[a])
      eq(q,archive[offset++].search.old)
      return q
    })
    const runs={}
    for(const mode of modes)runs[mode]=pool(inputs,mode,(s,a,left)=>complete(map[s].results[a],left))
    records.push({terrain,inputs,old,runs,key:group(map[0].view.c)})
  }
  return records
}
export async function run(mode,n){
  const verify=mode==='verify'
  assert.ok(['run','verify','follow'].includes(mode)&&Number.isInteger(n)&&n>=10&&n<=30)
  if(!verify&&stop())return
  const unlock=verify?()=>{}:lock(root)
  try{
    const state=create(),seen=new Set(),plan=recover(state,seen),{model}=freeze()
    save(root,'plan',plan,verify)
    console.log(root)
    let chain=digest(plan),source=plan.source,j=10
    const records=[]
    while(j<=n){
      if(!verify&&stop())return
      if(!ready(j)){
        if(mode!=='follow')throw Error('Missing pair checkpoint '+j)
        await wait(45000);continue
      }
      let last=j
      while(last<n&&ready(last+1))last++
      // history() checks the 108-seat forecast and public board chain.
      // Its packet excludes unlimited maps and includes Shoal's chosen arm.
      for(const packet of history(last)){
        if(packet.group!=='later'||Number(packet.tag.slice(7))<j)continue
        if(!verify&&stop())return
        const tag='series-'+j,stage=get(pairs,tag),archive=get(pairs,'rows-'+tag)
        const prior=get(pairs,'model-'+(j-1)),after=get(pairs,'model-'+j)
        const boards=bind(j,packet,stage,source,prior,after,archive)
        const data=append(model,prior,boards,archive)
        const before=digest(state),result=score(data,state,seen)
        source=digest(stage)
        const row={j,chain,source,packet:packet.seal,market:stage.before,before,state:digest(state),...result}
        save(root,'state-'+j,state,verify)
        save(root,'through-'+j,row,verify)
        chain=digest(row);records.push(row)
        console.log(j,packet.seal,JSON.stringify(row.totals))
        j++
      }
      eq(j,last+1)
    }
    return records
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2]?.slice(2),Number(process.argv[3]??30))
}
