import assert from 'node:assert/strict'
import {decide} from './mistvale-evolution-inlet-portfolio-policy.mjs'
import {propose} from './mistvale-evolution-inlet-portfolio-train.mjs'
import {spend,pair,limit} from './mistvale-evolution-inlet-portfolio-budget.mjs'
import {retry} from './mistvale-evolution-inlet-pivot-train.mjs'
import {choose} from './mistvale-evolution-inlet-supply-policy.mjs'
import {checked} from './mistvale-evolution-inlet-pivot-stream.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'

export const live=['base','quote','both','draft','active']
export const search=['caravan/guild','guild/caravan','caravan/line','previous','separate','joint',
  'efficient','density','allocate']
const group=t=>t.base.win?'polish':'rescue'
const sum=(xs,f)=>xs.reduce((s,t)=>s+Number(f(t)),0)
export function prepare(t,heads){
  const {rule,race,invest,enlist,offers}=t
  const state={rule,race,invest,enlist,offers}
  const {live:{draft,both},quote,old}=heads
  const picks={base:'base',quote:choose(quote,state),both:decide(both,state),draft:decide(draft,state),
    active:decide({...both,margin:0},state)}
  const base=t.results.base
  const replay={...state,paid:t.paid,results:{base}}
  const y=propose(heads.search,replay),a=retry(old,replay)
  const plans={previous:{a,b:a==='guild'?'caravan':'guild'}}
  for(const name of search){
    if(name.includes('/')){
      const [a,b]=name.split('/')
      plans[name]={a,b}
    }else if(name!=='previous')plans[name]=pair(y,name==='density'?'allocate':name)
  }
  return {i:t.i,seat:t.seat,players:t.invest.players,picks,base,plans}
}
export function evaluate(clean,rows){
  checked(rows)
  assert.deepEqual(clean.map(t=>[t.i,t.seat,t.base]),rows.map(t=>[t.i,t.seat,t.results.base]))
  const models={},traces={}
  for(const method of live){
    const picked=clean.map((t,j)=>({...t,k:t.picks[method],y:rows[j].results[t.picks[method]]}))
    const maps=Array.from(Map.groupBy(picked,t=>t.i).values(),ts=>sum(ts,t=>
      (+t.y.win-(+t.base.win)-.2*(+t.y.timeout-(+t.base.timeout)))*3/t.players))
    models[method]={wins:sum(picked,t=>t.y.win),timeouts:sum(picked,t=>t.y.timeout),
      gain:sum(picked,t=>!t.base.win&&t.y.win),lost:sum(picked,t=>t.base.win&&!t.y.win),
      actions:sum(picked,t=>t.y.actions),switches:sum(picked,t=>t.k!=='base'),
      net:sum(maps,v=>v),variance:sum(maps,v=>v*v)}
  }
  const results={maps:new Set(clean.map(t=>t.i)).size,n:clean.length,live:models}
  for(const task of ['rescue','polish']){
    const jobs=clean.map((t,j)=>({...t,j})).filter(t=>group(t)===task)
    const out=results[task]={}
    traces[task]={}
    for(const method of search){
      const items=jobs.map(t=>({i:t.i,seat:t.seat,base:t.base,plan:t.plans[method]}))
      const play=(j,k)=>rows[jobs[j].j].results[k]
      const all=spend(items,Number.MAX_SAFE_INTEGER,false,play)
      const run=spend(items,limit*items.length,method==='allocate',play)
      const {n,spent,complete,one,two,repeats,timeouts}=all.stats
      out[method]={full:{n,spent,complete,one,two,repeats,timeouts},equal:run.stats}
      traces[task][method]=run.events
    }
  }
  return {results,traces}
}
export function predict(rows,heads){
  return rows.map(t=>prepare(t,heads))
}
export function chooseMethods(reports){
  const result={live:'base',polish:'previous',rescue:'previous'}
  if(!reports.length)return result
  const score=(k,f)=>sum(reports,p=>f(p.live[k]))
  const total=k=>score(k,r=>r.net)-Math.sqrt(score(k,r=>r.variance))
  const ok=live.filter(k=>score(k,r=>r.timeouts)<=score('base',r=>r.timeouts)&&
    score(k,r=>r.wins)>score('base',r=>r.wins)&&total(k)>0)
  result.live=ok.sort((a,b)=>total(b)-total(a))[0]??'base'
  for(const task of ['polish','rescue']){
    const merit=k=>sum(reports,r=>{
      const s=r[task][k].equal
      return s.two+.1*s.one-.025*s.timeouts-.01*s.repeats
    })
    result[task]=search.slice().sort((a,b)=>merit(b)-merit(a))[0]
  }
  return result
}
export function paired(pred,rows,selection){
  const part=rs=>Object.fromEntries([2,3,4].map(k=>[k,rs.filter(t=>t.players===k)]))
  const actual=pred.map((t,j)=>({...t,y:rows[j].results[t.picks[selection.live]]}))
  const report={}
  for(const [k,ts] of Object.entries(part(actual))){
    report[k]={n:ts.length,base:sum(ts,t=>t.base.win),wins:sum(ts,t=>t.y.win),
      gained:sum(ts,t=>t.y.win&&!t.base.win),lost:sum(ts,t=>!t.y.win&&t.base.win)}
  }
  return {selection,byPlayers:report,outcomes:digest(rows.map(t=>t.results))}
}
