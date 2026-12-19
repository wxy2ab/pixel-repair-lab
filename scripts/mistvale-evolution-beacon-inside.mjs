// A second search inside a *completed* rally game. Only this parent
// reveals whether an incompatible deployment was scheduled for its guard.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {setTimeout as sleep} from 'node:timers/promises'
import {batch} from './mistvale-parallel.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home as campaign} from './mistvale-evolution-compass-games.mjs'
import {location,sequence} from './mistvale-evolution-compass-muster-series.mjs'
import {linked,anchor} from './mistvale-evolution-beacon-anchor.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {home,folder,files,ledger} from './mistvale-evolution-beacon-data.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...[...files,'beacon-data','beacon-anchor','beacon-orders','beacon-search']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
export const out=join(home,'inside',revision)
const tag='inside/'+revision
export function opportunity(events){
  const members=new Map()
  for(const e of events){
    if(e.stage==='muster')members.set(e.action.id,{id:e.action.id,role:e.role,round:e.round,side:e.side})
    if(e.stage==='deploy'&&e.role==='screen'&&linked(members,e).length)return true
  }
  return false
}
export function tasks(index){
  const {rows,plan,seal}=ledger(index),dir=join(out,String(index))
  const source=read(join(location,String(index),'summary.json'))
  assert.equal(digest(source),read(join(location,String(index),'seal.json')).key)
  assert.equal(source.source,plan.ledger)
  const spec={revision,index,seal,source:source.key,intent:frozen().seal.key}
  const key=digest(spec)
  const jobs=rows.map(({i,seat,players,terrain,base,alternative,decision})=>{
    const file=i+'-'+seat+'.json.gz',path=join(campaign,'muster',source.key,'games',file)
    let play=false
    if(decision){
      const {data}=packed(path)
      assert.equal(data.hash,alternative.hash)
      play=opportunity(data.events)
    }
    return {i,index,seat,players,terrain,base,alternative,file:join(dir,'games',file),path,play,
      key:digest([key,i,seat,alternative.hash])}
  })
  return {spec,key,dir,jobs}
}
export function inspect(t,record,src){
  const {seat,base,alternative:prior,terrain,i,index,players}=t
  if(!t.play)return {i,index,seat,players,terrain,base,prior,after:prior,played:false,changes:0}
  const {data,moves,link}=record
  assert.equal(link,digest([t.key,moves,data]))
  const previous=packed(t.path).data
  assert.equal(previous.hash,prior.hash)
  assert.equal(previous.terrain,terrain)
  const after=check({proof:src.proof,base:previous},data)
  const edits=data.events.filter(e=>e.stage==='anchor')
  assert.equal(edits.length,moves.length)
  if(!edits.length)assert.deepEqual(after,prior)
  for(const [j,e] of edits.entries()){
    const m=moves[j]
    assert.equal(e.role,'screen')
    assert.deepEqual(e.action,m.action)
    assert.equal(e.action.id,m.prior.id)
    assert.ok(m.protect.some(t=>t.side!==e.side&&t.to<=1&&t.from>2))
    if(j)continue
    assert.deepEqual(previous.trace[e.offset],[seat,e.round,m.prior])
    assert.equal(traceHash(previous.trace.slice(0,e.offset)),traceHash(data.trace.slice(0,e.offset)))
  }
  return {i,index,seat,players,terrain,base,prior,after,played:true,link,changes:moves.length}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),get=input(),intent=frozen().model.x,repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const src=get(t),moves=[]
    const data=match(M,src.proof,ctx=>{
      const team=parent(ctx,src.env.config.policy)
      return checked(M,team,anchor(M,team,intent,m=>moves.push(m)))
    })
    const link=digest([t.key,moves,data])
    inspect(t,{link,moves,data},src)
    if(repeat)assert.equal(link,packed(t.file).link)
    else{assert.ok(!existsSync(t.file));compress(t.file,{link,moves,data})}
    return link
  })
}
export function stats(rows){
  const n=f=>rows.filter(f).length
  return {n:rows.length,possible:n(t=>t.played),changed:n(t=>t.changes),
    before:n(t=>t.prior.win),wins:n(t=>t.after.win),
    gained:n(t=>!t.prior.win&&t.after.win),lost:n(t=>t.prior.win&&!t.after.win),
    newWins:n(t=>!t.base.win&&!t.prior.win&&t.after.win),
    faster:n(t=>t.base.win&&t.prior.win&&better(t.base,t.after)&&better(t.prior,t.after))}
}
export async function run({count=6,threads=2,verify=false,repeat=false,follow=false}={}){
  assert.ok(Number.isInteger(count)&&count>0&&count<=6&&[1,2,3].includes(threads))
  if(repeat)assert.doesNotMatch([...process.execArgv,process.env.NODE_OPTIONS].join(' '),/mistvale-v13-fast/)
  const all=[],get=input(),until=Date.now()+86400000
  for(const index of sequence.slice(0,count)){
    while(follow&&!existsSync(join(folder,String(index),'seal.json'))){
      assert.ok(Date.now()<until)
      await sleep(30000)
    }
    const {spec,key,dir,jobs}=tasks(index)
    const done=repeat||verify||existsSync(join(dir,'summary.json'))
    const release=done?()=>{}:lock(dir)
    try{
      write(dir,'plan',spec,done)
      const load=t=>inspect(t,t.play?packed(t.file):null,t.play?get(t):null)
      const todo=jobs.filter(t=>{
        if(!t.play)return false
        if(done)assert.ok(existsSync(t.file))
        return repeat?!!load(t).changes:!existsSync(t.file)
      })
      console.log(JSON.stringify({dir,index,todo:todo.length}))
      const links=todo.length?await batch(url,tag+(repeat?'/repeat':'/play'),todo,null,threads):[]
      const rows=jobs.map(load),summary={key,hash:digest(rows),...stats(rows)}
      write(dir,'rows',rows,done)
      write(dir,'summary',summary,done)
      if(repeat)write(dir,'verified',{hash:digest(summary),links})
      if(verify){
        const v=read(join(dir,'verified.json'))
        assert.equal(v.hash,digest(summary))
        assert.deepEqual(v.links,rows.filter(t=>t.changes).map(t=>t.link))
      }
      all.push(...rows)
      console.log(JSON.stringify(summary))
    }finally{release()}
  }
  const summary={revision,hash:digest(all),...stats(all)}
  write(out,'total-'+count,summary,verify||repeat)
  console.log(JSON.stringify(summary))
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},count:{type:'string'},repeat:{type:'boolean'},
    follow:{type:'boolean'},verify:{type:'boolean'}}})
  await run({...v,count:Number(v.count??6),threads:Number(v.threads??2)})
}
