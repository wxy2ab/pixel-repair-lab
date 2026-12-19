// Only show counts on an unfinished match. All performance numbers below
// are from whole sealed blocks, including seats with identical actions.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {home,get,save,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {status as previous} from './mistvale-evolution-inlet-corridor-status.mjs'
import {source,report} from './mistvale-evolution-inlet-hex-rescue.mjs'
import {root as rescue,start,choose} from './mistvale-evolution-inlet-hex-rescue-reserve.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as react} from './mistvale-evolution-inlet-hex-react.mjs'
import {root as stream} from './mistvale-evolution-inlet-hex-forward.mjs'
import {root as delay} from './mistvale-evolution-inlet-hex-delay.mjs'
import {root as wing} from './mistvale-evolution-inlet-hex-wing.mjs'
import {report as totals} from './mistvale-evolution-inlet-hex-band.mjs'

const exists=(d,k)=>existsSync(join(d,k+'.json'))
const eq=assert.deepEqual
export function coverage(){
  const {db,plan,jobs}=start(),prior=get(join(home,'corridor-status'),source)
  eq(get(rescue,'plan'),plan)
  let chain=digest(plan),page
  const wins={}
  for(let pass=1;pass<=6;pass++){
    for(const job of jobs){
      const {i,seat,history}=job
      if(history.some(r=>r.y.win))continue
      const r=db.seat(i,seat),q=choose(r.traces[0],history)
      const d=join(rescue,'pass-'+pass,i+'-'+seat),ticket=get(d,'plan'),rec=get(d,'done')
      eq(ticket,{chain,i,seat,pass,prior:digest(history),base:job.base,q})
      const {key,row}=rec
      eq([key,row.q,row.arm],[digest(ticket),q,q.name])
      const {link,one,receipt}=verified(d,key,r.map,seat,q.name)
      eq([row.link,row.y,row.confirmed,receipt.n,receipt.hash,receipt.repairs,one.data.combat,one.data.repairs],
        [link,terminal(one.data,seat),row.y.win,row.y.actions,row.y.hash,0,db.trace(i,seat,job.base).data.combat,[]])
      history.push(row);chain=digest(rec)
      if(row.y.win)wins[i+'/'+seat]={pass,arm:q.name,link,y:row.y}
    }
    page=get(rescue,'round-'+pass)
    eq(page,report(plan,jobs,chain));chain=digest(page)
  }
  const remaining=prior.remaining.filter(t=>!wins[t.join('/')])
  eq([remaining,prior.solved+Object.keys(wins).length],[page.remaining,page.solved])
  const maps=new Set(db.records.map(r=>r.i))
  eq([maps.size,db.records.length],[48,96])
  const missing=Map.groupBy(remaining,t=>t[0])
  return {split:'search',source,chain,n:prior.n,solved:page.solved,tries:page.tries,
    duplicate:page.duplicate,maps:maps.size,both:maps.size-missing.size,
    neither:[...missing.values()].filter(t=>t.length===2).length,wins,remaining}
}
export function progress(){
  let blocks=0,chain=digest(get(stream,'plan'))
  const pool={forward:[],retrospective:[]}
  while(exists(stream,'closed-'+(blocks+1))){
    const b=++blocks,p=get(stream,'closed-'+b),d=join(stream,'block-'+b)
    const t=get(d,'plan'),r=get(d,'rows')
    eq([t.chain,t.parameters,p.key,p.rows,p.summary,t.b,p.b,p.tag],
      [chain,digest(get(d,'weights')),digest(t),digest(r),totals(r),b,b,t.tag])
    pool[t.tag].push(...r)
    eq(p.totals,totals(pool[t.tag]))
    chain=digest(p)
  }
  const result={active:alive(stream),blocks,chain}
  for(const [tag,rows] of Object.entries(pool)){
    const {n,live,search}=totals(rows)
    const fields=(obj,k)=>Object.fromEntries(Object.entries(obj).map(([a,v])=>[a,v[k]]))
    result[tag]={n,wins:fields(live,'win'),timeouts:fields(live,'timeout'),strict:fields(search,'capped')}
  }
  return result
}
export function wingProgress(data){
  const plan=get(wing,'plan'),db=start().db
  eq([plan.snapshot,plan.jobs],[digest(data),data.remaining])
  let chain=digest(plan),pass=0,remaining=data.remaining
  const sequences=new Map(remaining.map(t=>[t.join('/'),[]]))
  let tries=0,duplicates=0
  const gains=[]
  while(exists(wing,'round-'+(pass+1))){
    pass++
    const page=get(wing,'round-'+pass),pending=[]
    for(const [i,seat] of remaining){
      const h=sequences.get(i+'/'+seat)
      const d=join(wing,'pass-'+pass,i+'-'+seat),t=get(d,'plan'),rec=get(d,'done')
      const r=db.seat(i,seat),{key,row}=rec
      eq([t.i,t.seat,t.chain,t.prior,t.pass,key,t.base,t.q.name],
        [i,seat,chain,digest(h),pass,digest(t),r.traces[0].hash,row.arm])
      eq(row.q,t.q)
      const {link,one,receipt}=verified(d,key,r.map,seat,row.arm)
      eq([link,receipt.hash,receipt.n,receipt.repairs,one.data.combat,terminal(one.data,seat)],
        [row.link,row.y.hash,row.y.actions,0,db.trace(i,seat,t.base).data.combat,row.y])
      chain=digest(rec)
      h.push(row);tries++;duplicates+=+row.duplicate
      if(row.y.win)gains.push([i,seat,row])
      else pending.push([i,seat])
    }
    const order=([i,s])=>plan.jobs.findIndex(([j,k])=>j===i&&s===k)
    gains.sort((a,b)=>order(a)-order(b))
    remaining=pending
    eq(page,{chain,tries,duplicates,remaining,solved:data.solved+gains.length,gains})
    chain=digest(page)
  }
  if(exists(wing,'summary'))eq(get(wing,'summary'),get(wing,'round-'+pass))
  return {active:alive(wing),pass,tries,duplicates,solved:data.solved+gains.length,remaining,
    gains:gains.map(([i,s,r])=>[i,s,r.arm,r.y.rounds,r.y.losses])}
}
export function status(snapshot=false){
  const {polish,dev,fresh,transfer}=previous(),data=coverage(),check=get(delay,'summary')
  eq([digest(get(delay,'plan')),digest(get(delay,'test'))],[check.plan,check.test.key])
  let maps=0
  while(exists(join(react,'map-'+(maps+1)),'done'))maps++
  const late={maps,limit:72,active:alive(react)}
  if(exists(react,'summary')){
    eq(maps,late.limit)
    late.summary=get(react,'summary')
  }
  if(snapshot)save(join(home,'hex-status'),digest(data),data)
  return {dev,polish,wing:exists(wing,'plan')?wingProgress(data):null,fresh:{maps:fresh.maps,blocks:fresh.closed,active:fresh.active},
    transfer:{maps:transfer.maps,done:transfer.complete},late,stream:progress(),
    diagnosis:check.test.vsBase.all,coverage:{key:digest(data),solved:data.solved,n:data.n,
      both:data.both,neither:data.neither,remaining:data.remaining}}
}
if(import.meta.main)console.log(JSON.stringify(status(process.argv.includes('--snapshot'))))
