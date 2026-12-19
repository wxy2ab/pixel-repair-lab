// Identify deployment, target choice and mid-game regrouping separately.
import {player as deploy} from './mistvale-evolution-inlet-refuge-counter.mjs'
import {player as rush} from './mistvale-evolution-inlet-refuge-vanguard.mjs'
import {wing,variants} from './mistvale-evolution-inlet-scout-flank.mjs'
import {hunt,options} from './mistvale-evolution-inlet-scout-hunt.mjs'
export const arms=['column','wait','v5','wing3','rally','hunt0','focus']
export const defaults=n=>n===3?'marksman':'pair'
export function policy(k,n){
  const ordinary=deploy(defaults(n))
  if(k==='column')return ordinary
  if(k==='wing3')return wing(variants[3])
  if(k==='hunt0')return hunt(options[0])
  if(k==='focus')return (M,ctx,base,record)=>{
    let seen
    const scoped=Object.create(M,{v7Context:{value:s=>{
      const c=M.v7Context(s)
      if(!seen||s.round<6)return c
      const lord=c.ranked.find(t=>t.side===seen&&t.lord)
      return lord?{...c,ranked:[lord,...c.ranked.filter(t=>t!==lord)]}:c
    }}})
    const hook={...ctx,notify:e=>{
      if(e.stage==='vanguard'&&e.round===5&&e.why==='strike')seen=e.opponent
      ctx.notify(e)
    }}
    return hunt(options[0])(scoped,hook,base,record)
  }
  if(k==='v5')return rush(5)
  if(!['rally','wait'].includes(k))throw Error('Unknown regrouping plan')
  return (M,ctx,base,record)=>{
    const delayed=ordinary(M,ctx,base,record)
    if(k==='wait')return v=>v.round<5?base(v):delayed(v)
    const start=rush(5)(M,ctx,base,record)
    const end=hunt({...options[0],lead:null})(M,ctx,base,record)
    return v=>v.round<6?start(v):end(v)
  }
}
// Count entire rotations. Keep the search budget objective separate from
// promotion, since a useful rescue attempt can lose existing wins.
export function schedule(history,n){
  const past=history.filter(t=>t.n===n).slice(-32)
  const total=k=>past.reduce((a,t)=>a+t.wins[k],0)
  let live='column',top=0
  for(const k of arms.slice(1)){
    const net=total(k)-total('column')
    const delta=past.reduce((a,t)=>a+Math.sign(t.wins[k]-t.wins.column),0)
    if(past.length>=4&&net>=3&&net>top&&delta>=2&&past.every(t=>t.timeouts[k]<=t.timeouts.column)){
      live=k;top=net
    }
  }
  const queue=[],seats=past.flatMap(t=>t.rows)
  // Starting with the games still unsolved by the previous search steps,
  // pick the next attempt by historical rescues per thousand commands.
  let todo=seats.filter(t=>!t.column.win)
  const candidates=['wait','wing3','rally','hunt0','focus']
  while(candidates.length){
    const score=k=>{
      const solved=todo.reduce((q,t)=>q+ +t[k].win,0)
      const cost=todo.reduce((q,t)=>q+t[k].actions,0)/1000
      return (1+solved)/(2+cost)
    }
    const k=candidates.slice().sort((a,b)=>score(b)-score(a))[0]
    queue.push(k);candidates.splice(candidates.indexOf(k),1)
    todo=todo.filter(t=>!t[k].win)
  }
  return {past:past.length,live,queue}
}
export function stats(n,rows,job){
  const count=f=>rows.filter(f).length
  const by=key=>Object.fromEntries(arms.map(k=>[k,count(t=>t[k][key])]))
  const tries=queue=>rows.reduce((a,t)=>{
    if(t.column.win)return a
    const i=queue.findIndex(k=>t[k].win)
    return a+(i<0?queue.length:i+1)
  },0)
  const armsMade=['wait','wing3','rally','hunt0','focus']
  return {n,rows,wins:by('win'),timeouts:by('timeout'),live:count(t=>t[job.live].win),
    solved:count(t=>arms.some(k=>t[k].win)),base:count(t=>t.base.win),
    tries:tries(job.queue),fixed:tries(armsMade)}
}
export function aggregate(history){
  const sum=f=>history.reduce((s,t)=>s+f(t),0)
  const by=f=>Object.fromEntries(arms.map(k=>[k,sum(t=>f(t,k))]))
  return {maps:history.length,seats:sum(t=>t.n),base:sum(t=>t.base),live:sum(t=>t.live),
    wins:by((t,k)=>t.wins[k]),saved:by((t,k)=>t.rows.filter(r=>r[k].win&&!r.column.win).length),
    lost:by((t,k)=>t.rows.filter(r=>!r[k].win&&r.column.win).length),
    timeouts:by((t,k)=>t.timeouts[k]),solved:sum(t=>t.solved),tries:sum(t=>t.tries),fixed:sum(t=>t.fixed)}
}
