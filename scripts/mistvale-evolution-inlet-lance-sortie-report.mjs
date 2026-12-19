// Read sealed SEARCH outputs only. Independent tournament access is
// restricted to process health and numbers of finished games.
import assert from 'node:assert/strict'
import {existsSync,readdirSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {digest,get,alive,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {independent,progress,warnings} from './mistvale-evolution-inlet-lance-harbor-report.mjs'
import {has} from './mistvale-evolution-inlet-lance-control.mjs'
import {root as history,warm} from './mistvale-evolution-inlet-lance-sortie-fit.mjs'
import {root as loop,totals,order,task,seats} from './mistvale-evolution-inlet-lance-sortie-loop.mjs'
import {root as city,stats} from './mistvale-evolution-inlet-lance-sortie-city.mjs'
import {root as transfer,proposal,summary} from './mistvale-evolution-inlet-lance-sortie-transfer.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {init,teach,exportPolicy,replay} from './mistvale-evolution-inlet-lance-sortie-train.mjs'
import {inspect} from './mistvale-evolution-inlet-lance-sortie-pace-check.mjs'
import {root as pace,boundary} from './mistvale-evolution-inlet-lance-sortie-pace.mjs'
import {union} from './mistvale-evolution-inlet-lance-sortie-vault.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'

const eq=assert.deepEqual
export function frontier(row,names){
  const b=row.results.base,seen=new Set()
  const wins=names.filter(a=>{
    const y=row.results[a]
    if(!strict(b,y)||seen.has(y.hash))return false
    seen.add(y.hash)
    return true
  })
  return wins.filter(a=>!wins.some(k=>strict(row.results[a],row.results[k])))
}
export function cost(row,name){
  const r=row.runs[name],through=[],seen=new Set()
  let spent=0,first=null,incumbent=row.results.base
  const best=[]
  for(const {a,cost,status} of r.log){
    const y=row.results[a],room=2*row.results.base.actions-spent
    assert.ok(row.arms.includes(a)&&!seen.has(a)&&room>0)
    seen.add(a)
    eq(cost,Math.min(room,y.actions))
    spent+=cost
    if(y.actions>room){eq(status,'cap');continue}
    const hit=strict(incumbent,y)
    eq(status,hit?'hit':'miss')
    through.push(a)
    if(hit){
      first??=spent
      best.push(a)
      incumbent=y
    }
  }
  assert.ok(spent===2*row.results.base.actions||seen.size===row.arms.length)
  eq([best,spent],[r.best,r.spent])
  const options=frontier(row,through)
  return {spent,first,options}
}
export function costs(rows){
  const all={multi:0,improvable:0},race={}
  for(const t of rows){
    const full=frontier(t,t.arms)
    all.multi+=+(full.length>1);all.improvable+=+(full.length>0)
    for(const k of ['fixed','adaptive']){
      const r=cost(t,k),s=race[k]??={hits:0,untilFirstOrEnd:0,multi:0}
      s.hits+=+(r.first!==null);s.untilFirstOrEnd+=r.first??r.spent
      s.multi+=+(r.options.length>1)
    }
  }
  return {all,...race}
}
function status(dir,target,ready,threshold,names){
  const files=new Set(readdirSync(dir)),keys=names??Array.from({length:target},(_,i)=>'closed-'+i)
  const ts=f=>statSync(join(dir,f),{throwIfNoEntry:false})?.mtimeMs??null
  const i=keys.findIndex(k=>!files.has(k+'.json'))
  const n=i<0?target:i
  return progress(keys,files,{alive:alive(dir),stop:files.has('STOP'),threshold,now:Date.now(),
    started:ts('trainer.pid'),lastAt:n?ts(keys[n-1]+'.json'):null,inputAt:n<target&&ready(n)?0:null})
}
// Validate the selected player and both optimizer bills using earlier boards
// only. Recompute each model update even if a stale summary looks plausible.
function strong(n,{state:seed,model:frozen,stamp}){
  const p=get(loop,'plan'),state=init(),rows=[],counts={2:0,3:0,4:0}
  state.history=seed.history.map(t=>({...t,weight:.45}))
  eq([p.split,p.stamp,p.initial,p.frozen,p.order],['search',stamp,digest(state),digest(frozen),order])
  let chain=digest(p),latest=null
  for(let i=0;i<n;i++){
    const j=order[i],s=get(loop,'closed-'+i)
    eq([s.i,s.j,s.chain],[i,j,chain])
    if(s.record){
      const d=join(loop,'map-'+j),ticket=get(d,'ticket'),bids=get(d,'bids')
      const {m,tasks,views}=ticket,model=exportPolicy(state)
      eq([ticket.i,ticket.j,ticket.chain,ticket.stamp,ticket.prior,ticket.player],
        [i,j,chain,s.stamp,digest(state),digest(model)])
      eq([bids.ticket,digest(bids)],[digest(ticket),s.record.key])
      const selected=seats(m,counts[m.players]++)
      eq(tasks,selected.map(k=>task(model,frozen,j,k,views[k].x)))
      const batch=tasks.map((t,k)=>{
        const r=get(d,'seat-'+t.seat),{results,runs,proofs,...choice}=r
        eq(choice,t)
        eq(bids.budget[k].b,results.base)
        for(const a of t.arms)eq(proofs[a].y,results[a])
        for(const key of ['fixed','adaptive']){
          const read=(a,left)=>results[a].actions>left?{cost:left}:{cost:results[a].actions,y:results[a]}
          eq(runs[key],replay(state,t.x,results.base,t.arms,read,key==='adaptive'))
        }
        return r
      })
      teach(state,model,batch)
      const next=exportPolicy(state)
      eq([digest(batch),digest(next),digest(state),get(d,'model')],[s.record.batch,s.record.model,s.record.after,next])
      rows.push(...batch)
    }
    eq(s.counts,counts)
    latest=s.total
    chain=digest(s)
  }
  const total=totals(rows)
  if(n)eq(total,latest)
  const eligible={}
  for(const t of rows)for(const k of Object.keys({...t.plan.routes,...t.compare}))eligible[k]=(eligible[k]??0)+1
  return {counts,chain,pick:exportPolicy(state).pick,dry:state.dry,eligible,costs:costs(rows),...total}
}
function shifts(n,{model,stamp},raw){
  const p=get(transfer,'plan'),main=[],early=[]
  eq([p.split,p.model,p.stamp,p.source],['search',digest(model),stamp,digest(get(raw,'plan'))])
  let chain=digest(p),duels=0,last
  for(let j=0;j<n;j++){
    const s=get(transfer,'closed-'+j),input=get(raw,'map-'+(j+1))
    eq([s.j,s.chain,s.prior],[j,chain,digest(input)])
    if(s.receipt){
      const d=join(transfer,'map-'+s.receipt.i),ticket=get(d,'ticket'),rows=get(d,'rows')
      eq([ticket.j,ticket.i,ticket.chain,ticket.prior,ticket.duels],[j,input.i,chain,s.prior,duels])
      eq([s.receipt.key,s.receipt.rows,rows.length],[digest(ticket),digest(rows),2])
      for(const [k,r] of rows.entries()){
        const {results,trials,...claim}=r
        const x=ticket.views[k].x
        eq(claim,ticket.tasks[k])
        eq(claim,{seat:k,x,...proposal(model,x)})
        for(const a of claim.arms)eq(results[a],trials[a].y)
      }
      const batch=duels<p.excluded?early:main
      batch.push(...rows)
      duels++
    }
    last=s;chain=digest(s)
  }
  const total={early:summary(early),main:summary(main)}
  if(n)eq([last.early,last.main],[total.early,total.main])
  return {chain,...total}
}
function towns(n){
  const p=get(city,'plan'),rows=[]
  eq(p.split,'search')
  let chain=digest(p),last
  for(let j=0;j<n;j++){
    const i=p.maps[j].i,d=join(city,'map-'+i),s=get(city,'closed-'+j)
    eq(s.ticket,{j,i,chain});eq(get(d,'ticket'),s.ticket)
    const batch=p.maps[j].seats.flatMap(k=>p.arms.map(a=>{
      const r=get(d,a+'-'+k)
      eq([r.i,r.arm,r.seat],[i,a,k])
      return r
    }))
    eq(digest(batch),s.batch);rows.push(...batch)
    last=s;chain=digest(s)
  }
  const result=stats(rows)
  if(n)eq(result,last.summary)
  const others=rows.filter(r=>!p.excluded.includes(r.i)&&r.b.win)
  const cheaper=others.filter(r=>r.y.win&&r.y.rounds<r.b.rounds&&r.y.losses<=r.b.losses)
  return {chain,...result,wonFaster:cheaper.length,savedRounds:cheaper.reduce((s,t)=>s+t.b.rounds-t.y.rounds,0),
    increasedLosses:others.filter(t=>t.y.losses>t.b.losses).length}
}
export function report(threshold=1800){
  const training=get(history,'summary'),current=warm(),arena=independent()
  const raw=join(home,'variety',get(series,'plan').provenance.variety)
  const pages=[boundary,...Array.from({length:30},(_,j)=>(j+1)*36)].sort((a,b)=>a-b)
  const stages={
    timing:status(pace,pages.length,k=>existsSync(join(transfer,'closed-'+(pages[k]-1)+'.json')),threshold,pages.map(k=>'through-'+k)),
    loop:status(loop,order.length,k=>has(order[k]),threshold),
    transfer:status(transfer,1080,k=>existsSync(join(raw,'map-'+(k+1)+'.json')),threshold),
    city:status(city,32,()=>true,threshold)}
  const {summary:combined,sources}=union(null)
  return {vault:{combined,sources},timing:inspect().summary,at:new Date().toISOString(),split:'search',warnings:warnings(stages,arena),arena,stages,
    training:training.total,strong:strong(stages.loop.done,current),
    transfer:shifts(stages.transfer.done,current,raw),city:towns(stages.city.done)}
}
if(import.meta.main)console.log(JSON.stringify(report(),null,2))
