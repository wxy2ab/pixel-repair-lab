import assert from 'node:assert/strict'
import {modes,predict} from './mistvale-evolution-inlet-avenue-train.mjs'
import {limit,spend} from './mistvale-evolution-inlet-portfolio-budget.mjs'
import {checked} from './mistvale-evolution-inlet-pivot-stream.mjs'
import {digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
const sum=(xs,f)=>xs.reduce((s,t)=>s+Number(f(t)),0)
const search=['previous','rank','extend','free']
const tasks=['polish','rescue']
const round=x=>Number(x.toFixed(6))
export function contact(rows,picks){
  const ts=rows.flatMap((t,j)=>t.enlist?[{...t,p:picks[j].chance}]:[])
  const result=xs=>({
    n:xs.length,contact:sum(xs,t=>!!t.attack),forecast:round(sum(xs,t=>t.p)),
    candidates:sum(xs,t=>t.avenue.found),hit:sum(xs,t=>t.avenue.found&&!!t.attack),
    within3:sum(xs,t=>t.attack?.nearest!=null&&t.attack.nearest<=3),
    first3:sum(xs,t=>t.attack?.first!=null&&t.attack.first<=3),
    brier:round(sum(xs,t=>(t.p-Number(!!t.attack))**2)/Math.max(1,xs.length))
  })
  return {all:result(ts),blind:result(ts.filter(t=>!t.avenue.visible)),
    visible:result(ts.filter(t=>t.avenue.visible)),high:result(ts.filter(t=>t.p>=.15)),
    low:result(ts.filter(t=>t.p<.15))}
}
function live(rows,picks,k){
  const games=rows.map((t,j)=>{
    const b=t.results.base,arm=picks[j].live[k],y=t.results[arm]
    return {i:t.i,arm,b,y}
  })
  const byMap=Array.from(Map.groupBy(games,t=>t.i).values(),xs=>
    sum(xs,t=>Number(t.y.win)-Number(t.b.win)))
  return {n:games.length,wins:sum(games,t=>t.y.win),timeouts:sum(games,t=>t.y.timeout),
    gained:sum(games,t=>!t.b.win&&t.y.win),lost:sum(games,t=>t.b.win&&!t.y.win),
    changes:sum(games,t=>t.arm!=='base'),noise2:sum(byMap,x=>x*x)}
}
export function evaluate(rows,picks){
  checked(rows)
  assert.deepEqual(picks.map(t=>[t.i,t.seat,t.base]),rows.map(t=>[t.i,t.seat,t.results.base]))
  const stats={maps:new Set(rows.map(t=>t.i)).size,contact:contact(rows,picks),
    live:Object.fromEntries(modes.map(k=>[k,live(rows,picks,k)]))}
  const traces={}
  for(const task of tasks){
    stats[task]={};traces[task]={}
    for(const mode of search){
      const jobs=picks.map(({i,seat,base,options},j)=>({j,i,seat,base,plan:options[mode]}))
        .filter(t=>t.base.win===(task==='polish'))
      const result=spend(jobs,limit*jobs.length,mode!=='previous',(j,k)=>rows[jobs[j].j].results[k])
      stats[task][mode]=result.stats
      traces[task][mode]=result.events
    }
  }
  return {stats,traces}
}
// A single successful block cannot change the next deployed shadow rule.
export function select(history){
  const past=history.slice(-8),chosen={live:'base',polish:'previous',rescue:'previous',notes:[]}
  for(const task of ['live',...tasks]){
    const live=task==='live',field=live?'wins':'two',base=chosen[task]
    let best=0
    if(past.length<3)continue
    for(const mode of (live?modes:search).slice(1)){
      const rows=past.map(t=>t[task])
      const gains=rows.map(t=>t[mode][field]-t[base][field])
      if(gains.filter(n=>n>0).length<2)continue
      if(live&&sum(rows,t=>t[mode].timeouts-t[base].timeouts)>0)continue
      if(gains.slice(-3).every(n=>n<=0)){chosen.notes.push(task+'/'+mode+'/stalled');continue}
      const penalty=live?sum(rows,t=>t[mode].noise2):sum(gains,x=>x*x)
      const score=sum(gains,x=>x)-Math.sqrt(penalty)*.75
      if(score>best){chosen[task]=mode;best=score}
    }
  }
  return chosen
}
export function totals(stats,choice){
  const t={maps:stats.maps,seats:stats.live.base.n,base:stats.live.base.wins,player:stats.live[choice.live].wins,
    timeouts:stats.live[choice.live].timeouts,baseTimeouts:stats.live.base.timeouts}
  for(const k of tasks){
    const r=stats[k],a=r.previous,b=r[choice[k]]
    t[k]={cases:a.n,baseline:a.two,chosen:b.two,budget:a.budget,spent:b.spent}
  }
  return t
}
export function saveBlock(dir,rows,heads,selection,verify){
  const picks=predict(heads,rows)
  save(dir,'choices',picks,verify)
  const {stats,traces}=evaluate(rows,picks)
  save(dir,'traces',traces,verify)
  const result={selection,stats,choices:digest(picks),traces:digest(traces),summary:totals(stats,selection)}
  save(dir,'report',result,verify)
  return result
}
