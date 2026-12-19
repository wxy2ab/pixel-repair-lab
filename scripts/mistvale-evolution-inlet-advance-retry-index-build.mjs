// Read only final, pinned SEARCH snapshots. Reconstruct routing from
// stored public observations, with no simulator or game.act() calls.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {readFileSync} from 'node:fs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {readSnapshot} from './mistvale-evolution-inlet-outlook-index.mjs'
import {root as confirmIndex} from './mistvale-evolution-inlet-outlook-confirm-index.mjs'
import {queue,schedule,root as retry} from './mistvale-evolution-inlet-outlook-retry.mjs'
import {collect,report,root as pilot} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {root,revisions,identity,replay,readIndex} from './mistvale-evolution-inlet-advance-retry-index.mjs'

const eq=assert.deepEqual
const revision=digest(['','-build'].map(k=>readFileSync(new URL('./mistvale-evolution-inlet-advance-retry-index'+k+'.mjs',
  import.meta.url),'utf8').replaceAll('\r\n','\n')))
const sources={
  flow:'2b1a3a031919ba5fee3df548271aed7443ceccaf2e9465a73b16b0b6c28f8fe2',
  confirm:'8b61134b61020f23fabeee927fbf782d5a9358514b54720f0f7b7417eb686bf1',
  retry:'54ca75c715eb5d7e8497673b727ad90b959d20fb291bf4d185cfa9932a0b52d7',
  pilot:'d6bfb6ca6bf76958b0d3bc3a495ac8f53af44fcb48ab403b1e656606a3858a77'
}
const ref=(path,key,actor,arm)=>({dir:relative(home,path).replaceAll('\\','/'),key,actor,arm})
const addr=(i,seat)=>i+'/'+seat
const n=(xs,f)=>xs.filter(f).length
const distinct=xs=>new Set(xs).size
const folder=k=>join(home,k,revisions[k])
function previous(){
  const flow=readSnapshot(sources.flow),end=get(confirmIndex,'summary')
  eq([flow.plan.n,end.split,digest(end),end.pages.length],[6,'search',sources.confirm,6])
  const all=flow.records.slice()
  for(let b=1;b<=6;b++){
    const page=get(confirmIndex,'block-'+b),dir=join(folder('outlook-confirm'),'block-'+b)
    const ticket=get(dir,'plan')
    eq([digest(page),page.b,page.split,page.key],[end.pages[b-1],b,'search',digest(ticket)])
    for(const r of page.records){
      const map=ticket.scheduled.find(m=>m.i===r.i)
      const attempts=r.attempts.map(({actor,arm,...t})=>{
        const path=join(dir,String(r.i),actor===null?'':'seat-'+r.seat)
        return {...t,ref:ref(path,page.key,actor,arm)}
      })
      all.push({...r,map,attempts})
    }
  }
  eq([all.length,distinct(all.map(r=>r.map.terrain)),distinct(all.map(r=>r.map.config.seed))],[192,96,96])
  const lookup=new Map()
  for(const [j,r] of all.entries()){
    const panel=Number(j>=96),stratum=Math.floor(j/2)%48
    eq([r.seat,r.attempts[0].stream],[j%2,'grid'])
    eq(r.map,all[j-j%2].map)
    if(panel)eq({...r.map.config,seed:0},{...all[j-96].map.config,seed:0})
    const rows=r.attempts.map(({hash,weight,...t})=>({...t,y:r.traces.find(y=>y.hash===hash)}))
    const prior=indexSeat(rows)
    for(const k of ['attempts','traces','frontier','original','improved','rescued'])eq(prior[k],r[k])
    lookup.set(addr(r.i,r.seat),{r,panel,stratum,rows,originalCount:rows.length})
  }
  eq(lookup.size,192)
  return {lookup,keys:[flow.plan.chain,end.chain]}
}
function retryPages({lookup,keys},pairs){
  const spec=get(retry,'plan'),end=get(retry,'summary')
  eq([retry,digest(end),spec.split,spec.seals,digest(spec)],[folder('outlook-retry'),sources.retry,'search',keys,
    '80d80609de4c884a3bda238f95f492c145b33ade120b5a97256a91adca89a874'])
  const jobs=queue(),credit={},totals={seats:0,attempts:0,added:0,wins:0,rescued:0,quiet:0,alert:0}
  eq(spec.jobs,jobs.map(({panel,i,seat,prior})=>({panel,i,seat,prior})))
  let chain=digest(spec)
  for(const [j,job] of jobs.entries()){
    const {panel,map,i,seat,trip}=job,dir=join(retry,'seat-'+(j+1)),ticket=get(dir,'plan'),key=digest(ticket)
    const target=lookup.get(addr(i,seat)),{r,rows,stratum}=target
    const base=rows[0],menu=schedule(job,credit)
    eq([r.map,r.frontier,r.trip,target.panel,base.y],[map,[],trip,panel,job.base])
    eq(ticket,{chain,i,seat,origin:base.link,menu,credit:digest(credit)})
    const page=get(dir,'done'),seen=new Set(job.prior),choices=[]
    eq(page.attempts.map(t=>t.arm),menu.map(q=>q.arm))
    for(const [k,{arm,id,point}] of menu.entries()){
      const {link,y,diff,weight}=page.attempts[k]
      eq(weight,Number(!seen.has(y.hash)))
      seen.add(y.hash)
      const {round,offset,x}=point
      eq(job.points.find(t=>t.offset===offset)?.x,x)
      const attempt=rows.length
      rows.push({stream:'retry',ref:ref(dir,key,seat,arm),from:base.link,link,y,diff,round,offset})
      choices.push({arm,attempt,round,offset,x})
      totals.attempts++;totals.added+=weight;totals.wins+=weight*Number(y.win)
      const c=credit[id]??={n:0,wins:0,changed:0}
      c.n++;c.changed+=weight;c.wins+=weight*Number(y.win)
    }
    const rescued=page.attempts.some(t=>t.y.win)
    totals.seats++
    if(rescued){totals.rescued++;totals[trip?'alert':'quiet']++}
    eq(page,{chain,key,i,seat,attempts:page.attempts,rescued,credit,totals})
    chain=digest(page)
    const pair={cohort:'failure-selected',panel,stratum,i,seat,page:j+1,control:0,choices,
      selection:trip?'previous-alert':'previous-quiet',playerEligible:false}
    pairs.push(pair)
    target.retry=pair
  }
  eq(end,{chain,credit,totals})
}
function pilotPages({lookup,keys},pairs){
  const {jobs,plan}=collect(),key=digest(plan),end=get(pilot,'summary'),prior=[]
  eq([pilot,digest(end),key,plan.keys,jobs.length],[folder('advance-pilot'),sources.pilot,
    '145383e86dfe1ae2736095e8350509e57a2cf24bdd73439e28800d656bdb5c6b',keys,91])
  eq(get(pilot,'plan'),plan)
  let chain=key
  for(const [j,job] of jobs.entries()){
    const {panel,m,seat,trigger}=job,{i}=m,{x,round,offset}=trigger
    const dir=join(pilot,'case-'+(j+1)),page=get(dir,'done'),{row}=page
    const target=lookup.get(addr(i,seat)),{rows,stratum}=target,base=rows[0]
    eq([job.base,m,target.panel,row.i,row.seat,row.trigger],[base.y,target.r.map,panel,i,seat,trigger])
    prior.push(row)
    eq(page,{chain,key,j,row,totals:report(prior)})
    chain=digest(page)
    const c=row.control,control=rows.length
    if(job.prior==='base')eq(c,{arm:'base',link:base.link,y:base.y})
    else eq(c.arm,'previous')
    rows.push({...c,stream:'pilot-control',ref:c.arm==='base'?base.ref:ref(dir,key,seat,c.arm),from:base.link})
    const choices=[]
    for(const arm of ['together','sprint']){
      const t=row[arm],attempt=rows.length
      eq(t.arm,arm)
      rows.push({...t,stream:'pilot',ref:ref(dir,key,seat,arm),from:base.link,control:c.link,round,offset})
      choices.push({arm,attempt,round,offset,x})
    }
    const pair={cohort:'matched-wave',panel,stratum,i,seat,page:j+1,control,choices,
      selection:'public-wave',playerEligible:true}
    pairs.push(pair)
    target.pilot=pair
  }
  eq(end,{chain,key,totals:report(prior)})
}

