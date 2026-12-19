// Train on sealed maps through j-1 and score by matching a pending policy
// at every shared-prefix fork on map j. A replay-based SEARCH diagnostic.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {setPriority,constants} from 'node:os'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {root as labels} from './mistvale-evolution-inlet-rival-lessons.mjs'
import {root as results} from './mistvale-evolution-inlet-rival-factor.mjs'
import {refit,trace} from './mistvale-evolution-inlet-rival-choice.mjs'
const revision=version([...sources('mistvale-evolution-inlet-rival-distill.mjs')].sort())
export const root=join(home,'rival-distill',revision)
const eq=assert.deepEqual
export function metrics(data){
  const sum=f=>data.reduce((s,r)=>s+Number(f(r)),0)
  return {n:data.length,base:sum(r=>r.base.win),column:sum(r=>r.column.win),wins:sum(r=>r.y.win),
    gained:sum(r=>!r.column.win&&r.y.win),lost:sum(r=>r.column.win&&!r.y.win),
    steps:sum(r=>r.route.length)}
}
export async function run(mode,n=360){
  const verify=mode==='verify'
  assert.ok(['run','verify','follow'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=360)
  const unlock=verify?()=>{}:lock(root)
  try{
    const label=get(labels,'plan')
    eq(label.split,'search')
    const plan={revision,split:'search',limit:360,forward:108,source:digest(label),
      rule:'Offline comparisons only. One vote per map. No new map labels until all decisions on it are issued.'}
    save(root,'plan',plan,verify)
    const history=[],all=[],future=[],stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan),source=plan.source,weights=refit([])
    for(let j=0;j<n;j++){
      const file='closed-'+j
      while(!existsSync(join(labels,file+'.json'))){
        if(stop())return
        if(mode!=='follow')throw Error('Missing lesson page '+j)
        await wait(15000)
      }
      if(stop())return
      const closed=existsSync(join(root,file+'.json')),raw=get(labels,file)
      eq([raw.j,raw.chain],[j,source]);source=digest(raw)
      const actual=get(results,file)
      eq(raw.source,digest(actual))
      let ticket=null,rows=[]
      if(actual.result){
        const samples=get(labels,'rows-'+j)
        eq(digest(samples),raw.rows)
        const groups=Map.groupBy(samples,t=>t.seat)
        const picks=actual.result.rows.map(({seat})=>({seat,...trace(weights,groups.get(seat)??[])}))
        const commit={j,chain,weights,picks,maps:history.length}
        ticket=digest(commit)
        save(root,'choice-'+j,commit,closed||verify)
        rows=picks.map((p,i)=>{
          const t=actual.result.rows[i]
          eq(p.seat,t.seat)
          for(const k of p.equivalent)eq(t[k],t[p.plan])
          return {...p,n:actual.result.n,base:t.base,column:t.column,y:t[p.plan]}
        })
        all.push(...rows)
        if(j>=plan.forward)future.push(...rows)
        history.push(samples)
        weights=refit(history)
      }
      const score=rs=>[3,4].map(n=>metrics(rs.filter(t=>t.n===n)))
      const report={j,chain,source,ticket,rows,next:digest(weights),all:score(all),forward:score(future)}
      save(root,file,report,closed||verify)
      chain=digest(report)
      if(rows.length){
        save(root,'weights-'+j,weights,closed||verify)
        console.log(j,JSON.stringify(metrics(all)))
      }
    }
    if(n===plan.limit)save(root,'summary',{chain,weights,all:metrics(all),future:metrics(future)},verify)
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
