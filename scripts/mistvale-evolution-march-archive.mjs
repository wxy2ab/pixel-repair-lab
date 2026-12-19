// Consolidate historical training trials. Do not project training recovery
// onto random games. Preserve the prior witness unless the new win is better.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {trials as supply} from './mistvale-evolution-duty-supply-games.mjs'
import {trials as tandem} from './mistvale-evolution-duty-tandem-games.mjs'
import {trials as first} from './mistvale-evolution-duty-first-games.mjs'
import {trials as flank} from './mistvale-evolution-duty-flank-games.mjs'
import {search} from './mistvale-evolution-duty-relay-search.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'

const source='8eb3b5dac4c96d64d585ce4174f842c30bc29174dfe3fa88089637d43fb761f7'
const name=file=>relative(root,file).replaceAll('\\','/')
const revision=version([import.meta.url,...['march-recover','duty-trial','duty-rescue',
  'duty-relay-search','duty-supply-games','duty-tandem-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function spending(trace,seat,start){
  return trace.flatMap(([actor,round,cmd])=>{
    if(actor!==seat||round<start||round>=start+5)return []
    const {kind,op,type,hero,item}=cmd
    if(!['economy','hireHero','recruit','promote','bond','levelHero'].includes(kind))return []
    return [[round,op??kind,type??hero??item??null]]
  })
}
export function record(job,mode,file,data,link,result){
  const {id,proof,base}=job,{seat,rival,config}=proof.row
  assert.ok(result.win&&result.winner===seat)
  const offset=data.trace.findIndex((a,i)=>digest(a)!==digest(base.trace[i]??null))
  assert.ok(data.events.length&&offset>=data.events[0].offset)
  return {id,mode,seat,rival,players:config.races.length,file,link,result,terrain:data.terrain,
    combat:data.combat,base:base.hash,orders:data.events.map(({offset,round,stage,action})=>({offset,round,stage,action})),
    fork:{offset,before:base.trace[offset]??null,after:data.trace[offset]}}
}
function readSupply(job,source,formation,mode){
  const {data,row}=formation,trigger=source.data.events[0]
  assert.equal(trigger.stage,'supply')
  assert.deepEqual(data.events[0],trigger)
  const intervention=data.events[1]
  if(intervention){
    assert.ok(intervention.formationStart&&intervention.round>trigger.round)
    assert.deepEqual(data.trace.slice(0,intervention.offset),source.data.trace.slice(0,intervention.offset))
  }else assert.deepEqual(data.trace,source.data.trace)
  return {mode,first:intervention?.round??null,win:row.results.trial.win,losses:row.results.trial.losses,
    rounds:row.results.trial.rounds,hash:data.hash,orders:spending(data.trace,row.seat,trigger.round)}
}
function compareEconomy(rows){
  const changes=rows.filter(r=>digest(r.before)!==digest(r.alone.orders))
  const stats=t=>{
    const actions=t.flat()
    const n=name=>actions.filter(a=>a[1]===name).length
    return {hire:n('hireHero'),recruit:n('recruit'),build:n('build'),upgrade:n('upgrade')}
  }
  const byMode=Object.fromEntries(['alone','first','flank'].map(k=>[k,{
    wins:rows.filter(t=>t[k].win).map(t=>t.id),
    changed:rows.filter(t=>t[k].hash!==t.control).length,
    changedVsResourceOnly:rows.filter(t=>t[k].hash!==t.alone.hash).length,
    orders:stats(rows.map(t=>t[k].orders))}]))
  return {games:rows.length,changedSpending:changes.length,before:stats(rows.map(t=>t.before)),
    switches:Object.fromEntries([...Map.groupBy(rows,r=>r.from+'-'+r.to)].map(([k,v])=>[k,v.length])),byMode}
}
export async function archive({passes=2,verify=false}={}){
  const {key,...prior}=read(join(home,'recovery',source,'summary.json'))
  assert.equal(key,source)
  assert.equal(digest(prior),key)
  const receipts={},extra=[],seen=new Map()
  const base=first.readTrial('hard','first')
  assert.deepEqual(base.jobs.map(t=>t.id),prior.ids)
  const book=(trial,mode)=>{
    const db=trial.readTrial('hard',mode)
    assert.deepEqual(db.plan.tasks,base.plan.tasks)
    receipts[mode]=db.summary
    return db.jobs.map(job=>{
      const t=trial.unpack(job),{row,data}=t
      assert.deepEqual(row,db.rows[job.j])
      assert.deepEqual(row.results.control,base.rows[job.j].results.control)
      if(row.results.trial.win&&!['first','flank'].includes(mode))
        extra.push(record(job,mode,name(job.file),data,row.link,row.results.trial))
      const set=seen.get(job.id)??new Set([row.results.control.hash])
      set.add(data.hash)
      seen.set(job.id,set)
      return t
    })
  }
  const a=book(first,'first'),b=book(flank,'flank'),c=book(tandem,'tandem')
  const s=book(supply,'supply'),l=book(supply,'supply-first'),f=book(supply,'supply-flank')
  const rows=base.jobs.map((job,j)=>{
    const {row,data}=s[j],{from,to,round}=data.events[0]
    const read=(records,mode)=>readSupply(job,s[j],records[j],mode)
    return {id:job.id,from,to,round,seat:row.seat,control:job.base.hash,
      before:spending(job.base.trace,row.seat,round),alone:read(s,'supply'),first:read(l,'supply-first'),
      flank:read(f,'supply-flank'),withoutSupply:{first:a[j].data.hash,flank:b[j].data.hash},
      tandem:{hash:c[j].data.hash,pairs:c[j].row.stages.filter(t=>t==='tandemGuard').length}}
  })
  const economy=compareEconomy(rows)
  const {book:history,summary}=await search({passes,verify:true})
  assert.equal(summary.pass,passes)
  assert.deepEqual(history.map(t=>t.job.id),prior.remaining)
  const relay=[]
  for(let k=2;k<2+passes;k++){
    const items=history.filter(t=>t.history[k])
    let distinct=0
    const wins=[]
    for(const {job,history:h} of items){
      const {result,file,link}=h[k],set=seen.get(job.id)
      if(!set.has(result.hash))distinct++
      set.add(result.hash)
      if(!result.win)continue
      wins.push(job.id)
      const {data}=packed(join(root,file))
      assert.deepEqual(check(job,data),result)
      extra.push(record(job,'relay-'+(k-1),file,data,link,result))
    }
    relay.push({pass:k-1,attempts:items.length,distinct,wins})
  }
  const result=combine(prior,extra)
  for(const t of result.best){
    const {data,link}=packed(join(root,t.file))
    assert.equal(link,t.link)
    assert.equal(data.hash,t.result.hash)
    assert.equal(data.result.winner,t.seat)
  }
  const body={revision,source,ids:prior.ids,receipts,extra,passes,relay,history:digest(summary),
    economy,rows:digest(rows),...result}
  const hash=digest(body),folder=join(home,'recovery',hash)
  write(folder,'rows',rows,verify)
  write(folder,'summary',{key:hash,...body},verify)
  console.log(JSON.stringify({hash,economy,relay,added:result.added,improved:result.improved,
    training:result.training,best:result.best.map(t=>[t.id,t.mode,t.result.rounds,t.result.losses])}))
  return {body,folder}
}
if(import.meta.main){
  const {values:o}=parseArgs({options:{passes:{type:'string'},verify:{type:'boolean'}}})
  await archive({passes:Number(o.passes??2),verify:o.verify})
}