function verifyRecord(record,target){
  const {seat,attempts}=record
  const points=[target.retry,target.pilot].filter(Boolean)
  const frames=new Map(points.flatMap(p=>p.choices.map(q=>[q.attempt,q])))
  const seen=new Map()
  let base
  for(const [j,t] of attempts.entries()){
    const one=replay(record,t),{data,orders,observations}=one
    base??=data
    if(t.from)assert.ok(seen.has(t.from))
    if(t.stream==='revisit'){
      const src=seen.get(t.from),{offset,round}=t.point
      eq(data.trace.slice(0,offset),src.trace.slice(0,offset))
      eq(data.trace[offset],[seat,round,t.action])
      assert.notDeepEqual(data.trace[offset],src.trace[offset])
    }
    if(j>=target.originalCount){
      const diff=difference(data.trace,base.trace)
      eq(diff,t.diff??null)
      if(diff)eq(diff.now[0],seat)
      if(t.orders!==undefined)eq(orders[seat].length,t.orders)
      if(frames.has(j)){
        const {arm,x,offset,round}=frames.get(j),forced=t.stream==='retry'
        eq(t.ref.arm,arm)
        const marks=observations.filter(t=>t.value.stage===(forced?'warning':'advance'))
        eq(marks.map(t=>[t.offset,t.value.round,t.value.x]),[[offset,round,x]])
        eq(forced?marks[0].value.tactic:marks[0].value.arm,arm)
        eq(base.trace[offset].slice(0,2),[seat,round])
        if(diff)assert.ok(diff.offset>=offset)
        if(forced&&diff)eq(diff.now[1],round)
        if(!forced){
          const control=seen.get(t.control)
          eq(control.trace.slice(0,offset),data.trace.slice(0,offset))
          eq(control.trace[offset].slice(0,2),[seat,round])
        }
      }
    }
    seen.set(t.link,data)
  }
}

