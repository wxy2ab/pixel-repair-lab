// Immutable SEARCH-only extension of the independent four-seat catalogue.
// Replays archived instructions to observe a prefix, never calls a player.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join,dirname,relative} from 'node:path'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {root as original,project as previous} from './mistvale-evolution-inlet-ground-relay-index.mjs'
import {signals} from './mistvale-evolution-inlet-ground-index-view.mjs'

const eq=assert.deepEqual
const origin=join(home,'..'),revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
export const root=join(origin,'inlet-keepguard-index')
export const parent='97c8eacc07c0d8f4a03dbecea8e47a50c018a9ffc40f26253c8b6a4f83cb7964'
const keep=join(origin,'inlet-keepguard','8b7242253357dd830e6f7f8c7ae017c28677053a8498127cd9a202194815e0c8')
const bridge=join(keep,'bridge-efba564c043eb753fb41646f1a49dcdc20634e4daf88455ef2d2b304806056ff')
const stock=join(bridge,'stock-559abd462048')
const seals={
  keepguard:['5be26c2726a331d8c60eb678f2c2459872a072a11639d0fc15113eb1de3847eb','31d1d0f361ff46b6f9519931372fd02a7290af85bdcd2857ba0e481571711b59'],
  bridge:['e6172479fd104e26eab860799abc7b5749a963e8773f5f95f740b48e6b20ccb8','161442395978009e7f4bcebb9a44ef4bb61b707520d22373602a20904a84ba4f'],
  stock:['23779cc2862058dd6e145104930e07d3533bb8553360caf359d14fdd7567272f','bcfbc3822a1107289bb6f81031bc4f7b64b54b9da82d2a74335cd2a647532606']
}
function inputs(){
  const old=previous()
  eq([digest(old.plan),old.summary.key,old.plan.split],[parent,parent,'search'])
  for(const [name,value] of Object.entries(old))eq(digest(get(join(original,parent),name)),digest(value))
  function batch(dir,name,count){
    const plan=get(dir,'plan'),summary=get(dir,'summary')
    eq([digest(plan),digest(summary)],seals[name])
    eq([plan.split,summary.key,summary.results.length],['search',digest(plan),count])
    return {dir,name,plan,...summary}
  }
  const a=batch(keep,'keepguard',18),b=batch(bridge,'bridge',8),c=batch(stock,'stock',9)
  eq([a.plan.key,a.plan.relay,b.plan.parent,c.plan.parent],
    [old.plan.keys.transfer,old.plan.keys.relay,a.key,b.key])
  eq([b.plan.map,b.plan.seat,b.plan.q],[c.plan.map,c.plan.seat,c.plan.q])
  eq(a.plan.jobs.map(j=>j.i),[7875,432006,7599])
  return {old,a,b,c}
}
const location=(dir,map,seat,arm)=>relative(origin,path(dir,map,seat,arm)).replaceAll('\\','/')
function checked(dir,key,map,actor,seat,arm,link,y){
  assert.match(arm,/^[a-z0-9-]+$/)
  const file=location(dir,map,actor,arm)
  assert.ok(!file.startsWith('..')&&!file.includes(':'))
  const {one,link:actual,receipt}=verified(dir,key,map,actor,arm)
  const {data}=one
  verifyTrace(data)
  eq([actual,receipt.n,receipt.hash,receipt.repairs,terminal(data,seat),y.win],
    [link,data.trace.length,y.hash,0,y,y.winner===seat])
  for(const t of one.orders[seat])eq(data.trace[t.offset],[seat,t.round,t.action])
  return {one,replay:{file,key,actor,arm}}
}
// Return verified compressed replay content for a stored attempt, including
// zero-weight aliases. The directory must be canonical for this seat/arm.
export function replay(record,link){
  const row=record.attempts.find(t=>t.link===link)
  assert.ok(row,'Unknown attempt link')
  const {file,key,actor,arm}=row.replay
  const dir=dirname(dirname(join(origin,file)))
  eq(location(dir,record.map,actor,arm),file)
  assert.ok(actor===null||actor===record.seat)
  const y=record.traces.find(t=>t.hash===row.hash)
  return checked(dir,key,record.map,actor,record.seat,arm,link,y).one
}
// Both suffixes include the first different instruction. The shared prefix
// ends before that instruction and therefore contains no outcome or choice.
export function branch(seat,before,after){
  const diff=difference(after,before)
  if(!diff)return {diff:null,proof:null}
  const k=diff.offset
  eq([diff.was?.[0],diff.now?.[0],diff.now?.[1]],[seat,seat,diff.was[1]])
  const prefix=digest(before.slice(0,k))
  eq(prefix,digest(after.slice(0,k)))
  return {diff,proof:{prefix,was:digest(before.slice(k)),now:digest(after.slice(k))}}
}
function append(r,{a,b,c}){
  const {i,seat,map}=r,job=a.plan.jobs.find(t=>t.i===i)
  if(!job)return {r,items:[],trials:[]}
  eq([job.map,job.seat],[map,seat])
  const seen=new Set(r.traces.map(t=>t.hash))
  eq(seen,new Set(job.known))
  const trials=[],items=[]
  const refs=job.refs.map(({arm,y,q,link},k)=>{
    const prior=r.attempts.find(t=>t.stream==='transfer'&&t.arm===arm)
    eq([prior.link,prior.hash,prior.q,y.win],[link,y.hash,q,false])
    const t=a.sources.find(t=>t.i===i&&t.k===k)
    eq([t,t.i,t.seat,t.link,t.arm,t.y],[get(join(keep,String(i)),arm),i,seat,link,arm,y])
    const one=replay(r,link)
    eq(one.data.combat,job.combat)
    const ref={arm,link,one,q,start:1,y}
    trials.push(ref)
    return ref
  })
  function add(batch,t,ref,matched){
    const {arm,link,y}=t,stream=batch.name
    const dir=batch===a?join(batch.dir,String(i)):batch.dir
    eq([t.i,t.seat,get(dir,arm),t.recomputed,t.novel],[i,seat,t,y.win,!seen.has(y.hash)])
    const {one,replay}=checked(dir,batch.key,map,seat,seat,arm,link,y)
    eq(one.data.combat,job.combat)
    const {diff,proof}=branch(seat,ref.one.data.trace,one.data.trace)
    if(batch!==c)eq(t.diff,diff)
    if(batch===a)eq(t.decisions,one.orders[seat].filter(e=>e.stage==='command/keepguard'))
    else eq(t.launch,one.observations.find(e=>e.value.stage==='launch')??null)
    const trial={stream,page:'summary',label:arm,arm,link,y,replay,one,novel:t.novel,
      control:ref.link,diff,proof,start:batch===a?6:5,q:ref.q,variant:t.p??t.mode,
      recomputed:t.recomputed,observations:one.observations.map(e=>[e.offset,e.value.stage??null]),
      commands:one.orders[seat].map(e=>[e.offset,e.stage,e.step??null])}
    seen.add(y.hash)
    items.push(trial)
    trials.push(trial)
    if(matched){
      // Keep the direct transfer comparison above. This second reference
      // isolates reserve production at the same depth and routing mode.
      const other=branch(seat,matched.one.data.trace,one.data.trace)
      trial.matched={control:matched.link,...other}
      trials.push({link:'compare-'+link,one,control:matched.link,diff:other.diff,start:5,owner:trial})
    }
  }
  const guard=a.results.filter(t=>t.i===i)
  eq(guard.map(t=>[t.k,t.mode]),refs.flatMap((_,k)=>a.plan.modes.map(m=>[k,m])))
  for(const t of guard){
    eq(t.q,refs[t.k].q)
    add(a,t,refs[t.k])
  }
  if(i===b.plan.map.i){
    eq([map,seat,refs[1].q,seen],[b.plan.map,b.plan.seat,b.plan.q,new Set(b.plan.known)])
    for(const batch of [b,c]){
      eq(batch.results.map(t=>t.p),batch.plan.menu)
      for(const t of batch.results){
        const matched=batch===c&&items.find(z=>z.stream==='bridge'&&!z.variant.freeze&&
          z.variant.lead===t.p.lead&&z.variant.depth===t.p.depth)
        add(batch,t,refs[1],matched)
      }
    }
  }
  return {r,items,trials}
}
function pack({r,items,trials}){
  for(const t of trials){
    eq(t.frames.opening,r.opening)
    if(t.diff)eq(t.frames.fork,digest([r.map.terrain,r.seat,t.diff.offset,
      (t.owner?t.owner.matched:t).proof.prefix]))
    else eq(t.frames.fork,null)
    if(t.owner)t.owner.matched.fork=t.frames.fork
  }
  const prior=new Map(r.traces.map(t=>[t.hash,t]))
  const before=r.attempts.map(t=>({...t,y:prior.get(t.hash)}))
  const joined=indexSeat([...before,...items.map(({one,...t})=>t)])
  eq(joined.attempts.slice(0,before.length),r.attempts)
  for(const item of joined.attempts.slice(before.length))eq(item.weight,Number(item.novel))
  return {...r,...joined}
}
export function project(){
  const x=inputs(),{old}=x
  const sessions=old.records.map(r=>append(r,x))
  const extra=signals(sessions.filter(t=>t.trials.length).map(({r,trials})=>({map:{...r.map,seat:r.seat},trials})),t=>t)
  const frames=new Map(old.signals.map(t=>[t.id,t]))
  for(const frame of extra){
    if(frames.has(frame.id))eq(frame,frames.get(frame.id))
    frames.set(frame.id,frame)
  }
  const records=sessions.map(pack),samples=[],rescues=[],seats=[],streams={}
  for(const [j,r] of records.entries()){
    const {i,seat,map,traces,attempts,frontier}=r,oldSeat=old.records[j]
    const labels=new Map(traces.map(y=>[y.hash,y]))
    const ids=new Set()
    for(const [k,t] of attempts.entries()){
      const label=labels.get(t.hash),id=digest([map.terrain,seat,t.hash])
      eq(t.weight,Number(!ids.has(id)))
      ids.add(id)
      const stream=k<oldSeat.attempts.length?'prior':t.stream
      const count=streams[stream]??={attempts:0,added:0,wins:0}
      count.attempts++;count.added+=t.weight;count.wins+=Number(label.win)*t.weight
      if(!t.weight)continue
      samples.push({id,i,seat,hash:t.hash,link:t.link,opening:r.opening,label,frontier:frontier.includes(t.hash)})
      if(stream!=='prior'&&label.win){
        const ref=oldSeat.attempts.find(z=>z.link===t.control)
        const previous=labels.get(ref.hash)
        eq([previous.win,t.recomputed,frames.has(t.frames.fork)],[false,true,true])
        rescues.push({i,seat,arm:t.arm,link:t.link,label,control:{arm:ref.arm,link:ref.link,label:previous},
          fork:t.frames.fork,offset:t.diff.offset,matched:t.matched??null})
      }
    }
    eq(ids.size,traces.length)
    seats.push({i,seat,prior:oldSeat.attempts.length,priorUnique:oldSeat.traces.length,attempts:attempts.length,
      unique:traces.length,wins:traces.filter(y=>y.win).length,frontier:frontier.length})
  }
  eq(new Set(samples.map(t=>t.id)).size,samples.length)
  const stats={attempts:seats.reduce((n,s)=>n+s.attempts,0),unique:samples.length,
    wins:samples.filter(t=>t.label.win).length,unresolved:seats.filter(t=>!t.wins).length}
  eq([stats.attempts,stats.unique,stats.wins,stats.unresolved,rescues.length],[118,72,5,0,3])
  const body={records,signals:[...frames.values()],samples,rescues}
  const report={seats,stats,streams,frames:frames.size}
  const plan={revision,parent,seals,split:'search',usage:'offline-only',scope:'fixed-transfer-4',
    ...Object.fromEntries(Object.entries(body).map(([name,rows])=>[name,digest(rows)])),report:digest(report)}
  return {plan,...body,summary:{key:digest(plan),...report}}
}
export function readSnapshot(key){
  assert.match(key,/^[a-f0-9]{64}$/)
  const dir=join(root,key),plan=get(dir,'plan'),summary=get(dir,'summary')
  const {key:saved,...report}=summary
  eq([digest(plan),plan.parent,plan.split,plan.seals,saved,plan.report],[key,parent,'search',seals,key,digest(report)])
  const out={plan,summary}
  for(const name of ['records','signals','samples','rescues']){
    out[name]=get(dir,name)
    eq(digest(out[name]),plan[name])
  }
  return out
}
export function build(verifyKey){
  const out=project(),{key}=out.summary
  if(verifyKey!==undefined)eq(verifyKey,key)
  for(const [name,body] of Object.entries(out))save(join(root,key),name,body,verifyKey!==undefined)
  return readSnapshot(key).summary
}
if(import.meta.main){
  const args=process.argv.slice(2)
  if(args.length===1&&args[0]==='--snapshot')console.log(JSON.stringify(build()))
  else if(args.length===2&&args[0]==='--verify')console.log(JSON.stringify(build(args[1])))
  else if(!args.length)console.log(JSON.stringify(project().summary))
  else throw Error('Expected --snapshot or --verify <key>')
}
