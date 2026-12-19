// A read-only, content-addressed projection of committed SEARCH receipts.
// No trainer, controller, worker or match is started here.
import assert from 'node:assert/strict'
import {join,relative,dirname} from 'node:path'
import {readFileSync,existsSync,readdirSync} from 'node:fs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {signals} from './mistvale-evolution-inlet-ground-index-view.mjs'

const eq=assert.deepEqual
const origin=join(home,'..')
export const root=join(origin,'inlet-ground-ledger')
export const parent='384b81c5d4aa11e2df78b530fbe970c52fef4a18413336730c88ea16891149c1'
const base=join(origin,'inlet-ground-recheck/index',parent)
const quartet='cfeafd41bc4d7900e2a0f2dec7212cd0db7e9609d9b778df72a121a7d941a0cb'
const revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
const hash=/^[a-f0-9]{64}$/
const families=['quartet','trio','patience']
function folder(name,id=''){
  assert.ok(families.includes(name)&&(!id||hash.test(id)))
  return join(origin,'inlet-ground-'+name,id)
}
function foundation(){
  const plan=get(base,'plan'),{key,solved,unresolved,totals}=get(base,'summary')
  const records=get(base,'records'),frames=get(base,'signals')
  eq([digest(plan),key,plan.split,plan.scope,plan.cut.playFinal,plan.cut.rescueFinal,records.length],
    [parent,parent,'search','designated-seat-only',true,true,24])
  eq([digest(records),digest(frames),digest({solved,unresolved,totals})],[plan.records,plan.signals,plan.report])
  eq([new Set(records.map(r=>r.i)).size,new Set(records.map(r=>r.map.terrain)).size],[24,24])
  const prior=get(join(origin,'inlet-ground-index',plan.base),'plan')
  eq([digest(prior),prior.split],[plan.base,'search'])
  const ref=get(join(home,'ground-play',prior.proof.revisions.play),'plan')
  eq([digest(ref),ref.split],[prior.proof.plans.play,'search'])
  return {records,frames,plan,ref,totals}
}
export function capture(){
  const cut=[]
  for(const name of families){
    const location=folder(name)
    if(!existsSync(location))continue
    const ids=name==='quartet'?[quartet]:readdirSync(location).filter(id=>hash.test(id)).sort()
    for(const id of ids){
      const dir=folder(name,id),list=readdirSync(dir)
      if(!list.includes('plan.json'))continue
      // Trio page-N is itself a committed row. A failed subsequent game
      // creates neither a page nor a receipt and is deliberately omitted.
      const prefix=name==='trio'?'page-':'sealed-'
      let n=0
      while(list.includes(prefix+(n+1)+'.json'))n++
      if(!n)continue
      const seals=name==='trio'?list.filter(k=>/^sealed-[1-9]\d*\.json$/.test(k))
        .map(k=>+k.slice(7,-5)).filter(k=>k<=n).sort((a,b)=>a-b):[]
      cut.push({name,id,n,seals})
    }
  }
  return cut
}
const fileOf=(dir,map,actor,arm)=>relative(home,path(dir,map,actor,arm)).replaceAll('\\','/')
function check(r,dir,key,actor,arm,link,y){
  assert.match(arm,/^[a-z0-9-]+$/i)
  assert.ok(actor===null||actor===r.seat)
  const file=fileOf(dir,r.map,actor,arm)
  assert.ok(!relative(origin,dir).startsWith('..')&&!file.includes(':'))
  const {one,link:actual,receipt}=verified(dir,key,r.map,actor,arm)
  verifyTrace(one.data)
  eq([actual,receipt.repairs,receipt.n,receipt.hash,terminal(one.data,r.seat),y.win],
    [link,0,one.data.trace.length,y.hash,y,y.winner===r.seat])
  for(const t of one.orders[r.seat])eq(one.data.trace[t.offset],[r.seat,t.round,t.action])
  return {one,replay:{file,key,actor}}
}
export function replay(record,link){
  const t=record.attempts.find(t=>t.link===link)
  assert.ok(t,'Missing physical-seat attempt')
  const {file,key,actor}=t.replay,dir=dirname(dirname(join(home,file)))
  eq(fileOf(dir,record.map,actor,t.arm),file)
  return check(record,dir,key,actor,t.arm,t.link,record.traces.find(y=>y.hash===t.hash)).one
}
function session(r){
  const {map,seat,i}=r
  eq([map.i,map.seat,r.attempts[0].arm],[i,seat,'base'])
  const first=r.attempts[0],one=replay(r,first.link)
  return {r,map,first:one,trials:[{one,start:1,link:first.link}],seen:new Set(r.traces.map(y=>y.hash))}
}
function append(s,source,t,q,page,arm,local){
  const {r,first,seen}=s,{seat,map}=r,{dir,key,name,id}=source
  const {link,y}=t
  eq([t.arm,t.q,t.recomputed,t.novel],[arm,q,y.win,!local.has(y.hash)])
  const {one,replay}=check(r,dir,key,seat,arm,link,y)
  const {data,orders,observations}=one
  const before=first.data.trace,diff=difference(data.trace,before)
  eq([data.combat,diff,orders[seat].length],[first.data.combat,t.diff,t.orders])
  const start=q.start??1
  let proof=null
  if(diff){
    const k=diff.offset,prefix=digest(before.slice(0,k))
    eq([diff.now[0],diff.was[0],diff.now[1],digest(data.trace.slice(0,k))],[seat,seat,diff.was[1],prefix])
    assert.ok(diff.now[1]>=start)
    proof={prefix,was:digest(before.slice(k)),now:digest(data.trace.slice(k))}
  }
  const decisions=observations.filter(e=>e.value.stage==='decision')
  const switched=decisions.find(e=>e.value.decision!=='gather')??null
  const reservations=observations.filter(e=>e.value.stage==='reservation')
  const notified=orders[seat].map(e=>[e.offset,e.stage])
  const intercept=orders[seat].find(e=>e.stage==='command/intercept')??null
  if(name==='trio'){
    eq([t.i,t.seat,t.out,t.remnant,t.decisions,t.switched],
      [r.i,seat,data.result.outAt,data.result.remnantTurns[seat],decisions,switched])
  }else{
    eq([t.outAt,t.winner],[data.result.outAt,data.result.winner])
    if(name==='quartet')eq(t.intercept,intercept?.round??null)
    else eq([t.switchAt,t.reservations],[switched?.value??null,reservations.length])
  }
  // Distinguish a policy transition from an actual notified command.
  // A mask, reservation or decision observation cannot count as one.
  const trigger=intercept??(switched?orders[seat].find(e=>e.offset>=switched.offset&&
    e.round===switched.value.x.round&&e.decision===switched.value.decision):null)??null
  const strategy='ground-'+name
  s.trials.push({one,stream:strategy,strategy,page,label:arm,arm,variant:arm,link,y,replay,
    control:r.attempts[0].link,diff,proof,q,start,revision:id,recomputed:t.recomputed,
    novel:!seen.has(y.hash),sourceNovel:t.novel,notified,trigger,switched,
    reservations:reservations.length,observationDigest:digest(observations)})
  local.add(y.hash)
  seen.add(y.hash)
}
function source(cut,x,sessions){
  const {name,id,n,seals}=cut,dir=folder(name,id),plan=get(dir,'plan'),key=digest(plan)
  assert.ok(Number.isSafeInteger(n)&&n>0)
  eq([plan.split,plan.opponent,plan.engine],['search',x.ref.opponent,x.ref.engine])
  const job=t=>{
    const s=sessions.get(t.map.i)
    const previous=s.r.traces.map(y=>y.hash)
    if(plan.source){
      const siblings=s.trials.filter(a=>a.revision===plan.source)
      assert.ok(siblings.some(a=>a.link===plan.reference))
      previous.push(...siblings.map(t=>t.y.hash))
    }
    eq([t.map,t.seat,t.combat,t.hashes],[s.map,s.r.seat,s.first.data.combat,previous])
    return {s,local:new Set(t.hashes)}
  }
  if(name!=='trio'){
    eq([id,plan.prior],[key,x.plan.base])
    if(name==='quartet')eq(id,quartet)
    const {s,local}=job(plan)
    assert.ok(n<=plan.arms.length)
    const rows=[]
    for(let j=0;j<n;j++){
      const arm=name+'-'+j,page='sealed-'+(j+1),row=get(dir,arm)
      rows.push(row)
      eq(get(dir,page),{key,rows})
      append(s,{dir,key,name,id},row,plan.arms[j],page,arm,local)
    }
    return {key,n,seal:digest({key,rows})}
  }
  eq([plan.revision,plan.parent],[id,parent])
  const jobs=plan.jobs.map(t=>{
    const info=job(t)
    eq(t.base,info.s.r.attempts[0].link)
    return info
  })
  let chain=key
  for(let j=0;j<n;j++){
    const page='page-'+(j+1),row=get(dir,page),k=j%jobs.length,slot=Math.floor(j/jobs.length)
    const {s,local}=jobs[k]
    eq([row.chain,row.n],[chain,j+1])
    append(s,{dir:join(dir,String(s.r.i)),name,key,id},row,plan.jobs[k].menu[slot],page,plan.title+'-'+slot,local)
    if(plan.source){
      const trial=s.trials.at(-1),ref=s.trials.find(t=>t.link===plan.reference)
      const finish=trial.one.observations.find(t=>t.value.stage==='pursue')??null
      const branch=difference(trial.one.data.trace,ref.one.data.trace)
      eq(row.continuation,{finish,branch})
      let fork=null
      if(branch){
        assert.ok(finish&&branch.offset>=finish.offset&&branch.now[0]===s.r.seat)
        const prefix=digest(trial.one.data.trace.slice(0,branch.offset))
        eq(prefix,digest(ref.one.data.trace.slice(0,branch.offset)))
        fork=digest([s.map.terrain,s.r.seat,branch.offset,prefix])
      }
      trial.continuation={control:ref.link,finish,branch,fork}
      s.comparisons??=[]
      s.comparisons.push({one:trial.one,control:ref.link,link:'chase-'+trial.link,diff:branch,start:1})
    }
    chain=digest(row)
    if(seals.includes(j+1))eq(get(dir,'sealed-'+(j+1)),{key,limit:j+1,chain,unique:jobs.map(t=>t.local.size)})
  }
  return {key,n,chain}
}
export function examples(record){
  const seen=new Set(),out=[],labels=new Map(record.traces.map(y=>[y.hash,y]))
  for(const a of record.attempts){
    eq(a.weight,+!seen.has(a.hash))
    assert.ok(labels.has(a.hash))
    if(a.weight)out.push({...a,y:labels.get(a.hash)})
    seen.add(a.hash)
  }
  eq(seen.size,record.traces.length)
  return out
}
function pack({r,trials}){
  if(trials.length===1)return r
  const old=r.attempts.map(a=>({...a,y:r.traces.find(t=>t.hash===a.hash)}))
  const added=trials.slice(1).map(({one,...a})=>a)
  for(const t of added){
    if(t.diff)eq(t.frames.fork,digest([r.map.terrain,r.seat,t.diff.offset,t.proof.prefix]))
    else eq(t.frames.fork,null)
  }
  const {attempts,traces,frontier}=indexSeat([...old,...added])
  eq(attempts.slice(0,old.length),r.attempts)
  for(const t of attempts.slice(old.length))eq(t.weight,+t.novel)
  const coverage={...r.coverage}
  for(const [strategy,group] of Map.groupBy(added,t=>t.strategy))coverage[strategy]={
    attempts:group.length,variants:new Set(group.map(t=>t.variant)).size,
    trajectories:new Set(group.map(t=>t.hash)).size,changed:new Set(group.filter(t=>t.diff).map(t=>t.hash)).size,
    reached:group.filter(t=>t.frames.entry).length,notified:group.filter(t=>t.notified.length).length,
    triggered:group.filter(t=>t.trigger).length}
  return {...r,attempts,traces,frontier,coverage,rescued:!r.original&&!!frontier.length}
}
export function project(cut=capture()){
  const x=foundation(),sessions=new Map(x.records.map(r=>[r.i,session(r)]))
  eq(new Set(cut.map(t=>t.name+'/'+t.id)).size,cut.length)
  const proofs=cut.map(t=>source(t,x,sessions))
  const batch=[...sessions.values()]
  const frames=new Map(x.frames.map(t=>[t.id,t]))
  const replayJobs=batch.filter(s=>s.trials.length>1).map(s=>({map:s.map,trials:[...s.trials,...(s.comparisons??[])]}))
  for(const t of signals(replayJobs,t=>t)){
    if(frames.has(t.id))eq(frames.get(t.id),t)
    frames.set(t.id,t)
  }
  const records=batch.map(pack),samples=[],unresolved=[],streams={},seats=[],wins=[]
  for(const [j,r] of records.entries()){
    const {i,seat,map,attempts,traces,frontier}=r,prior=x.records[j]
    const unique=examples(r)
    for(const t of unique){
      const id=digest([map.terrain,seat,t.hash])
      samples.push({id,i,seat,hash:t.hash,link:t.link,label:t.y,frames:t.frames,frontier:frontier.includes(t.hash)})
    }
    for(const t of attempts){
      for(const id of Object.values(t.frames))if(id)assert.ok(frames.has(id))
      if(t.continuation?.fork)assert.ok(frames.has(t.continuation.fork))
    }
    for(const t of attempts.slice(prior.attempts.length)){
      const s=streams[t.stream]??={attempts:0,added:0,wins:0,switched:0,triggered:0}
      s.attempts++;s.added+=t.weight;s.switched+=+!!t.switched;s.triggered+=+!!t.trigger
      if(t.weight&&t.recomputed){
        s.wins++
        wins.push({i,seat,arm:t.arm,link:t.link,control:t.control,hash:t.hash,fork:t.frames.fork,best:frontier.includes(t.hash)})
      }
    }
    if(!frontier.length)unresolved.push([i,seat])
    seats.push({i,seat,prior:prior.attempts.length,priorUnique:prior.traces.length,attempts:attempts.length,
      unique:unique.length,wins:traces.filter(t=>t.win).length,frontier:frontier.length})
  }
  eq(new Set(samples.map(t=>t.id)).size,samples.length)
  const totals={designated:records.length,attempts:seats.reduce((n,s)=>n+s.attempts,0),unique:samples.length,
    wins:samples.filter(t=>t.label.win).length,timeouts:samples.filter(t=>t.label.timeout).length,
    frontier:samples.filter(t=>t.frontier).length}
  for(const name of ['original','rescued','improved'])totals[name]=records.filter(t=>t[name]).length
  eq(totals.original+totals.rescued+unresolved.length,records.length)
  const body={records,signals:[...frames.values()],samples}
  const report={seats,prior:x.totals,totals,streams,unresolved,wins,frames:frames.size}
  const plan={revision,split:'search',usage:'offline-only',scope:'designated-seat-only',parent,cut,proofs,
    records:digest(records),signals:digest(body.signals),samples:digest(samples),report:digest(report)}
  return {plan,...body,summary:{key:digest(plan),...report}}
}
export function readSnapshot(key){
  assert.match(key,hash)
  const dir=join(root,key),plan=get(dir,'plan'),summary=get(dir,'summary')
  const {key:stamp,...report}=summary
  eq([digest(plan),stamp,plan.parent,plan.split,plan.report],[key,key,parent,'search',digest(report)])
  const out={plan,summary}
  for(const name of ['records','signals','samples']){
    out[name]=get(dir,name)
    eq(digest(out[name]),plan[name])
  }
  return out
}
export function build(verifyKey){
  const fixed=verifyKey===undefined?null:readSnapshot(verifyKey)
  const out=project(fixed?.plan.cut),{key}=out.summary
  if(fixed)eq(key,verifyKey)
  for(const [name,body] of Object.entries(out))save(join(root,key),name,body,!!fixed)
  return readSnapshot(key).summary
}
if(import.meta.main){
  const [mode,key]=process.argv.slice(2)
  if(!((mode==='--snapshot'&&!key)||(mode==='--verify'&&key)))throw Error('Use --snapshot or --verify <key>')
  const {key:stamp,totals,streams,unresolved,frames}=build(key)
  console.log(JSON.stringify({key:stamp,totals,streams,unresolved,frames}))
}
