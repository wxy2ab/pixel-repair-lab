// Materialize only improvements actually reached under each charged
// budget. The control continues in the original order, with no learnt cut.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as raw} from './mistvale-evolution-inlet-shoal-series.mjs'
import {panel} from './mistvale-evolution-inlet-shoal-fit.mjs'
import {controls} from './mistvale-evolution-inlet-shoal-study.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {playback} from './mistvale-evolution-inlet-shoal-learn.mjs'
import {root as source} from './mistvale-evolution-inlet-harbor-pair-deadline-run.mjs'
import {execute} from './mistvale-evolution-inlet-harbor-pair-deadline.mjs'
const revision=version([...sources('mistvale-evolution-inlet-harbor-pair-polish.mjs')])
export const root=join(home,'harbor-pair-polish',revision)
const eq=assert.deepEqual
const has=(d,k)=>existsSync(join(d,k+'.json'))
const sum=(ts,f)=>ts.reduce((s,t)=>s+f(t),0)
const plain={keep:true,reorder:false,cut:0}
export function labels(t,run){
  const b=t.results.base,seen=new Set()
  const steps=[]
  let a='base',spent=0
  for(const {k,paid,reason} of run.log){
    assert.ok(!seen.has(k)&&k!=='base'&&Number.isSafeInteger(paid)&&paid>0)
    seen.add(k)
    spent+=paid
    assert.ok(spent<=2*b.actions)
    if(['switch','late','cap'].includes(reason))continue
    const y=t.results[k]
    eq(y.actions,paid)
    const better=improves(t.results[a],y)
    eq(reason,better?'hit':'miss')
    if(better){
      steps.push({from:a,to:k,spent,result:y})
      a=k
    }
  }
  eq([run.spent,run.best,run.hit],[spent,steps.map(v=>v.to),steps[0]?.to??null])
  return {spent,steps,champion:a}
}
export function pair(t,u,control,model){
  const {i,seat,terrain,c,group,results}=t,b=results.base
  eq([i,seat,terrain,u.cap],[u.i,u.seat,u.terrain,2*b.actions])
  const repeat=execute(control,model,c,b,t.paths.base,plain,playback(t))
  const schedules={old:u.calls.old,plain:repeat,extend:u.calls.extend,auto:u.calls[u.choice]}
  const paths={}
  for(const [name,schedule] of Object.entries(schedules))paths[name]=labels(t,schedule)
  for(const k of ['plain','extend'])eq(paths[k].steps.slice(0,1),paths.old.steps)
  return {i,seat,terrain,group,c,base:b,choice:u.choice,paths}
}
export function summarize(rows){
  const results={n:rows.length,cap:sum(rows,t=>t.base.actions*2)}
  for(const k of ['old','plain','extend','auto']){
    const s=f=>sum(rows,t=>f(t.paths[k],t.base))
    const final=(p,b)=>p.steps.at(-1)?.result??b
    results[k]={paid:s(p=>p.spent),improved:s(p=>+(p.steps.length>0)),
      rescued:s((p,b)=>+(!b.win&&p.steps.length>0)),
      multi:s(p=>+(p.steps.length>1)),again:s(p=>Math.max(0,p.steps.length-1)),
      roundsSaved:s((p,b)=>b.win?b.rounds-final(p,b).rounds:0),
      lossesSaved:s((p,b)=>b.win?b.losses-final(p,b).losses:0)}
  }
  return results
}
export async function run(mode){
  const verify=mode==='verify',control=controls()
  assert.ok(verify||mode==='follow'||mode==='run')
  const unlock=verify?()=>{}:lock(root)
  try{
    console.log(root)
    const p=get(source,'plan'),model=get(source,'model'),seed=get(source,'seed')
    eq([seed.plan,seed.model,p.controls,p.split],[digest(p),digest(model),digest(control),'search'])
    const plan={revision,seed:digest(seed),split:'search',plain,
      format:'One row per physical seat including non-wins. Trajectory IDs are result hashes keyed by terrain, i, seat and arm. No unpaid labels.'}
    save(root,'plan',plan,verify)
    let chain=digest(seed)
    function record(b,phase,input,proof,rows){
      const d=join(root,String(b)),label='page-'+b,check=verify||has(root,label)
      eq(digest(rows),proof)
      eq(input.length,rows.length)
      const training=rows.map((u,j)=>pair(input[j],u,control,model))
      const page={b,phase,proof,hash:digest(training),summary:summarize(training)}
      save(d,'labels',training,check)
      save(root,label,page,check)
      return training
    }
    const diag=get(source,'diagnostic')
    eq(diag.seed,chain)
    record(0,'diagnostic',panel(205,210),diag.rows,get(source,'diagnostic-rows'))
    const history={historical:[],forward:[]}
    for(let b=1;b<=30;b++){
      while(!has(source,'closed-'+b)){
        if(mode==='run'||!verify&&existsSync(join(root,'STOP')))return
        assert.ok(!verify&&alive(source),'Resume deadline-run')
        await wait(20000)
      }
      if(!verify&&existsSync(join(root,'STOP')))return
      const seal=get(source,'closed-'+b),ticket=get(source,'ticket-'+b)
      const tapes=packed(join(raw,'block-'+b,'tapes.json.gz'))
      eq([seal.b,seal.chain,seal.ticket,seal.source,tapes.ids,seal.phase],
        [b,chain,digest(ticket),digest(tapes),p.queue.slice((b-1)*36,b*36),ticket.phase])
      chain=digest(seal)
      const rows=get(join(source,'block-'+b),'rows')
      for(const t of rows)eq(ticket.gates[t.won],t.choice)
      history[seal.phase].push(...record(b,seal.phase,tapes.rows,seal.hash,rows))
      save(root,'totals-'+b,{chain,phase:seal.phase,summary:summarize(history[seal.phase])},verify)
      console.log('ready',b,seal.phase)
    }
    const report={chain}
    for(const k of Object.keys(history))if(history[k].length)report[k]=summarize(history[k])
    save(root,'summary',report,verify)
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
