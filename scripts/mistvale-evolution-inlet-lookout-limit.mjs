// Audit one budget reservation against fully paid schedules. The first
// seven pages informed development; later pages are still historical.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as flow,setup} from './mistvale-evolution-inlet-lookout-flow.mjs'
import {read} from './mistvale-evolution-inlet-lookout-branches.mjs'
import {recorded} from './mistvale-evolution-inlet-lookout-search.mjs'
import {reserve} from './mistvale-evolution-inlet-lookout-reserve.mjs'
import {request} from './mistvale-evolution-inlet-lookout-learn.mjs'
const revision=version([...sources('mistvale-evolution-inlet-lookout-limit.mjs')])
export const root=join(home,'lookout-limit',revision)
const eq=assert.deepEqual
const sum=(rows,f)=>rows.reduce((s,t)=>s+Number(f(t)),0)
const hit=t=>Number(t.best.length>0)
const reward=(t,k)=>hit(t.calls[k])*(t.base.win?1:1.25)+.15*Math.max(0,t.calls[k].best.length-1)
export function select(history){
  const by=Array.from(Map.groupBy(history.slice(-12).flat(),t=>t.terrain).values())
  const keys=['fixed','simple','board','learn','reserve']
  let selected='fixed',best=0
  const scores={}
  for(const k of keys){
    const deltas=by.map(rs=>sum(rs,t=>reward(t,k)-reward(t,'fixed')))
    const val=sum(deltas,x=>x)-Math.sqrt(sum(deltas,x=>x*x))
    scores[k]=val
    if(history.length>=3&&val>best){selected=k;best=val}
  }
  return {selected,scores}
}
function summarize(rows){
  const stats={}
  for(const k of ['fixed','simple','board','learn','reserve','selected']){
    const diff=t=>hit(t.calls[k])-hit(t.calls.fixed)
    stats[k]={improved:sum(rows,t=>hit(t.calls[k])),rescued:sum(rows,t=>!t.base.win&&hit(t.calls[k])),
      again:sum(rows,t=>Math.max(0,t.calls[k].best.length-1)),spent:sum(rows,t=>t.calls[k].spent),
      completed:sum(rows,t=>t.calls[k].completed),gained:sum(rows,t=>diff(t)>0),lost:sum(rows,t=>diff(t)<0)}
  }
  return {n:rows.length,maps:new Set(rows.map(t=>t.terrain)).size,
    cap:sum(rows,t=>2*t.base.actions),pauses:sum(rows,t=>t.paused),stats}
}
function shrink(t){
  return {spent:t.spent,best:t.best,completed:sum(t.log,e=>['improved','done'].includes(e.event))}
}
export async function run(mode){
  const verify=mode==='verify'
  assert.ok(verify||mode==='run'||mode==='follow')
  const release=verify?()=>{}:lock(root)
  try{
    console.log(root)
    const {plan:p,models,old}=setup(),history=[]
    eq(get(flow,'plan'),p)
    const plan={revision,split:'search',source:digest(p),diagnostic:7,protocol:'One pause and reserved completion, historical paired trials'}
    save(root,'plan',plan,verify)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan)
    for(let b=0;b<36;b++){
      if(stop())return
      const ticket={b,chain,...select(history)}
      save(root,'ticket-'+b,ticket,verify)
      while(!existsSync(join(flow,'closed-'+b+'.json'))){
        if(stop()||mode==='run')return
        assert.ok(!verify&&alive(flow),'Resume Lookout flow')
        await wait(10000)
      }
      const sealed=get(flow,'closed-'+b),head=get(flow,'ticket-'+b),prior=get(flow,'rows-'+b)
      const raw=Array.from({length:6},(_,j)=>read(b*6+j)).flat()
      eq([sealed.rows,sealed.input,sealed.head],[digest(prior),digest(raw),digest(head)])
      const rows=raw.map((t,j)=>{
        const {i,terrain,seat}=t,prev=prior[j]
        eq([i,terrain,seat],[prev.i,prev.terrain,prev.seat])
        const params=request(old,models,t,head.decision,'board')
        const trial=reserve(params,k=>recorded(t.paths[k],t.results[k],models.board.keys))
        if(!trial.swapped)eq(shrink(trial),shrink(prev.calls.fixed))
        const calls=Object.fromEntries(Object.entries({...prev.calls,reserve:trial}).map(([k,v])=>[k,shrink(v)]))
        calls.selected=calls[ticket.selected]
        return {i,seat,terrain,base:prev.base,calls,paused:trial.swapped,log:trial.log}
      })
      history.push(rows)
      const seal={chain,ticket:digest(ticket),source:digest(sealed),rows:digest(rows),
        total:summarize(history.flat()),later:summarize(history.slice(plan.diagnostic).flat())}
      save(root,'rows-'+b,rows,verify);save(root,'closed-'+b,seal,verify)
      chain=digest(seal)
      console.log(b,ticket.selected,JSON.stringify(seal.total.stats.reserve))
    }
    save(root,'summary',{chain,total:summarize(history.flat()),later:summarize(history.slice(plan.diagnostic).flat())},verify)
  }finally{release()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
