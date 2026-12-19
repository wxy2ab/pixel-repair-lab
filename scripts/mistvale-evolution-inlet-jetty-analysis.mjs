// Read-only SEARCH diagnostics. Only a completed 3x3 seat is admissible.
// The six short seats are an explicit diagnostic group, never a pooled test.
// All other reports require every seat in the corresponding map or page.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {actions,investments,maneuvers} from './mistvale-evolution-inlet-jetty-actors.mjs'

const revision='bca5780d5f849ad4f9e9cc570b47446162320f18ac1583e43f88d121d5d25243'
const expected='e9a8b977b1b3152e07fc457861cf90dde8a08db9320fdfc482c10aab278de449'
export const root=join(home,'jetty-series',revision)
const eq=assert.deepEqual
const id=r=>r.i+'/'+r.seat
const count=(xs,f)=>xs.reduce((s,t)=>s+Number(f(t)),0)
const unique=xs=>new Set(xs).size
const name=(i,m)=>i==='base'?m:m==='base'?i:i+'-'+m
const split=(xs,key,f)=>Object.fromEntries(Array.from(Map.groupBy(xs,key),([k,v])=>[k,f(v)]))
const win=(r,k)=>r.results[k].win
const won=r=>actions.filter(k=>win(r,k))
const same=(r,k,h)=>r.results[k].hash===r.results[h].hash
const rate=(t,n)=>n?Math.round(t*1e5/n)/1e3:null
const has=(d,k)=>existsSync(join(d,k+'.json'))

// Align by enemy physical seat and round. A branch winning sooner can
// truncate an enemy turn. An equal prefix alone is not a changed order.
export function turns(trace,seat){
  const out=new Map()
  for(const [s,r,a] of trace){
    if(s===seat)continue
    const key=r+'/'+s
    if(!out.has(key))out.set(key,[])
    out.get(key).push(JSON.stringify(a))
  }
  return out
}
export function reply(a,b){
  let common=0,changed=0,partial=0,first=null
  for(const [k,A] of a){
    const B=b.get(k)
    if(!B)continue
    common++
    let j=0
    while(j<A.length&&j<B.length&&A[j]===B[j])j++
    if(j<Math.min(A.length,B.length)){
      changed++
      first??=Number(k.split('/')[0])
    }else if(A.length!==B.length)partial++
  }
  return {common,changed,partial,first,onlyA:a.size-common,onlyB:b.size-common}
}
export function contrast(rows,k,h){
  const gained=count(rows,r=>win(r,k)&&!win(r,h))
  const lost=count(rows,r=>!win(r,k)&&win(r,h))
  return {gained,lost,net:gained-lost,deltaPP:rate(gained-lost,rows.length),
    changed:count(rows,r=>!same(r,k,h)),
    timeoutDelta:count(rows,r=>+r.results[k].timeout-Number(r.results[h].timeout)),
    roundDelta:count(rows,r=>r.results[k].rounds-r.results[h].rounds),
    winnerChanged:count(rows,r=>r.results[k].winner!==r.results[h].winner)}
}
// Within-seat difference of differences. An arm can only have a positive
// interaction when the tactical gain increases under this investment.
export function interaction(rows,i,m){
  const k=name(i,m),effect=r=>+win(r,k)-Number(win(r,i))-Number(win(r,m))+Number(win(r,'base'))
  const diff=count(rows,effect)
  return {deltaPP:rate(diff,rows.length),net:diff,positive:count(rows,r=>effect(r)>0),
    negative:count(rows,r=>effect(r)<0),
    jointOnly:count(rows,r=>win(r,k)&&!win(r,'base')&&!win(r,i)&&!win(r,m)),
    broken:count(rows,r=>!win(r,k)&&win(r,i)&&win(r,m)),
    vsInvestment:contrast(rows,k,i),vsManeuver:contrast(rows,k,m)}
}
export function summarize(rows){
  eq(unique(rows.map(id)),rows.length)
  const cells={},sameManeuver={},interactions={}
  for(const m of maneuvers){
    const staff=name('staff',m),stores=name('stores',m)
    sameManeuver[m]={staffVsBase:contrast(rows,staff,m),storesVsBase:contrast(rows,stores,m),
      staffVsStores:contrast(rows,staff,stores)}
    for(const i of investments){
      const k=name(i,m)
      if(i!=='base'&&m!=='base')interactions[k]=interaction(rows,i,m)
      const replies=rows.map(r=>r.responses[k])
      const orders=rows.map(r=>r.traces[k]?.why??{})
      cells[k]={wins:count(rows,r=>win(r,k)),timeouts:count(rows,r=>r.results[k].timeout),
        rescued:count(rows,r=>r.empty&&win(r,k)),vsBase:contrast(rows,k,'base'),
        sameAsBase:count(rows,r=>same(r,k,'base')),
        triggered:count(orders,t=>Object.keys(t).length>0),
        used:Object.fromEntries(['staff','stores','aim','fire','shield','bait'].map(code=>
          [code,count(orders,t=>!!t[code])])),
        enemyChangedSeats:count(replies,t=>t.changed>0),enemyChangedTurns:count(replies,t=>t.changed),
        enemyCommonTurns:count(replies,t=>t.common),enemyPartialTurns:count(replies,t=>t.partial),
        enemyUnpairedTurns:count(replies,t=>t.onlyA+t.onlyB)}
    }
  }
  const attempts=rows.flatMap(r=>Object.values(r.traces))
  const prior=count(attempts,t=>t.duplicate?.startsWith('prior/')??false)
  const uniqueNew=count(attempts,t=>!t.duplicate)
  const rescued=rows.filter(r=>r.empty&&won(r).length)
  const recovery=rescued.map(r=>({i:r.i,seat:r.seat,arms:won(r),distinct:unique(won(r).map(k=>r.results[k].hash)),
    winningPaths:Array.from(Map.groupBy(won(r),k=>r.results[k].hash),([hash,arms])=>({
      hash,arms,first:r.traces[arms[0]].first,rounds:r.results[arms[0]].rounds,losses:r.results[arms[0]].losses,
      why:Object.fromEntries(arms.map(k=>[k,r.traces[k].why]))
    }))}))
  return {seats:rows.length,maps:unique(rows.map(r=>r.i)),empty:count(rows,r=>r.empty),
    rescued:rescued.length,recovery,wonAny:count(rows,r=>won(r).length>0),
    gainedAny:count(rows,r=>!win(r,'base')&&won(r).length>0),
    attempts:attempts.length,uniqueNew,priorDuplicates:prior,crossDuplicates:attempts.length-prior-uniqueNew,
    distinctWithinGrid:count(rows,r=>unique(actions.map(k=>r.results[k].hash))),
    cells,sameManeuver,interactions}
}

