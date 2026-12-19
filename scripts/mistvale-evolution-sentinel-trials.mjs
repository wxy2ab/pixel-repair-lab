// Factor the alarm and the response. 'timing' uses the first genuine
// danger window(s) from a completed control. Never export that branch.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {trials} from './mistvale-evolution-pressure-games.mjs'
import {panel} from './mistvale-evolution-sentinel-data.mjs'
import {dir as home,frozen} from './mistvale-evolution-sentinel-fit.mjs'
import {sentinel} from './mistvale-evolution-sentinel-policy.mjs'
import {probability} from './mistvale-evolution-vigil-intent-signal.mjs'

const url=new URL(import.meta.url),revision=version([url.href,...['pressure-games','sentinel-data','sentinel-fit',
  'sentinel-policy','sentinel-observe','rendezvous-play','reactive-format','fork-play','known-forts','rank-cache']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='sentinel-trials/'+revision
export const dir=join(home,'trials',revision)
const {key:alarm,model,plan:training}=frozen()
assert.equal(alarm,'210902533d2d403c3d2b0394031a2df82e8534c59bc89a579528234efa3d8ea6')
export function setup(index){
  assert.ok(index>=0&&Number.isInteger(index))
  const db=trials.setup('search-'+index,'divert'),set=panel(index)
  const records=db.jobs.map((job,j)=>{
    const g=set.games[j],{seat,terrain,i,config}=job.proof.row
    assert.deepEqual([g.seat,g.terrain,g.j],[seat,terrain,j])
    assert.equal(training.maps.includes(terrain),index<5)
    const windows=g.rows.map(t=>({round:t.x.round,offset:t.offset,y:t.y,p:probability(model.danger,t.x)}))
    return {id:job.id,j,i,seat,terrain,players:config.races.length,base:terminal(job.base,seat),windows}
  })
  const plan={revision,index,alarm,source:db.key,labels:set.summary.hash,records:digest(records)}
  const key=digest(plan),folder=join(dir,'search-'+index),jobs=[]
  for(const t of records)for(const mode of ['live','timing']){
    const pick=t.windows.filter(r=>mode==='live'?r.p>=model.danger.cut:r.y.danger)
    if(!pick.length)continue
    jobs.push({mode,record:db.jobs[t.j],policy:db.policy,pick,key:digest([key,t.j,mode,pick]),
      file:join(folder,mode,t.j+'.json.gz')})
  }
  return {folder,records,plan,jobs,key}
}
export function finish(M,{record,policy,mode,pick}){
  const choose=shared(policy)
  return match(M,record.proof,ctx=>{
    const params=mode==='live'?model:{...model,danger:{...model.danger,cut:0}}
    const c={...ctx,fallback:v=>ctx.fallback(v,choose)},start=sentinel(M,c,params)
    if(mode==='live')return start
    return v=>pick.some(p=>p.round===v.round)?start(v):c.fallback(v)
  })
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const data=finish(M,t),link=digest([t.key,data])
    if(repeat)assert.equal(link,packed(t.file).link)
    else{assert.ok(!existsSync(t.file));compress(t.file,{link,data})}
    return link
  })
}
export function unpack(t){
  const {record,mode,pick}=t,{data,link}=packed(t.file)
  assert.equal(link,digest([t.key,data]))
  const {base,proof:{row:{seat}}}=record
  const result=check(record,data),e=data.events[0]
  let event=null
  if(e){
    assert.equal(data.events.length,1)
    assert.equal(e.stage,'sentinel')
    const window=pick.find(p=>p.offset===e.offset)
    assert.ok(window)
    assert.deepEqual(base.trace[e.offset],[seat,e.round,e.original])
    assert.equal(e.original.kind,'end')
    assert.deepEqual(data.trace[e.offset+1],[seat,e.round,e.original])
    assert.equal(e.risk,window.p)
    event={...window,move:e.action,gain:e.gain,x:e.x}
  }else assert.equal(data.hash,base.hash)
  return {data,row:{j:record.j,id:record.id,mode,link,event,result}}
}
export function stats(records,rows,mode){
  const trials=rows.filter(t=>t.mode===mode)
  const changes=trials.filter(t=>t.event)
  const gained=[],lost=[],faster=[]
  for(const t of changes){
    const b=records[t.j].base
    if(t.result.win&&!b.win)gained.push(t.id)
    if(!t.result.win&&b.win)lost.push(t.id)
    if(t.result.win&&b.win&&t.result.rounds<b.rounds)faster.push(t.id)
  }
  const wins=records.filter(t=>t.base.win).length
  return {n:records.length,wins,attempted:trials.length,changed:changes.length,
    correct:changes.filter(t=>t.event.y.danger).length,soon:changes.filter(t=>t.event.y.soon).length,
    after:wins+gained.length-lost.length,gained,lost,faster}
}
export async function run(index,{verify=false,repeat=false,threads=2}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=4)
  const db=setup(index),{folder,jobs,key,plan,records}=db
  const sealed=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=sealed?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,sealed)
    const todo=jobs.filter(t=>{
      if(sealed)assert.ok(existsSync(t.file))
      if(!existsSync(t.file))return true
      if(!repeat)return false
      const {row}=unpack(t)
      return row.event&&row.result.win!==records[row.j].base.win
    })
    console.log(JSON.stringify({index,folder,todo:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
    const rows=jobs.map(t=>unpack(t).row)
    const summary={key,hash:digest(rows),live:stats(records,rows,'live'),timing:stats(records,rows,'timing')}
    write(folder,'rows',rows,sealed)
    write(folder,'summary',summary,sealed)
    if(repeat)write(folder,'verified',{key,links:todo.map(t=>unpack(t).row.link)},existsSync(join(folder,'verified.json')))
    console.log(JSON.stringify({index,...summary}))
    return {...db,summary,rows}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  for(const k of (v.index??'5,6,7').split(','))await run(Number(k),{...v,threads:Number(v.threads??2)})
}