export function materialize(targets){
  const records=[],samples=[]
  for(const target of targets){
    const {r,rows,originalCount,panel,stratum}=target,{map,i,seat}=r
    const result=indexSeat(rows)
    eq(result.attempts.slice(0,originalCount),r.attempts)
    const record={i,map,seat,panel,stratum,originalCount,previousFrontier:r.frontier,
      retry:target.retry?.page??null,pilot:target.pilot?.page??null,...result}
    verifyRecord(record,target)
    records.push(record)
    for(const label of result.traces){
      const {hash}=label,sources=rows.flatMap((a,j)=>a.y.hash===hash?[j]:[])
      const first=rows[sources[0]]
      samples.push({id:identity(i,seat,hash),i,seat,panel,stratum,ref:first.ref,link:first.link,label,sources,
        frontier:result.frontier.includes(hash),added:sources[0]>=originalCount})
    }
  }
  eq(distinct(samples.map(s=>s.id)),samples.length)
  return {records,samples}
}
function count(rs){
  return {seats:rs.length,attempts:rs.reduce((a,r)=>a+r.attempts.length,0),
    unique:rs.reduce((a,r)=>a+r.traces.length,0),wins:rs.reduce((a,r)=>a+n(r.traces,t=>t.win),0),
    original:n(rs,t=>t.original),solved:n(rs,t=>t.frontier.length>0),
    rescued:n(rs,t=>t.rescued),improved:n(rs,t=>t.improved)}
}
const slot=r=>[r.i,r.seat]
export function statistics(records,samples,prior){
  const old=count(prior),total=count(records),newSamples=samples.filter(t=>t.added)
  const rescued=[],improved=[],betterFrontier=[],onlyRetry=[],onlyPilot=[],both=[],unresolved=[]
  let overlap=0,repeatedAcross=0,baseImproved=0,controlImproved=0
  for(const [j,r] of records.entries()){
    const a=prior[j],ts=r.attempts.slice(r.originalCount)
    const label=t=>r.traces.find(y=>y.hash===t.hash)
    const original=label(r.attempts[0]),control=ts.find(t=>t.stream==='pilot-control')
    const retry=ts.filter(t=>t.stream==='retry').map(label),wave=ts.filter(t=>t.stream==='pilot').map(label)
    const fromRetry=retry.some(y=>y.win),fromPilot=wave.some(y=>y.win)
    if(r.retry&&r.pilot)overlap++
    repeatedAcross+=distinct(wave.filter(y=>retry.some(t=>t.hash===y.hash)).map(t=>t.hash))
    if(!a.frontier.length&&r.frontier.length){
      rescued.push(slot(r))
      if(fromRetry&&fromPilot)both.push(slot(r))
      else if(fromRetry)onlyRetry.push(slot(r))
      else if(fromPilot)onlyPilot.push(slot(r))
    }
    if(!a.improved&&r.improved)improved.push(slot(r))
    if(original.win&&wave.some(y=>improves(original,y)))baseImproved++
    if(control&&label(control).win&&wave.some(y=>improves(label(control),y)))controlImproved++
    if(ts.some(t=>t.weight&&a.frontier.some(h=>improves(a.traces.find(y=>y.hash===h),label(t)))))
      betterFrontier.push(slot(r))
    if(!r.frontier.length)unresolved.push(slot(r))
  }
  eq([old.unique+newSamples.length,old.solved+rescued.length,old.improved+improved.length],
    [total.unique,total.solved,total.improved])
  const streams={}
  for(const k of ['retry','pilot-control','pilot']){
    const rows=records.flatMap(r=>r.attempts.filter(t=>t.stream===k))
    streams[k]={references:rows.length,unique:n(rows,t=>t.weight),addedWins:n(newSamples,t=>t.label.win&&
      records.find(r=>r.i===t.i&&r.seat===t.seat).attempts[t.sources[0]].stream===k)}
  }
  return {maps:distinct(records.map(r=>r.i)),old,total,streams,
    coverage:{retry:n(records,r=>r.retry),matched:n(records,r=>r.pilot),overlap,
      union:n(records,r=>r.retry||r.pilot),repeatedAcross},
    added:{unique:newSamples.length,wins:n(newSamples,t=>t.label.win),rescued:rescued.length,
      improved:improved.length,betterFrontier:betterFrontier.length,baseImproved,controlImproved},
    rescued,onlyRetry,onlyPilot,both,improved,betterFrontier,unresolved}
}
export function build(verify){
  const data=previous(),pairs=[]
  retryPages(data,pairs)
  pilotPages(data,pairs)
  const targets=[...data.lookup.values()],{records,samples}=materialize(targets)
  const stats=statistics(records,samples,targets.map(t=>t.r))
  const plan={revision,split:'search',usage:'offline-only',sources,revisions,chains:data.keys,
    records:digest(records),samples:digest(samples),pairs:digest(pairs),stats:digest(stats)}
  const key=digest(plan),summary={key,...stats}
  for(const [k,t] of Object.entries({plan,records,samples,pairs,summary}))save(root,k,t,verify)
  return readIndex(key).summary
}
if(import.meta.main){
  assert.ok(process.argv.length===3&&['--build','--verify'].includes(process.argv[2]))
  console.log(JSON.stringify(build(process.argv[2]==='--verify')))
}
