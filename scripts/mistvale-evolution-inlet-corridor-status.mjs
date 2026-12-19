// The immutable old ledger remains the denominator. Add only terminal
// victories with an exact same-seat, zero-repair replay and matching RNG.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {home,get,save,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {readLedger} from './mistvale-evolution-inlet-corridor-ledger.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {status as prior} from './mistvale-evolution-inlet-bastion-status.mjs'
const keys={
  pilot:'8896109fca02863c83f00102cea082b387860a540631a75b963fd6d5ab9f51a4',
  deploy:'473a62bf87955640467e8c104e5ccdd7bd5b262c7925a649b4667297d84ecc08',
  dive:'f9f379085a21f019f75e95fcece5f68b2b8d66a4c6498de0cd5eb48373e14dfa',
  wave:'4814a6fa4e96942bf9e0c3cd6f8bb01343678bdbab01743bb5d7d086b2224ab6',
  retry:'194889f75e64922592cea075b6d740e2847d355a20c0ab9ca2dc9cf79bdcb5b1',
  transfer:'0a5d3d9f32feaf5c5ca740b1efd27e89434a1b8d3828cef9a46f94dfa5cd402f',
  fresh:'5f2545cca1ac154ff4eabd5e744158aff4deeb183e10a61f770f8996c88bd468'
}
const path=name=>join(home,'corridor-'+name,keys[name])
const exists=(d,k)=>existsSync(join(d,k+'.json'))
const tag=(i,s)=>i+'/'+s
const eq=assert.deepEqual
export function check(d,key,r,t){
  const {i,seat,map}=r,{arm,y}=t
  assert.ok(/^[a-z0-9-]+$/.test(arm)&&y.win)
  const file=join(d,'games',[i,seat,arm].join('-')+'.json.gz')
  const {one,receipt,request,link}=JSON.parse(gunzipSync(readFileSync(file)))
  eq([request,link,digest([request,one,receipt])],[digest([key,i,map.terrain,seat,arm]),t.link,t.link])
  const {data}=one,h=createHash('sha256')
  for(const a of data.trace)h.update(JSON.stringify(a)+'\n')
  eq([data.combat,data.terrain,data.result.winner,data.result.losses[seat],data.result.rounds,data.repairs,
    receipt.repairs,data.trace.length,receipt.n,receipt.hash,data.hash,h.digest('hex')],
    [map.config.seed,map.terrain,seat,y.losses,y.rounds,[],0,y.actions,y.actions,y.hash,y.hash,y.hash])
  for(const a of one.orders[seat])eq(data.trace[a.offset],[seat,a.round,a.action])
  return file
}
// Only advance an existing non-dominated victory. Beating an obsolete
// replay or trading extra losses for a quicker finish does not qualify.
export function beatsFrontier(r,y){
  return y.win&&r.traces.some(t=>r.frontier.includes(t.hash)&&improves(t,y))
}
export function strongest(wins){
  const better=(a,b)=>b.losses<=a.losses&&b.rounds<=a.rounds&&
    (b.losses<a.losses||b.rounds<a.rounds)
  return wins.filter(a=>!wins.some(b=>better(a,b)))
}
export function coverage(){
  const db=readLedger(),jobs={},newWins=new Map(),pareto=new Map()
  function take(name,d,key,r,t){
    if(!t.y.win)return
    const id=tag(r.i,r.seat),old=r.traces.filter(y=>y.win)
    if(old.some(y=>y.hash===t.y.hash)||old.length&&!beatsFrontier(r,t.y))return
    const store=old.length?pareto:newWins
    const wins=store.get(id)??[]
    check(d,key,r,t)
    if(!wins.some(y=>y.hash===t.y.hash)){
      const {rounds,losses,hash}=t.y
      wins.push({name,arm:t.arm,rounds,losses,hash,link:t.link})
    }
    store.set(id,wins)
  }
  for(const name of ['pilot','deploy','dive']){
    const dir=path(name),p=get(dir,'plan')
    eq([p.split,p.revision],['search',keys[name]])
    let chain=digest(p),n=0,stats
    for(const [i,seat] of p.jobs){
      const d=join(dir,'seat-'+(n+1))
      if(!exists(d,'done'))break
      const plan=get(d,'plan'),page=get(d,'done'),r=db.seat(i,seat),key=digest(plan)
      eq([plan.chain,plan.i,plan.seat,plan.j,page.key,page.row.i,page.row.seat,page.row.base.hash],
        [chain,i,seat,n,key,i,seat,r.traces[0].hash])
      for(const a of p.modes)take(name,d,key,r,page.row[a])
      chain=digest(page);n++;stats=page.totals
    }
    jobs[name]={n,limit:p.jobs.length,active:alive(dir),complete:exists(dir,'summary'),chain,
      totals:n===p.jobs.length?stats:null}
  }
  const dir=path('wave'),p=get(dir,'plan'),won=new Set()
  eq([p.split,p.revision,p.ledger],['search',keys.wave,db.key])
  let chain=digest(p),attempts=0,rounds=0
  waves:for(let pass=1;pass<=8;pass++){
    for(const [i,seat] of p.source.jobs){
      if(won.has(tag(i,seat)))continue
      const d=join(dir,'pass-'+pass,i+'-'+seat)
      if(!exists(d,'done'))break waves
      const t=get(d,'plan'),z=get(d,'done')
      eq([t.pass,t.i,t.seat,t.chain,z.key],[pass,i,seat,chain,digest(t)])
      take('wave',d,z.key,db.seat(i,seat),z.row)
      if(z.row.y.win)won.add(tag(i,seat))
      attempts++;chain=digest(z)
    }
    if(!exists(dir,'round-'+pass))break
    const z=get(dir,'round-'+pass)
    eq([z.chain,z.tries],[chain,attempts])
    chain=digest(z);rounds++
  }
  jobs.wave={attempts,rounds,active:alive(dir),complete:exists(dir,'summary'),chain}
  const retry=path('retry')
  if(exists(retry,'plan')){
    const spec=get(retry,'plan')
    const source=get(join(home,'corridor-status'),spec.source)
    eq([spec.split,spec.revision,digest(source),source.source,spec.jobs],
      ['search',keys.retry,spec.source,db.key,source.remaining])
    let chain=digest(spec),attempts=0,rounds=0
    const rescued=new Set(),history=new Map()
    for(const job of spec.jobs)history.set(job.join('/'),[])
    passes:for(let pass=1;pass<=8;pass++){
      for(const [i,seat] of spec.jobs){
        const id=tag(i,seat)
        if(rescued.has(id))continue
        const d=join(retry,'pass-'+pass,i+'-'+seat)
        if(!exists(d,'done'))break passes
        const r=db.seat(i,seat),t=get(d,'plan'),z=get(d,'done')
        eq([t.pass,t.i,t.seat,t.chain,z.key,t.arm,t.q,t.parent],
          [pass,i,seat,chain,digest(t),z.row.arm,z.row.q,r.traces[0].hash])
        take('retry',d,z.key,r,z.row)
        if(z.row.y.win)rescued.add(id)
        history.get(id).push(z.row)
        attempts++;chain=digest(z)
      }
      if(!exists(retry,'round-'+pass))break
      const z=get(retry,'round-'+pass)
      eq([z.chain,z.pass,z.tries,z.jobs],[chain,pass,attempts,
        spec.jobs.map(([i,seat])=>({i,seat,history:history.get(tag(i,seat))}))])
      chain=digest(z);rounds++
    }
    jobs.retry={attempts,rounds,gained:rescued.size,active:alive(retry),complete:exists(retry,'summary'),chain}
  }
  const remaining=db.summary.unresolved.filter(([i,s])=>!newWins.has(tag(i,s)))
  const n=db.records.length,solved=n-remaining.length
  eq(solved,db.records.filter(t=>t.solved).length+newWins.size)
  const additionalImprovements=Object.fromEntries([...pareto].map(([k,v])=>[k,strongest(v)]))
  return {source:db.key,split:'search',metric:'frontier-v2',jobs,n,solved,additional:newWins.size,
    wins:Object.fromEntries(newWins),remaining,additionalImprovements}
}
export function status(){
  const {polish,dev,models}=prior(),q=coverage(),d=path('fresh')
  let maps=0,closed=0
  while(exists(d,'map-'+(maps+1)))maps++
  while(exists(d,'closed-'+(closed+1)))closed++
  const fresh={maps,closed,active:alive(d),complete:exists(d,'summary'),
    totals:closed?get(d,'closed-'+closed).totals:null}
  const panel=path('transfer')
  let played=0
  while(exists(join(panel,'map-'+(played+1)),'done'))played++
  const transfer={maps:played,limit:40,active:alive(panel),complete:exists(panel,'summary'),
    stats:exists(panel,'summary')?get(panel,'summary').stats:null}
  return {polish,dev,models:{blocks:models.b,active:models.active},fresh,transfer,jobs:q.jobs,
    coverage:{n:q.n,solved:q.solved,additional:q.additional,remaining:q.remaining,
      frontierGains:Object.keys(q.additionalImprovements).length,
      routes:Object.fromEntries(Object.entries(q.wins).map(([k,v])=>[k,v.map(t=>t.arm)]))}}
}
if(import.meta.main){
  if(process.argv.includes('--snapshot')){
    const data=coverage()
    save(join(home,'corridor-status'),digest(data),data)
    console.log(digest(data))
  }
  console.log(JSON.stringify(status()))
}
