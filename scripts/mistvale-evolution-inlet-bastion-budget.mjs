// Learning tables for matched SEARCH continuations. Public opening play
// and the replay scheduler have disjoint feature spaces and targets.
import assert from 'node:assert/strict'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {limit} from './mistvale-evolution-inlet-portfolio-budget.mjs'

export const moves=['caravan','guild','foundry','line']
export const tasks=['rescue','polish']
function publicKeys({rule,race,invest:x}){
  assert.equal(x.round,1)
  const a=x.actions,p=x.players
  return ['*','a'+a,'p'+p,'r'+rule,'f'+race,'pa'+p+a,'ar'+a+rule,
    'fc'+x.foundry_can+x.caravan_can,'c'+x.city,'m'+x.rich,'s'+Number(x.gap<17)]
}
function searchKeys(job,mask){
  const {base:y}=job
  const len=Math.min(5,Math.floor(y.actions/650))
  return publicKeys(job).concat(['n'+len,'t'+Number(y.timeout),'d'+Math.min(4,Math.floor(y.rounds/8)),
    'l'+Math.min(3,Math.floor(Math.log2(y.losses+1)/2))]).map(k=>Number(y.win)+'/'+mask+'/'+k)
}
function accumulate(table,keys,j,w,credit,cost){
  for(const key of keys){
    const row=table[key]??=Array.from(moves,()=>[0,0,0])
    const a=row[j]
    a[0]+=w;a[1]+=w*credit;a[2]+=w*cost
  }
}
export function learn(rows){
  const model={play:{},search:{}}
  for(const {rule,race,invest,results} of rows){
    const base=results.base,job={rule,race,invest,base}
    const w=3/invest.players
    const wins=moves.reduce((v,k,j)=>v|(+improves(base,results[k])<<j),0)
    const value=y=>Number(y.win)-.15*Number(y.timeout)
    const keys=publicKeys(job)
    for(const [j,k] of moves.entries())accumulate(model.play,keys,j,w,value(results[k])-value(base),0)
    // Each observation counts once per possible failed subset. Never
    // multiply its weight by the number of paths leading to that subset.
    for(let mask=0;mask<15;mask++){
      if(mask&wins)continue
      const keys=searchKeys(job,mask)
      for(const [j,k] of moves.entries())if(!(mask&(1<<j)))
        accumulate(model.search,keys,j,w,(wins>>j)&1,results[k].actions)
    }
  }
  return model
}
// Average shrunken effects of coarse, overlapping contexts. They are
// correlated, so do not sum sample counts or treat them as independent.
function estimate(table,keys,j){
  const [n,v,c]=table[keys[0]]?.[j]??[0,0,0]
  const mean=v/(n+4),cost=(c+4*limit)/(n+4)
  let signal=0,price=0
  for(const k of keys.slice(1)){
    const [count,credit,spent]=table[k]?.[j]??[0,0,0]
    signal+=(credit-count*mean)/(count+42)
    price+=(spent-count*cost)/(count+22)
  }
  return {value:mean+signal/(keys.length-1),cost:cost+price/(keys.length-1)}
}
export function opening(play,view){
  const keys=publicKeys(view)
  let best='base',score=.012
  for(const [j,k] of moves.entries()){
    const {value}=estimate(play,keys,j)
    if(value>score){best=k;score=value}
  }
  return best
}
export function propose(search,job,mask,force){
  const keys=searchKeys(job,mask)
  let rank=-1,arm
  for(const [j,k] of moves.entries()){
    if((mask&(1<<j))||(force&&force!==k))continue
    const {value,cost}=estimate(search,keys,j)
    const score=value/cost
    if(score>rank){arm=k;rank=score}
  }
  assert.ok(arm)
  return {rank,arm}
}
// An outcome provider is called only once the branch is irrevocably
// selected. Incomplete games consume the balance and reveal no labels.
export function spend(search,jobs,read,{depth=4,cap=limit*jobs.length,first='prior',fifo=false}={}){
  assert.ok(Number.isSafeInteger(cap)&&cap>=0&&[1,2,3,4].includes(depth))
  const stats={n:jobs.length,cap,spent:0,started:0,finished:0,hits:0,tries:[0,0,0,0],
    gains:[0,0,0,0],cut:0,duplicates:0,timeouts:0}
  const events=[],retry=[]
  function offer(j,mask,step,hashes){
    const job=jobs[j]
    const force=fifo?job.prior[step]:!step&&first==='prior'?job.prior[0]:null
    const {arm,rank}=propose(search,job,mask,force)
    return {j,mask,step,hashes,arm,rank}
  }
  const front=jobs.map(({base},j)=>offer(j,0,0,[base.hash]))
  for(let i=0;stats.spent<cap&&(i<front.length||retry.length);){
    // Each seat gets one chance before any second, third or fourth.
    if(i>=front.length&&!fifo)retry.sort((a,b)=>b.rank-a.rank||a.step-b.step||a.j-b.j)
    const {j,mask,step,arm,hashes}=i<front.length?front[i++]:retry.shift()
    const {i:id,seat,base}=jobs[j],y=read(j,arm)
    assert.ok(Number.isSafeInteger(y.actions)&&y.actions>0)
    const charge=Math.min(cap-stats.spent,y.actions)
    const event={i:id,seat,step,arm,charge}
    stats.spent+=charge
    if(!step)stats.started++
    if(charge<y.actions){stats.cut=charge;events.push({...event,cut:true});break}
    const hit=improves(base,y)
    stats.tries[step]++;stats.finished++;stats.gains[step]+=+hit;stats.hits+=+hit
    stats.timeouts+=Number(y.timeout);stats.duplicates+=Number(hashes.includes(y.hash))
    events.push({...event,hit,hash:y.hash})
    if(!hit&&step+1<depth)retry.push(offer(j,mask|1<<moves.indexOf(arm),step+1,[...hashes,y.hash]))
  }
  return {events,stats}
}
export const methods={previous:{fifo:true,depth:2},two:{depth:2},deep:{},replace:{first:'learned'}}
export function measure(model,rows,prior){
  const stats={},events={}
  for(const task of tasks){
    const group=rows.filter(t=>t.results.base.win===(task==='polish'))
    const jobs=group.map(({i,seat,rule,race,invest,enlist,results:{base}})=>{
      const job={i,seat,rule,race,invest,base}
      const pair=prior({...job,enlist,results:{base}})
      assert.ok(pair.length===2&&pair[0]!==pair[1]&&pair.every(k=>moves.includes(k)))
      return {...job,prior:pair}
    })
    const read=(j,k)=>group[j].results[k]
    stats[task]={};events[task]={}
    for(const [m,opts] of Object.entries(methods)){
      const trace=spend(model.search,jobs,read,opts)
      stats[task][m]=trace.stats;events[task][m]=trace.events
    }
  }
  const live={n:rows.length,wins:0,base:0,changed:0,gained:0,lost:0,timeout:0,oldTimeout:0}
  events.live=rows.map(({i,seat,rule,race,invest,results})=>{
    const k=opening(model.play,{rule,race,invest}),b=results.base,y=results[k]
    live.changed+=+(k!=='base');live.wins+=+y.win;live.base+=+b.win
    live.gained+=+(y.win&&!b.win);live.lost+=+(!y.win&&b.win)
    live.timeout+=+y.timeout;live.oldTimeout+=+b.timeout
    return {i,seat,k,hash:y.hash}
  })
  return {stats:{...stats,live},events}
}
