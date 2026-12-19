// Search-only supplement. Each stream starts at its own cut in the pinned
// prospect catalogue. A new source page is stored once across checkpoints.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,readdirSync,unlinkSync,writeFileSync,mkdirSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as prospect,read as before} from './mistvale-evolution-inlet-prospect-index.mjs'
import {root as contact,readIndex,combine} from './mistvale-evolution-inlet-contact-index.mjs'
import {summarize} from './mistvale-evolution-inlet-coverage.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {streams,keys,byStream,current,extract,rootOf,pageOf} from './mistvale-evolution-inlet-archive-source.mjs'

const eq=assert.deepEqual
const source='3103c7cf126a9e2032643a0870ad2ff74ef38398a4e2a233150d3e9d39828aa7'
const ledger='acee9b9fb47799cb6b14734334e4d3467d5d9bee6dbfd976098af57ec1502bba'
const ledgerRoot=join(home,'..','inlet-pivot-ledger',ledger)
const revision=digest(['source','index'].map(name=>readFileSync(
  new URL('./mistvale-evolution-inlet-archive-'+name+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')))
const folder=join(home,'..','inlet-archive')
export const root=join(folder,revision)
const id=t=>t.i+'/'+t.seat
const valid=k=>assert.match(k,/^[a-f0-9]{64}$/)
const pivot=['pivot-forks','pivot-pairs','prospect-replica']
const pivotCounts=t=>[t.forks,t.pairs,t.replica]
const sealed=(d,key)=>{
  valid(key)
  const plan=get(join(d,key),'plan')
  eq([plan.split,digest(plan)],['search',key])
  return plan
}
function origin(){
  const p=sealed(prospect,source),c=sealed(contact,p.parent)
  const coverage=sealed(join(home,'..','inlet-coverage'),c.parent)
  const frontier=join(home,'..','inlet-frontier'),f=sealed(frontier,coverage.parent)
  const maps=get(join(frontier,coverage.parent),'maps'),rows=before(source)
  eq(digest(maps),get(join(frontier,coverage.parent),'summary').maps)
  eq([p.counts,c.counts,coverage.counts],[{'incense-matches':26,'prospect-gap':26,'prospect-cases':6},
    {'uncovered-team':1,'team-flow':72,'contact-series':37,'burst-matches':26},{uncovered:1,margin:216}])
  const starts=byStream(k=>f.counts[k]??c.counts[k]??0)
  eq(Object.values(starts),[48,57,289,56,57,37,0,0,0])
  return {maps,rows,starts}
}

export function merge(base,pages){
  const seats=new Map(base.rows.map(t=>[id(t),t])),maps=new Map(),terrain=new Set(),credits=[],hits=new Map()
  eq(seats.size,base.rows.length)
  function register(t){
    assert.ok(!maps.has(t.i)&&!terrain.has(t.terrain),'Conflicting map id or repeated terrain')
    maps.set(t.i,t)
    terrain.add(t.terrain)
  }
  base.maps.forEach(register)
  for(const page of pages){
    page.maps.forEach(register)
    for(const {i,seat,more,terrain,baseline} of page.changes){
      const key=id({i,seat}),old=seats.get(key)
      eq(maps.get(i)?.terrain,terrain)
      for(const t of more){
        eq([t.stream,t.page,t.y.win],[page.k,pageOf(page.k,page.n),t.y.winner===seat])
        valid(t.link)
        valid(t.y.hash)
      }
      if(baseline)assert.ok(old?.attempts.some(a=>a.label==='base'&&a.hash===baseline.hash&&a.link===baseline.link))
      if(old){
        assert.ok(!['gap','variety','pivot-pairs','prospect-replica'].includes(page.k))
        const previous=new Set(old.attempts.map(t=>digest([t.stream,t.page,t.label,t.link])))
        for(const a of more){
          const tag=digest([a.stream,a.page,a.label,a.link])
          assert.ok(!previous.has(tag),'Overlapping archive cuts')
          previous.add(tag)
        }
        seats.set(key,combine(old,more))
      }else{
        eq(maps.get(i).group,page.k)
        const row=indexSeat(more),first=more.find(t=>t.label==='base').y
        if(pivot.includes(page.k)){
          row.original=first.win
          row.rescued=!first.win&&!!row.frontier.length
          row.improved=first.win&&row.traces.some(y=>improves(first,y))
        }
        seats.set(key,{i,seat,...row})
      }
    }
    for(const c of page.credit){
      const row=seats.get(id(c)),prior=hits.get(c.id)
      if(prior)eq(c.from,prior)
      const initial=row.attempts.find(t=>t.link===c.origin&&t.hash===c.originHash)
      const previous=row.attempts.find(t=>t.link===c.from&&t.hash===c.before.hash)
      assert.ok(initial&&previous&&row.attempts.some(t=>t.link===c.link))
      eq(row.traces.find(t=>t.hash===previous.hash),c.before)
      hits.set(c.id,c.accepted?c.link:c.from)
      credits.push({...c,after:row.attempts.find(t=>t.link===c.link).hash})
    }
  }
  let total=0
  for(const m of maps.values())for(let seat=0;seat<m.players;seat++){
    assert.ok(seats.has(id({i:m.i,seat})))
    total++
  }
  eq(total,seats.size)
  return {records:[...seats.values()],maps:[...maps.values()],credits}
}

// Check an independently sealed prefix without assuming append order across
// streams. A later polish can precede an older tactical attempt on one seat.
export function assertCovered(records,earlier){
  const table=new Map(records.map(r=>[id(r),r]))
  const key=a=>digest([a.stream,a.page,a.label,a.link,a.hash])
  let matched=0
  for(const r of earlier){
    const row=table.get(id(r))
    assert.ok(row,'Missing earlier seat')
    const seen=new Map()
    for(const a of row.attempts){const k=key(a);seen.set(k,(seen.get(k)??0)+1)}
    for(const a of r.attempts){
      const k=key(a)
      assert.ok(seen.get(k)>0,'Unmatched historical attempt')
      seen.set(k,seen.get(k)-1)
      matched++
    }
    for(const y of r.traces)eq(row.traces.find(t=>t.hash===y.hash),y)
  }
  return matched
}
function crosscheck(base,pages,records,cuts){
  const plan=sealed(ledgerRoot,cuts.ledger),summary=get(join(ledgerRoot,cuts.ledger),'summary')
  eq([plan.source,plan.revision],[source,ledger])
  const counts=pivotCounts(plan.counts),parts=[]
  pivot.forEach((k,j)=>{
    const slice=pages.filter(p=>p.k===k&&p.n<=counts[j])
    eq([slice.length,slice.at(-1)?.seal],[counts[j],Object.values(plan.seals)[j]])
    parts.push(...slice)
  })
  const delta=parts.flatMap(p=>p.changes.map(({i,seat,more})=>({i,seat,more})))
  const prior=merge(base,parts).records
  eq([digest(delta),digest(prior),summarize(prior)],[plan.changes,summary.records,summary.stats])
  return {contact:assertCovered(records,readIndex(cuts.contact)),ledger:assertCovered(records,prior)}
}
function references(counts){
  const latest=(d,test)=>{
    const candidates=readdirSync(d).filter(n=>/^checkpoint-.*\.json$/.test(n))
      .map(n=>get(d,n.slice(0,-5))).filter(test)
    return candidates.sort((a,b)=>b.stats.attempts-a.stats.attempts||a.key.localeCompare(b.key))[0].key
  }
  return {contact:latest(contact,t=>streams.every(k=>(t.baseCounts[k]??t.counts[k]??0)<=counts[k])),
    ledger:latest(ledgerRoot,t=>t.source===source&&pivotCounts(t.counts).every((n,j)=>n<=counts[pivot[j]]))}
}

export function collect(cache,counts,mode){
  const base=cache.base??=origin(),pages=[],seals={}
  eq(Object.keys(counts),streams)
  for(const k of streams){
    const d=rootOf(k),first=base.starts[k],end=counts[k]
    const spec=get(d,'plan')
    eq([spec.split,spec.revision],['search',keys[k]])
    const stamp=digest(spec),previous=first?digest(get(d,pageOf(k,first))):stamp
    const state=cache[k]??={stamp,previous,closed:first,seal:previous,index:digest([k,stamp,first,previous]),pages:[]}
    eq([state.stamp,state.previous],[stamp,previous])
    assert.ok(Number.isSafeInteger(end)&&state.closed<=end)
    const out=join(root,'pages',k)
    for(let n=state.closed+1;n<=end;n++){
      const page=mode==='read'?get(out,''+n):extract(k,n,spec,state.seal)
      eq([page.k,page.n,page.chain],[k,n,state.seal])
      if(mode!=='read')save(out,''+n,page,mode==='verify')
      state.pages.push(page)
      state.closed=n
      state.seal=page.seal
      state.index=digest([state.index,digest(page)])
    }
    if(end)eq(digest(get(d,pageOf(k,end))),state.seal)
    seals[k]={stamp,seal:state.seal,index:state.index}
    pages.push(...state.pages)
  }
  return {base,pages,seals}
}
function report(data,pages){
  const stats=summarize(data.records)
  const contributions=byStream(()=>({attempts:0,unique:0,wins:0}))
  const physical=new Set(),traces=new Set()
  let total=0
  for(const r of data.records){
    const wins=new Set(r.traces.filter(t=>t.win).map(t=>t.hash))
    for(const t of r.attempts){
      total+=t.weight
      physical.add(t.link)
      traces.add(r.i+'/'+t.hash)
      const c=contributions[t.stream]
      if(c){c.attempts++;c.unique+=t.weight;c.wins+=t.weight*Number(wins.has(t.hash))}
    }
  }
  eq(total,stats.unique)
  const accepted=data.credits.filter(c=>c.accepted)
  const repeated=Object.values(Object.groupBy(accepted,t=>t.id)).filter(ts=>ts.length>1).length
  return {stats,contributions,links:physical.size,mapTraces:traces.size,
    supplement:{aliases:pages.reduce((a,b)=>a+b.aliases,0),polishTrials:data.credits.length,accepted:accepted.length,repeated}}
}

export function archive({key,mode='build',cache={},counts}={}){
  assert.ok(['build','read','verify'].includes(mode))
  const old=mode==='build'?null:sealed(root,key)
  counts=old?.counts??counts??current()
  const {base,pages,seals}=collect(cache,counts,mode)
  const cuts=old?.cuts??references(counts)
  const plan={revision,source,split:'search',usage:'offline-only',keys,starts:base.starts,counts,cuts,seals}
  const token=digest(plan),dir=join(root,token)
  if(old)eq(token,key)
  const data=merge(base,pages)
  const pending=data.records.filter(t=>!t.frontier.length).map(t=>[t.i,t.seat])
  const covered=crosscheck(base,pages,data.records,cuts)
  const summary={key:token,counts,covered,records:digest(data.records),maps:digest(data.maps),
    credits:digest(data.credits),pending:digest(pending),...report(data,pages)}
  for(const [k,t] of Object.entries({plan,pending,summary}))save(dir,k,t,!!old)
  save(root,'checkpoint-'+token,summary,!!old)
  return {...data,pending,summary}
}
export function read(key){return archive({key,mode:'read'}).records}
export function latest(){
  const summaries=readdirSync(root).filter(t=>/^checkpoint-[0-9a-f]{64}\.json$/.test(t)).map(t=>get(root,t.slice(0,-5)))
  const sum=t=>Object.values(t.counts).reduce((a,b)=>a+b,0)
  const best=summaries.sort((a,b)=>sum(b)-sum(a))[0]
  assert.ok(best&&summaries.every(t=>streams.every(k=>best.counts[k]>=t.counts[k])),'Incomparable snapshots')
  return best.key
}
async function run(follow){
  const lock=join(folder,'archive.pid'),stop=join(folder,'STOP')
  mkdirSync(folder,{recursive:true})
  writeFileSync(lock,String(process.pid),{flag:'wx'})
  try{
    const cache={}
    let last=''
    for(;;){
      if(existsSync(stop))return
      const counts=current(),done=!streams.some(k=>alive(rootOf(k)))
      const mark=digest(counts)
      if(last!==mark){
        const {summary}=archive({counts,cache})
        console.log(JSON.stringify(summary))
        last=mark
      }
      if(!follow||done)return
      await wait(180000)
    }
  }finally{
    if(readFileSync(lock,'utf8')===String(process.pid))unlinkSync(lock)
  }
}
if(import.meta.main){
  const [mode,key,...args]=process.argv.slice(2)
  assert.equal(args.length,0)
  if(mode==='--verify'||mode==='--read')console.log(JSON.stringify(archive({key:key??latest(),mode:mode.slice(2)}).summary))
  else{
    assert.ok((!mode||mode==='--follow')&&!key)
    await run(!!mode)
  }
}
