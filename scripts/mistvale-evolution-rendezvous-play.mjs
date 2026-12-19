// Training and difficult examples are separate cohorts. No destination,
// timestamp, seed or final result enters a live controller.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress,root} from './mistvale-evolution-jobs.mjs'
import {readPursuit,roots} from './mistvale-evolution-duel-pursuit.mjs'
import {controls} from './mistvale-evolution-duel-book.mjs'
import {dir as contact} from './mistvale-evolution-contact-expand.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'

export const home=join(root,'training/mistvale/evolution/rendezvous')
export const files=[import.meta.url,...['adaptive-driver','rank-cache','known-forts','fork-play',
  'duel-book','duel-pursuit','contact-expand'].map(k=>'mistvale-evolution-'+k+'.mjs')]
export function source(group){
  if(group!=='hard'){
    assert.ok(['train','test'].includes(group))
    return controls(group)
  }
  const db=roots(),previous=readPursuit()
  const state=read(join(contact,'pass-2','summary.json'))
  const archive=read(join(contact,'pass-2','rows.json'))
  assert.equal(state.hash,digest(archive))
  assert.deepEqual(archive.map(t=>t.id),previous.remaining)
  const ids=archive.filter(t=>!t.history[t.best].result.win).map(t=>t.id)
  assert.deepEqual(ids,state.remaining)
  assert.equal(ids.length,71)
  const rows=db.rows.filter(t=>ids.includes(t.id))
  assert.deepEqual(rows.map(t=>t.id),ids)
  return {key:digest([db.key,state]),rows}
}
export function match(M,{row,pool},start){
  const {config,rival,seat}=row,g=open(config)
  try{
    const combat=g.s.rng=g.s.rng>>>0
    const terrain=digest(M.mapOf(g.view()).tiles)
    assert.equal(row.terrain,terrain)
    const trace=[],events=[],view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat){
        if(rival==='champion'||rival==='previous')return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
        return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
      }
      const model={memory,weights:pool.champion}
      const fallback=(v,decide=()=>0)=>adaptiveDriver(M,M.v1313Turn,v,model,decide)
      return start({fallback,memory,notify:t=>events.push({offset:trace.length,...t})})
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {terrain,combat,trace,events,hash:traceHash(trace),result}
  }finally{g.dispose()}
}
export function check(record,data){
  const {base,proof:{row:{seat}}}=record
  const original=terminal(base,seat),result=terminal(data,seat)
  assert.equal(data.combat,base.combat)
  assert.equal(data.terrain,base.terrain)
  const first=data.events[0]
  if(!first){
    assert.deepEqual(original,result)
    assert.deepEqual(base.result,data.result)
  }else{
    assert.deepEqual(base.trace[first.offset].slice(0,2),[seat,first.round])
    assert.equal(traceHash(data.trace.slice(0,first.offset)),traceHash(base.trace.slice(0,first.offset)))
    let prev=-1
    for(const {offset,round,action} of data.events){
      assert.ok(offset>prev&&offset<data.trace.length)
      assert.deepEqual(data.trace[offset],[seat,round,action])
      prev=offset
    }
  }
  return result
}
export function reference(file,other){
  return version([...files,file,...other.map(name=>'mistvale-evolution-'+name+'.mjs')])
}
export function worker(module,tag,start){
  const M=runtime()
  installKnownForts(M)
  const repeat=tag.endsWith('/repeat')
  if(!repeat)installRankCache(M)
  return batch(module,tag,null,({record,file,key,arm})=>{
    const data=match(M,record.proof,c=>start(M,c,arm))
    const link=digest([key,data])
    if(repeat)assert.equal(link,packed(file).link)
    else{
      assert.ok(!existsSync(file))
      compress(file,{link,data})
    }
    return link
  })
}
export function totals(rows){
  let played=0,used=0,changed=0,wins=0,original=0,gained=0,lost=0,actions=0
  for(const r of rows){
    const t=r.result
    played+=r.played
    used+=!!r.first
    changed+=t.hash!==r.original.hash
    wins+=t.win
    original+=r.original.win
    gained+=t.win&&!r.original.win
    lost+=!t.win&&r.original.win
    actions+=r.first?t.actions:0
  }
  return {count:rows.length,played,used,changed,original,wins,gained,lost,actions}
}
export function records(dir){
  const plan=read(join(dir,'plan.json')),rows=packed(join(dir,'outcomes.json.gz'))
  const receipt={plan:digest(plan),hash:digest(rows),stats:totals(rows)}
  assert.deepEqual(receipt,read(join(dir,'summary.json')))
  return {dir,plan,rows,receipt}
}
export async function sample(module,revision,folder,group,arm,eligible,{threads=5,repeat=false,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=10)
  const db=source(group),dir=join(folder,group,arm)
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    const plan={revision,group,arm,source:db.key,tasks:db.rows.map(t=>[t.id,t.base.hash,!!eligible(t.proof.row.config)])}
    write(dir,'plan',plan,locked)
    const jobs=[],all=[],out=[],hash=digest(plan)
    for(const [j,record] of db.rows.entries()){
      const {base,id,proof}=record,{i,seat,config}=proof.row
      const original=terminal(base,seat),played=plan.tasks[j][2]
      out.push({id,i,seat,j,players:config.races.length,terrain:base.terrain,original,played,
        first:null,count:0,link:null,result:original})
      if(!played)continue
      const file=join(dir,'games',j+'.json.gz'),key=digest([hash,j,proof])
      const job={file,key,arm,record,j}
      all.push(job)
      if(locked)assert.ok(existsSync(file))
      if(!existsSync(file)||repeat&&packed(file).data.result.winner===seat)jobs.push(job)
    }
    console.log(JSON.stringify({dir,hash,jobs:jobs.length}))
    await batch(module,revision+(repeat?'/repeat':'/train'),jobs,null,threads)
    for(const {file,key,j,record} of all){
      const {data,link}=packed(file)
      assert.equal(link,digest([key,data]))
      const result=check(record,data)
      Object.assign(out[j],{result,link,first:data.events[0]??null,count:data.events.length})
    }
    const path=join(dir,'outcomes.json.gz')
    if(!locked&&!existsSync(path))compress(path,out)
    assert.equal(digest(packed(path)),digest(out))
    write(dir,'summary',{plan:hash,hash:digest(out),stats:totals(out)},locked)
    console.log(JSON.stringify(records(dir).receipt))
  }finally{release()}
}
