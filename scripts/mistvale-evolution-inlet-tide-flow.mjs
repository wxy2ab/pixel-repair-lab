// Freeze before each incoming block, including manual restarts. Only
// the completion marker authorizes loading a block's matched terminals.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {root as fit} from './mistvale-evolution-inlet-tide-fit.mjs'
import {root as feed,jobs} from './mistvale-evolution-inlet-tide-feed.mjs'
import {refit,measure} from './mistvale-evolution-inlet-tide-cycle.mjs'
import {evaluate} from './mistvale-evolution-inlet-tide-learn.mjs'

const revision=version([...sources('mistvale-evolution-inlet-tide-flow.mjs')])
export const root=join(home,'tide-flow',revision)
const eq=assert.deepEqual
const exists=(d,k)=>existsSync(join(d,k+'.json'))
export async function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=60&&['--run','--verify','--follow'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  try{
    const src=inputs(),s=get(feed,'plan'),prior=get(fit,'ticket'),seed=get(fit,'train'),cal=get(fit,'cal')
    eq([s.split,s.jobs,s.provenance,digest(seed),digest(cal)],['search',jobs(src),src.provenance,prior.train,prior.cal])
    const plan={revision,seed:digest(prior),source:digest(s),split:'search',size:12,blocks:60,
      live:'guarded vs V13.12',search:'guarded vs frozen table',history:'last 8 blocks and two-strike rollback'}
    save(root,'plan',plan,verify);console.log(root)
    const pool={forward:[],retrospective:[]},history=[],examples=[]
    let chain=digest(plan),up=plan.source
    const seen=new Set([...seed,...cal].map(t=>t.terrain))
    for(let b=1;b<=limit;b++){
      const d=join(root,'block-'+b),name='closed-'+b,known=exists(d,'plan'),closed=exists(root,name)
      if(!verify&&existsSync(join(root,'STOP')))return
      if(verify)assert.ok(closed)
      const model=known&&!verify?get(d,'model'):refit(seed,cal,examples,history)
      save(d,'model',model,known||verify)
      const indices=s.jobs[b-1]
      const tag=known?get(d,'plan').tag:indices.some(j=>src.started(j))?'retrospective':'forward'
      assert.ok(Object.hasOwn(pool,tag))
      const ticket={b,chain,up,indices,model:digest(model),tag,n:examples.length}
      save(d,'plan',ticket,known||verify)
      if(!closed)console.log(JSON.stringify({b,tag,live:model.live.strategy,search:model.search.strategy,
        reason:[model.live.reason,model.search.reason],extra:model.extra,key:digest(ticket)}))
      while(!exists(feed,name)){
        assert.ok(!closed&&!verify)
        if(mode!=='--follow'||!alive(feed)||existsSync(join(root,'STOP')))return
        await wait(15000)
      }
      const page=get(feed,name),ts=get(feed,'rows-'+b)
      eq([page.b,page.chain,page.rows,ts.map(t=>[t.i,t.seat,t.terrain])],
        [b,up,digest(ts),indices.flatMap(j=>src.queue[j].seats.map(k=>[src.queue[j].i,k,src.queue[j].terrain]))])
      for(const j of indices){
        const tile=src.queue[j].terrain
        assert.ok(!seen.has(tile));seen.add(tile)
      }
      const result=measure(model,ts)
      save(d,'result',result,closed||verify)
      const {rows,feedback}=result
      examples.push(...ts.map((t,k)=>({t,f:feedback[k]})))
      history.push(rows);pool[tag].push(...rows);up=digest(page)
      const totals=evaluate(pool[tag]),stats=evaluate(rows)
      const report={key:digest(ticket),up,tag,result:digest(result),stats,totals}
      save(root,name,report,closed||verify)
      chain=digest(report)
      if(!closed||b===limit)console.log(JSON.stringify({b,chain,n:totals.n,player:totals.live.cycle,search:totals.search.cycle}))
    }
    if(limit===60){
      const next=refit(seed,cal,examples,history)
      save(root,'next',next,verify)
      save(root,'summary',{chain,next:digest(next),byGroup:Object.fromEntries(Object.entries(pool).map(
        ([k,r])=>[k,r.length?evaluate(r):null]))},verify)
    }
  }finally{release()}
}
if(import.meta.main)await run(Number(process.argv[2]),process.argv[3])