// Checked immutable inputs only. Use the exact original request identity,
// not filenames alone, even when two variants share their entire trace.
function archive(dir,key,r,arm){
  const seat=arm==='base'?null:r.seat
  const path=join(dir,'games',[r.i,seat??'all',arm].join('-')+'.json.gz')
  const {request,receipt,one,link}=JSON.parse(gunzipSync(readFileSync(path)))
  eq([request,link,r.links[arm]],[digest([key,r.i,r.terrain,seat,arm]),digest([request,one,receipt]),link])
  const {trace,result,combat,terrain,repairs,hash}=one.data
  const h=createHash('sha256'),counts=result.commands.map(()=>0)
  for(const a of trace){h.update(JSON.stringify(a)+'\n');counts[a[0]]++}
  eq([combat,terrain,repairs,hash,receipt.hash,receipt.n,receipt.repairs,counts],
     [r.combat,r.terrain,[],h.digest('hex'),hash,trace.length,0,result.commands])
  eq(r.results[arm],{hash,actions:trace.length,win:result.winner===r.seat,winner:result.winner,
    rounds:result.rounds,losses:result.losses[r.seat],timeout:result.reason==='timeout'})
  if(arm!=='base'){
    const why={}
    for(const t of one.orders[r.seat]){
      eq(trace[t.offset],[r.seat,t.round,t.action])
      why[t.why]=(why[t.why]??0)+1
    }
    eq(why,r.traces[arm].why)
  }
  return trace
}
function verifyTraces(r,plan){
  const input=plan.rows.find(t=>id(t)===id(r))
  const dir=join(home,'variety',plan.variety,String(r.i))
  const old=get(dir,'rows')[r.seat]
  eq([digest(old),old.results.base,old.links.base,Object.values(old.results).every(y=>!y.win)],
     [input.original,r.results.base,r.links.base,r.empty])
  const prior=new Map(Object.entries(old.results).map(([k,y])=>[y.hash,'prior/'+k]))
  const base=archive(dir,input.folder,r,'base')
  const original=turns(base,r.seat),responses={base:reply(original,original)}
  for(const arm of actions.slice(1)){
    const trace=archive(root,expected,r,arm),y=r.results[arm]
    eq(r.traces[arm].duplicate,prior.get(y.hash)??null)
    if(!prior.has(y.hash))prior.set(y.hash,arm)
    let j=0
    while(j<trace.length&&j<base.length&&JSON.stringify(trace[j])===JSON.stringify(base[j]))j++
    if(j===trace.length&&j===base.length)eq(r.traces[arm].first,null)
    else{
      eq([base[j][0],trace[j][0]],[r.seat,r.seat])
      eq(r.traces[arm].first,{offset:j,round:base[j][1],from:base[j][2],to:trace[j][2]})
    }
    responses[arm]=reply(original,turns(trace,r.seat))
  }
  return {...r,responses}
}
export function checkSeat(plan,key,j,r,done){
  eq(done,{j,key,hash:digest(r)})
  const task=plan.tasks[j],m=plan.maps.find(v=>v.i===task.i)
  eq([r.j,r.b,r.i,r.seat,r.empty,r.terrain,r.players,r.combat],
    [j,task.b,task.i,task.seat,task.empty,m.terrain,m.players,m.config.seed])
  eq(Object.keys(r.results),actions)
  eq(Object.keys(r.links),actions)
  eq(Object.keys(r.traces),actions.slice(1))
  return r
}
export function groups(plan,rows){
  const byId=new Map(rows.map(r=>[id(r),r]))
  eq(byId.size,rows.length)
  const pilots=plan.pilots.map(([i,s])=>byId.get(i+'/'+s)).filter(Boolean)
  const complete=new Map()
  for(const m of plan.maps){
    const seats=m.seats.map(s=>byId.get(m.i+'/'+s))
    if(seats.every(Boolean))complete.set(m.i,seats)
  }
  const pages=plan.batches.map((ids,b)=>{
    const done=ids.filter(i=>complete.has(i))
    return {b,complete:done.length===ids.length,maps:done,rows:done.flatMap(i=>complete.get(i))}
  })
  return {pilots,pages,complete}
}
export function analyze(pilotOnly=false){
  const plan=get(root,'plan')
  eq([digest(plan),plan.revision,plan.split,plan.actions],[expected,revision,'search',actions])
  eq([plan.maps.length,plan.pilots.length,plan.tasks.length,plan.batches.length],[216,6,648,36])
  // Take a single inventory first. A producer may still finish other seats
  // during verification. A seat without its done marker is never opened.
  const ids=plan.tasks.flatMap((t,j)=>has(root,'done-'+j)?[j]:[])
  const raw=ids.map(j=>checkSeat(plan,expected,j,get(root,'seat-'+j),get(root,'done-'+j)))
  const sealed=ids.length===648&&has(root,'summary')
  if(sealed){
    const s=get(root,'summary')
    eq([s.key,s.rows],[expected,digest(raw)])
  }
  const g=groups(plan,raw),complete=g.pages.filter(t=>t.complete),cache=new Map()
  function read(r){
    if(!cache.has(r.j))cache.set(r.j,verifyTraces(r,plan))
    return cache.get(r.j)
  }
  const pilot=g.pilots.map(read)
  const report={split:'search',key:expected,sealed,done:raw.length,total:648,
    completeMaps:g.complete.size,completePages:complete.map(t=>t.b),
    pilot:{done:pilot.length,total:6,scope:'Six speed-selected seats. Overlaps page 0. No generalization estimate.',
      rows:pilot.map(r=>({i:r.i,seat:r.seat,wins:won(r),distinct:unique(actions.map(k=>r.results[k].hash)),
        enemyChange:actions.filter(k=>r.responses[k].changed>0)})),stats:summarize(pilot)}}
  if(pilotOnly)return report
  const pages=g.pages.filter(t=>t.complete).map(t=>({b:t.b,stats:summarize(t.rows.map(read))}))
  report.pages=pages
  report.partial=g.pages.filter(t=>!t.complete&&t.maps.length).map(t=>({b:t.b,
    completeMaps:t.maps.map(i=>({i,stats:summarize(g.complete.get(i).map(read))}))}))
  const rest=g.pages.filter(t=>t.b>0&&t.complete).flatMap(t=>t.rows.map(read))
  report.nonPilotPages={expected:35,done:pages.filter(t=>t.b>0).length,stats:summarize(rest),
    byPlayers:split(rest,r=>r.players,summarize)}
  // No pooled 216-map statistic until the producer seals all 648 seats.
  if(sealed)report.all=summarize(raw.map(read))
  return report
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2]??'--report'
  assert.ok(['--pilot','--report','--json'].includes(mode))
  const a=analyze(mode==='--pilot')
  if(mode==='--report'){
    const compact=({seats,empty,rescued,attempts,uniqueNew,priorDuplicates,crossDuplicates,cells,interactions,sameManeuver})=>({
      seats,empty,rescued,attempts,uniqueNew,priorDuplicates,crossDuplicates,
      wins:Object.fromEntries(actions.map(k=>[k,cells[k].wins])),
      enemyChangedSeats:Object.fromEntries(actions.map(k=>[k,cells[k].enemyChangedSeats])),
      staffVsStores:Object.fromEntries(maneuvers.map(m=>[m,sameManeuver[m].staffVsStores.net])),
      interactionPP:Object.fromEntries(Object.entries(interactions).map(([k,v])=>[k,v.deltaPP]))})
    a.pilot.stats=compact(a.pilot.stats)
    a.pages=a.pages.map(t=>({b:t.b,stats:compact(t.stats)}))
    a.partial=a.partial.map(p=>({b:p.b,completeMaps:p.completeMaps.map(t=>({i:t.i,stats:compact(t.stats)}))}))
    a.nonPilotPages.stats=compact(a.nonPilotPages.stats)
    delete a.nonPilotPages.byPlayers
    if(a.all)a.all=compact(a.all)
  }
  console.log(JSON.stringify(a))
}
