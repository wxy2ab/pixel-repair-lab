// SEARCH replay with a predeclared forward cut. No child length, reward,
// arm name or recorded rank is passed to the new scorer.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as input} from './mistvale-evolution-inlet-ladder-climb.mjs'
import {allocate} from './mistvale-evolution-inlet-rung-budget.mjs'
import {fit,rank} from './mistvale-evolution-inlet-splice-rank.mjs'
import {pool,charge} from './mistvale-evolution-inlet-splice-data.mjs'
import {source} from './mistvale-evolution-inlet-splice-check.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-splice-budget.mjs')].sort())
export const root=join(home,'splice-budget',revision)
export const pilot=50
export function test(model,{seat,b,previous,menu,results}){
  const indices=menu.map((_,i)=>i),early=results.findIndex(t=>t.fixed)
  assert.ok(early>=0)
  const fixed=[early,...indices.filter(k=>k!==early)]
  const best=rank(model,b,menu,previous,'full'),cheap=rank(model,b,menu,previous,'fork')
  const ordered={original:indices,fixed,quality:best.map(t=>t.index),work:cheap.map(t=>t.index)}
  const stats={}
  for(const [name,order] of Object.entries(ordered)){
    for(const reuse of [false,true]){
      const tag=name+(reuse?'Cached':'')
      const row=stats[tag]=charge(b,results,order,2*b.actions,reuse)
      if(!reuse&&['original','fixed'].includes(name)){
        const old=allocate(results,b,order[0]).report
        eq([row.hit,row.first,row.orders,row.rounds,row.losses,row.partial,row.tried],
          [old.hit,old.first,old.orders,old.rounds,old.losses,old.partial,old.started])
      }
    }
  }
  return {seat,ordered,prediction:best.map(t=>[t.index,t.prediction]),stats,
    cap:2*b.actions,ceiling:+results.some(t=>t.better)}
}
function accumulate(t,rows,picks){
  t.maps++;t.seats+=rows.length;t.cases+=picks.length
  for(const p of picks){
    t.cap+=p.cap
    t.ceiling+=p.ceiling
    for(const [name,data] of Object.entries(p.stats)){
      const row=t[name]??={}
      for(const [k,v] of Object.entries(data))row[k]=(row[k]??0)+v
    }
  }
}
const blank=()=>({maps:0,seats:0,cases:0,cap:0,ceiling:0})
export async function run(mode,n){
  const verify=mode==='verify',p=get(input,'plan')
  eq(p.split,'search')
  assert.ok(['verify','run','follow'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=p.limit)
  const plan={revision,source:digest(p),limit:p.limit,pilot,split:'search',
    rule:'One common first parent. Same menu. Stop on first strict improvement within two parent lengths. Cached charges one rebuild plus every action from the divergence.'}
  const unlock=verify?()=>{}:lock(root)
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    let chain=digest(plan),parent=plan.source,history=[]
    const full=blank(),later=blank()
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=0;j<n;j++){
      if(stop())return
      while(!existsSync(join(input,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Missing parent '+j)
        if(stop())return
        await wait(30000)
      }
      const dir=join(root,'map-'+j),check=verify||existsSync(join(root,'closed-'+j+'.json'))
      const data=source(j),{rows,seal}=data
      eq(seal.chain,parent)
      const model=fit(history),ticket={j,chain,parent,model,history:digest(history)}
      save(dir,'ticket',ticket,check)
      const {roots,training}=pool(data)
      const picks=roots.map(t=>test(model,t))
      save(dir,'picks',picks,check);save(dir,'labels',training,check)
      accumulate(full,rows,picks)
      if(j>=pilot)accumulate(later,rows,picks)
      history=history.concat(training).slice(-4096)
      parent=digest(seal)
      const s={j,chain,parent,ticket:digest(ticket),picks:digest(picks),labels:digest(training),full,later}
      save(root,'closed-'+j,s,check)
      chain=digest(s)
      if(!verify)console.log('closed',j,full.cases,full.quality?.hit,full.workCached?.hit,later.cases)
    }
    if(n===p.limit)save(root,'summary',{chain,full,later},verify)
    console.log(JSON.stringify({full,later}))
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?get(input,'plan').limit:1)))
}
