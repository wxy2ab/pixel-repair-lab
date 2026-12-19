// Same-seat, same-time challenge. Reserve and pay for two prefixes;
// compare their scores before either continuation is known. The label
// audit runs separately and may not influence this page's execution.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as fit} from './mistvale-evolution-inlet-lookout-fit.mjs'
import {root as flow,setup} from './mistvale-evolution-inlet-lookout-flow.mjs'
import {read} from './mistvale-evolution-inlet-lookout-branches.mjs'
import {request} from './mistvale-evolution-inlet-lookout-learn.mjs'
import {recorded} from './mistvale-evolution-inlet-lookout-search.mjs'
import {race} from './mistvale-evolution-inlet-lookout-race.mjs'
import {reserve} from './mistvale-evolution-inlet-lookout-reserve.mjs'
const revision=version([...sources('mistvale-evolution-inlet-lookout-compare.mjs')])
export const root=join(home,'lookout-compare',revision)
const sum=(ts,f)=>ts.reduce((s,t)=>s+Number(f(t)),0)
const eq=assert.deepEqual
function models(){
  const {rule,simple}=get(fit,'board-controls'),board=get(fit,'board'),value=get(fit,'model')
  eq([get(fit,'board-seal').models,get(fit,'release').model],[digest({board,simple,rule}),digest(value)])
  return {board:value,simple}
}
export function audit(t,run,order,round){
  const points=order.slice(0,2).map(({k})=>run.log.find(e=>e.k===k&&e.state?.turn===round)?.state)
  if(!run.paired)return null
  const [a,b]=order.map(({k})=>t.results[k])
  if(a.win===b.win)return null
  const delta=points[1].prob-points[0].prob
  return {second:b.win,score:delta===0?.5:Number((delta>0)===b.win),
    choseWinner:Number(run.swapped===b.win),gap:delta}
}
export function stats(rows){
  const stats={}
  for(const k of ['fixed','reserve','simple13','round10','round13','round17','adaptive']){
    const run=t=>t.calls[k]
    const difference=t=>Number(!!run(t).best.length)-Number(!!t.calls.fixed.best.length)
    const scored=rows.map(t=>run(t).audit).filter(Boolean)
    stats[k]={improved:sum(rows,t=>!!run(t).best.length),
      rescued:sum(rows,t=>!t.won&&!!run(t).best.length),again:sum(rows,t=>Math.max(0,run(t).best.length-1)),
      completed:sum(rows,t=>run(t).completed),spent:sum(rows,t=>run(t).spent),
      gained:sum(rows,t=>difference(t)>0),lost:sum(rows,t=>difference(t)<0),
      compared:sum(rows,t=>!!run(t).paired),swapped:sum(rows,t=>!!run(t).swapped),discordant:scored.length,
      firstWins:sum(scored,t=>!t.second),ranking:sum(scored,t=>t.score),picked:sum(scored,t=>t.choseWinner)}
  }
  return {n:rows.length,maps:new Set(rows.map(t=>t.terrain)).size,cap:sum(rows,t=>t.cap),stats}
}
// A change requires a positive net gain after removing the most favorable
// terrain. Ties retain the original scheduler. Terminal annotations from
// the pair audit are not used for model selection.
export function choose(pages){
  const recent=pages.slice(-12).flat()
  const choices=['fixed','reserve','simple13','round10','round13','round17']
  const value=(t,k)=>+!!t.calls[k].best.length*(t.won?1:1.3)+.15*Math.max(0,t.calls[k].best.length-1)
  const scores=choices.map(k=>{
    const effect=Array.from(Map.groupBy(recent,t=>t.terrain).values(),ts=>sum(ts,t=>value(t,k)-value(t,'fixed')))
    return {k,gain:sum(effect,x=>x)-Math.max(0,...effect)}
  })
  const leading=scores.slice().sort((a,b)=>b.gain-a.gain)[0]
  return {scores,k:pages.length>=3&&leading.gain>0?leading.k:'fixed'}
}
function pack(trial){
  const {log,...rest}=trial
  return {...rest,completed:sum(log,t=>['improved','done'].includes(t.event)),hash:digest(log)}
}
export async function run(mode){
  const verify=mode==='verify'
  assert.ok(verify||mode==='follow'||mode==='run')
  const unlock=verify?()=>{}:lock(root)
  try{
    const {plan:p,old}=setup(),weights=models(),keys=get(fit,'board').keys
    eq(get(flow,'plan'),p)
    const plan={revision,split:'search',models:digest(weights),source:digest(p),
      primary:'round13 vs fixed',diagnostics:['reserve','simple13','round10','round17','adaptive'],history:11}
    const past=[]
    let chain=digest(plan)
    console.log(root)
    save(root,'plan',plan,verify)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let b=0;b<36;b++){
      if(stop())return
      const ticket={b,chain,decision:choose(past)}
      save(root,'ticket-'+b,ticket,verify)
      while(!existsSync(join(flow,'closed-'+b+'.json'))){
        if(stop()||mode==='run')return
        assert.ok(!verify&&alive(flow),'Resume source')
        await wait(15000)
      }
      const seal=get(flow,'closed-'+b),original=get(flow,'rows-'+b)
      const data=Array.from({length:6},(_,j)=>read(b*6+j)).flat()
      eq([seal.rows,seal.input],[digest(original),digest(data)])
      const rows=data.map((t,j)=>{
        const {i,seat,terrain}=t,base=t.results.base
        eq([i,seat,terrain],[original[j].i,original[j].seat,original[j].terrain])
        const params=request(old,weights,t,{},'board'),open=k=>recorded(t.paths[k],t.results[k],keys)
        const calls={fixed:pack(original[j].calls.fixed),reserve:pack(reserve(params,open))}
        for(const [k,round] of [['simple13',13],['round10',10],['round13',13],['round17',17]]){
          const model=k==='simple13'?weights.simple:weights.board
          const trial=race({...params,model},open,round)
          calls[k]={...pack(trial),audit:audit(t,trial,params.order,round)}
        }
        calls.adaptive=calls[ticket.decision.k]
        return {i,seat,terrain,won:base.win,cap:2*base.actions,calls}
      })
      past.push(rows)
      const receipt={chain,ticket:digest(ticket),rows:digest(rows),input:seal.input,
        total:stats(past.flat()),later:stats(past.slice(plan.history).flat())}
      save(root,'rows-'+b,rows,verify);save(root,'closed-'+b,receipt,verify)
      chain=digest(receipt)
      console.log(b,ticket.decision.k,JSON.stringify(receipt.total.stats.round13))
    }
    save(root,'summary',{chain,all:stats(past.flat()),later:stats(past.slice(plan.history).flat())},verify)
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
