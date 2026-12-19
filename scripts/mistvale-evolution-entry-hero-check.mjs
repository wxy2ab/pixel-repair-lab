// Exploratory transfer test of one fixed economic intervention. All seats
// from a training panel unseen by this search, plus paired fresh combat
// seeds on the source map. No change to the live model or promotion data.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {policy} from './mistvale-evolution-entry-reserve.mjs'
import {samples} from './mistvale-evolution-entry-data.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'
import {dir} from './mistvale-evolution-entry-retry.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const module=new URL(import.meta.url)
const revision=version([import.meta.url,...['entry-reserve','routing-games','entry-data','reactive-play',
  'adaptive-driver','campaign-stats'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const tag='entry-hero/'+revision
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(module,workerData,null,({proof,stream,key,file})=>{
    const control=stream?playRules(proof,stream,()=>0):null
    const hero=playRules(proof,stream,policy('hero'))
    const link=digest([key,control,hero])
    if(repeat)assert.equal(packed(file).link,link)
    else{assert.ok(!existsSync(file));compress(file,{control,hero,link})}
    return link
  })
}
export async function run({verify=false,repeat=false,threads='4'}={}){
  assert.ok(Number.isSafeInteger(+threads)&&+threads>0&&+threads<=6)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=readPanel('search',3),source=readPanel('dev',21),training=samples(3)
  const plan={revision,training:training.summary.hash,panel:db.book.hash,source:source.book.hash,streams:[1,2,3]}
  const key=digest(plan),folder=join(dir,'hero',key)
  const job=({env,book},task,j,stream)=>{
    const {row,data}=load(env,task)
    assert.equal(row.link,book.rows[j].link)
    const proof=env.input.load(task)
    return {j,task,stream,proof,prior:data.base,key:digest([key,j,stream,proof]),file:join(folder,'games',stream+'-'+j+'.json.gz')}
  }
  const jobs=plan.streams.flatMap(k=>source.env.input.tasks.flatMap((t,j)=>t.i===769?[job(source,t,j,k)]:[]))
  assert.equal(jobs.length,9)
  jobs.push(...db.env.input.tasks.map((t,j)=>job(db,t,j,0)))
  assert.equal(new Set(jobs.map(t=>t.prior.terrain)).size,37)
  const sealed=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=sealed?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,sealed)
    const todo=jobs.filter(t=>{
      if(sealed)assert.ok(existsSync(t.file))
      if(!existsSync(t.file))return true
      if(!repeat)return false
      const {control,hero}=packed(t.file)
      return t.stream||hero.win&&!t.prior.win
    }).map(({proof,file,key,stream})=>({proof,file,key,stream}))
    console.log(JSON.stringify({key,todo:todo.length}))
    if(todo.length)await batch(module,tag+(repeat?'/repeat':'/run'),todo,null,+threads)
    const rows=jobs.map(t=>{
      const {control,hero,link}=packed(t.file),{i,seat,players}=t.task
      assert.equal(link,digest([t.key,control,hero]))
      const base=control??t.prior
      assert.equal(base.combat,hero.combat)
      assert.equal(base.terrain,t.prior.terrain)
      assert.equal(hero.terrain,base.terrain)
      const changes=hero.menus.filter(m=>m.choice)
      assert.ok(changes.length<=2&&changes.every(m=>m.kind==='edit-hireHero'&&m.round>=5))
      if(!changes.length)assert.equal(base.hash,hero.hash)
      else{
        const k=changes[0].offset
        assert.equal(traceHash(base.trace.slice(0,k)),traceHash(hero.trace.slice(0,k)))
      }
      const results={base:terminal(base,seat),hero:terminal(hero,seat)}
      if(!t.stream){
        const r=training.rows[t.j]
        assert.deepEqual([r.key,r.seat,r.i],[hero.terrain,seat,i])
        const prev=[results.base,...r.games[0]].reduce(preferred)
        Object.assign(results,{prev,plus:preferred(prev,results.hero)})
      }
      return {i,seat,players,link,stream:t.stream,changes:changes.length,terrain:hero.terrain,results}
    })
    const panel=rows.filter(t=>!t.stream)
    const stats=report(panel,['base','hero','prev','plus'])
    const shifted=plan.streams.map(k=>['base','hero'].map(a=>rows.filter(t=>t.stream===k&&t.results[a].win).map(t=>t.seat)))
    const summary={key,hash:digest(rows),stats,shifted,used:panel.filter(t=>t.changes).length}
    write(folder,'rows',rows,sealed)
    write(folder,'summary',summary,sealed)
    console.log(JSON.stringify({key,shifted,used:summary.used,totals:stats.all.arms,delta:stats.all.pairs.heroVsBase}))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(parseArgs({options:{
  verify:{type:'boolean'},repeat:{type:'boolean'},threads:{type:'string'}}}).values)
