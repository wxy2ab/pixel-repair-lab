// Continue a previously scheduled pair only if its whole trace fitted
// the cap. The provider reveals a new result only when it has been bought.
import assert from 'node:assert/strict'
import {moves,propose,tasks} from './mistvale-evolution-inlet-bastion-budget.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

export function extend(search,jobs,prior,read,cap){
  const key=t=>t.i+'/'+t.seat
  const seats=new Map(jobs.map((t,j)=>[key(t),{j,hit:false,mask:0,step:0}]))
  assert.ok(Number.isSafeInteger(cap)&&cap>=0&&seats.size===jobs.length)
  const stats={cap,spent:0,initial:0,third:0,fourth:0,extra:0,finished:0,cut:0,hits:0}
  const events=[]
  for(const e of prior){
    const seat=seats.get(key(e)),bit=1<<moves.indexOf(e.k)
    assert.ok(seat&&!seat.hit&&moves.includes(e.k)&&!(seat.mask&bit)&&seat.step===Number(e.second))
    assert.ok(Number.isSafeInteger(e.charge)&&e.charge>0)
    stats.spent+=e.charge
    assert.ok(stats.spent<=cap)
    if(e.cut){assert.equal(stats.spent,cap);break}
    seat.mask|=bit;seat.step++
    if(e.hit){seat.hit=true;stats.initial++}
  }
  stats.hits=stats.initial
  if(stats.spent===cap)return {stats,events}
  const queue=[]
  function push(seat){
    const {j,mask}=seat
    queue.push({seat,...propose(search,jobs[j],mask)})
  }
  for(const seat of seats.values())if(!seat.hit){
    assert.equal(seat.step,2)
    push(seat)
  }
  while(queue.length&&stats.spent<cap){
    queue.sort((a,b)=>b.rank-a.rank||a.seat.step-b.seat.step||a.seat.j-b.seat.j)
    const {seat,arm}=queue.shift(),{j,step}=seat,job=jobs[j]
    const y=read(j,arm)
    assert.ok(Number.isSafeInteger(y.actions)&&y.actions>0)
    const charge=Math.min(y.actions,cap-stats.spent)
    stats.spent+=charge;stats.extra+=charge
    const event={i:job.i,seat:job.seat,step,arm,charge}
    if(charge<y.actions){stats.cut=charge;events.push({...event,cut:true});break}
    const hit=improves(job.base,y)
    stats.finished++;stats.hits+=+hit
    stats[step===2?'third':'fourth']+=+hit
    events.push({...event,hit,hash:y.hash})
    if(!hit&&step===2){seat.step++;seat.mask|=1<<moves.indexOf(arm);push(seat)}
  }
  return {stats,events}
}
// Select separately for rescue and polishing. Falling back still allows
// spare commands to be used after the incumbent's complete schedule.
export function select(history){
  const recent=history.slice(-8)
  const out={live:'base',diagnosis:[]}
  function qualifies(name,diffs){
    if(diffs.length>=3&&diffs.slice(-3).every(d=>d<=0)){
      out.diagnosis.push(name)
      return 0
    }
    if(diffs.filter(d=>d>0).length<2)return 0
    return diffs.reduce((s,d)=>s+d,0)-Math.sqrt(diffs.reduce((s,d)=>s+d*d,0))
  }
  for(const k of tasks){
    out[k]='extend'
    let best=0
    for(const m of ['deep','replace']){
      const score=qualifies(k+'/'+m,recent.map(t=>t[k][m].hits-t[k].extend.hits))
      if(score>best){best=score;out[k]=m}
    }
  }
  const q=qualifies('live',recent.map(t=>t.live.wins-t.live.base))
  if(q>0&&recent.reduce((s,t)=>s+t.live.timeout-t.live.oldTimeout,0)<=0)out.live='opening'
  return out
}
export function add(totals,s,selection){
  function count(k,n){totals[k]=(totals[k]??0)+n}
  const live=s.live
  count('maps',12);count('seats',live.n)
  for(const k of ['base','wins','timeout','oldTimeout'])count(k,live[k])
  count('chosen',selection.live==='base'?live.base:live.wins)
  count('chosenTimeout',selection.live==='base'?live.oldTimeout:live.timeout)
  for(const k of tasks){
    const next=s[k][selection[k]],e=s[k].extend
    const plus=(name,n)=>count(k+'_'+name,n)
    plus('n',s[k].previous.n);plus('previous',s[k].previous.hits);plus('portfolio',e.initial)
    plus('extend',e.hits);plus('extra',e.extra);plus('third',e.third);plus('fourth',e.fourth)
    plus('deep',s[k].deep.hits);plus('two',s[k].two.hits);plus('replace',s[k].replace.hits)
    plus('chosen',next.hits);plus('spent',next.spent);plus('cap',next.cap)
  }
}
