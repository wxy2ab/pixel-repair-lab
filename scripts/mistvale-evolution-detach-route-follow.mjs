// Conditional continuation test. After an observed first leader defeat,
// what is the value of retaining the public advance instead of releasing
// the body of the army and replenishing? Fix the entire observed prefix.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {id,setup,inspect,ticket,play,source} from './mistvale-evolution-detach-route-games.mjs'
import {validate,run as archive} from './mistvale-evolution-detach-route-archive.mjs'

const batches=['sever-0-24','sever-24-56','sever-56-90']
const revision=version([import.meta.url,'mistvale-evolution-detach-route-archive.mjs','mistvale-evolution-detach-route-games.mjs'])
export function prefix(a,b,seat){
  const release=a.log.find(t=>t.defeated!==undefined)
  assert.ok(release)
  const last=a.data.events.findLast(t=>t.stage==='chief'&&t.action.kind==='attack'&&
    t.action.target===release.defeated&&t.round<=release.round)
  assert.ok(last)
  assert.deepEqual(a.data.trace[last.offset],[seat,last.round,last.action])
  const j=a.data.trace.findIndex(([actor],p)=>p>last.offset&&actor===seat)
  assert.ok(j>last.offset)
  assert.equal(a.data.trace[j][1],release.round)
  assert.equal(a.data.combat,b.data.combat)
  assert.equal(a.data.terrain,b.data.terrain)
  const trace=a.data.trace.slice(0,j)
  assert.deepEqual(trace,b.data.trace.slice(0,j))
  assert.deepEqual(b.data.trace[j].slice(0,2),[seat,release.round])
  return {through:j,hash:digest(trace),attack:last.offset,round:release.round,target:release.defeated}
}
function plan(db){
  const rows=batches.flatMap(k=>validate(db,k).rows)
  assert.deepEqual(rows.map(t=>t.id),db.jobs.map(id))
  const jobs=rows.flatMap((t,j)=>t.players===3&&t.release!==null?[{id:t.id,j}]:[])
  const spec={revision,parent:db.key,source:digest(rows),jobs,
    condition:'all three-player seats with a public release event, irrespective of outcome'}
  const key=digest(spec)
  return {spec,key,jobs,dir:join(db.dir,'follow',key)}
}
const token='continue/'+revision
const k='sustain'
const label=j=>k+'-'+j+'-'+(j+1)
if(workerData===token){
  const db=setup(),M=runtime(),get=input()
  installKnownForts(M)
  await batch(new URL(import.meta.url),token,null,({j,repeat,verify})=>{
    const t=db.jobs[j],src=source(get,t),tag=id(t)
    assert.equal(t.players,3)
    const prior=inspect(db,t,src,'sever')
    assert.ok(prior.row.release!==null)
    const {request,file}=ticket(db,t,src,k)
    if(!existsSync(file)){
      assert.ok(!repeat&&!verify)
      const game=play(M,src,db.model,k)
      compress(file,{request,game,link:digest([request,game])})
    }
    const {game,row}=inspect(db,t,src,k)
    const pivot=prefix(prior.game,game,t.seat)
    const dir=join(db.dir,'batches',label(j))
    const stats={key:db.key,from:j,to:j+1,k,hash:digest([row]),wins:row.score.win?[tag]:[],actions:row.score.actions}
    write(dir,'rows',[row],verify||repeat)
    write(dir,'summary',stats,verify||repeat)
    if(repeat){
      if(row.score.win){
        assert.deepEqual(play(M,src,db.model,k),game)
        write(join(db.dir,'native',k),tag.replace('/','-'),{request,link:row.link,score:row.score},verify)
      }
      write(dir,'native',stats,verify)
    }
    console.log(JSON.stringify({tag,j,repeat,win:row.score.win}))
    return {j,id:tag,pivot,before:prior.row.score,after:row.score,link:row.link}
  })
}else if(import.meta.main){
  const db=setup(),p=plan(db)
  const verify=process.argv.includes('--verify'),repeat=verify||process.argv.includes('--repeat')
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const release=verify?()=>{}:lock(db.dir)
  try{
    write(p.dir,'plan',p.spec,verify||repeat)
    const rows=await batch(new URL(import.meta.url),token,p.jobs.map(({j})=>({j,repeat,verify})),null,2)
    write(p.dir,'rows',rows,verify||repeat)
    if(repeat){
      const names=[...batches,...rows.map(t=>label(t.j))]
      const merged=archive(names,verify)
      const summary={key:p.key,hash:digest(rows),n:rows.length,changed:rows.filter(t=>t.before.hash!==t.after.hash).length,
        before:rows.filter(t=>t.before.win).length,after:rows.filter(t=>t.after.win).length,
        gain:rows.filter(t=>!t.before.win&&t.after.win).map(t=>t.id),
        lost:rows.filter(t=>t.before.win&&!t.after.win).map(t=>t.id),names,ledger:merged.key}
      write(p.dir,'summary',summary,verify)
      console.log(JSON.stringify(summary))
    }
  }finally{release()}
}
