// All-seat SEARCH factorial. Immutable one-seat results, no stopping on a
// win, no dropping of untriggered, duplicate or losing executions.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {census,original} from './mistvale-evolution-inlet-jetty-source.mjs'
import {execute,actions} from './mistvale-evolution-inlet-jetty-actors.mjs'

const url=new URL(import.meta.url)
const revision=version([...sources('mistvale-evolution-inlet-jetty-series.mjs')])
const tag='jetty/'+revision
export const root=join(home,'jetty-series',revision)
const eq=assert.deepEqual
export const has=(d,k)=>existsSync(join(d,k+'.json'))
export function setup(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const plan={revision,engine:environment(),opponent,split:'search',actions,...census(),
    protocol:'Fixed 3 x 3 interventions, 216 terrains, all seats. Leading six maps are speed-selected smoke tests. Original gap labels define subgroups only. No DEV scores.'}
  return {plan,key:digest(plan)}
}
export function prefix(a,b){
  let n=0
  while(n<a.length&&n<b.length&&JSON.stringify(a[n])===JSON.stringify(b[n]))n++
  return n
}
function trial(M,mask,plan,{key,j,verify,again}){
  if(!verify&&existsSync(join(root,'STOP')))return null
  const {b,i,seat,empty}=plan.tasks[j],m=plan.maps.find(t=>t.i===i)
  const {t,saved}=original(m,plan.rows.find(t=>t.i===i&&t.seat===seat))
  const {data:d}=saved.one,results={base:t.results.base},links={base:saved.link},traces={}
  const seen=new Map(Object.entries(t.results).map(([arm,y])=>[y.hash,'prior/'+arm]))
  const rerun=new Set()
  for(const name of actions.slice(1)){
    if(!verify&&existsSync(join(root,'STOP')))return null
    const driver=execute(name)
    const {one,link}=runOne(M,mask,m,seat,name,root,key,driver,verify,again)
    eq([one.data.combat,one.data.repairs,one.data.terrain],[d.combat,[],m.terrain])
    const orders=one.orders[seat]
    for(const {offset,round,action} of orders)eq(one.data.trace[offset],[seat,round,action])
    const y=terminal(one.data,seat),duplicate=seen.get(y.hash)??null
    const same=prefix(d.trace,one.data.trace),changed=y.hash!==results.base.hash
    if(changed){
      assert.ok(same<Math.min(d.trace.length,one.data.trace.length))
      eq([d.trace[same][0],one.data.trace[same][0]],[seat,seat])
    }else eq(same,d.trace.length)
    const first=changed?{offset:same,round:d.trace[same][1],from:d.trace[same][2],to:one.data.trace[same][2]}:null
    if(!duplicate)seen.set(y.hash,name)
    if(empty&&y.win&&!rerun.has(y.hash)){
      // Replay each distinct newly winning command stream before admission.
      if(!verify)eq(runOne(M,mask,m,seat,name,root,key,driver,true,true).link,link)
      rerun.add(y.hash)
    }
    const why={}
    for(const a of orders)why[a.why]=(why[a.why]??0)+1
    results[name]=y;links[name]=link
    traces[name]={duplicate,first,why}
  }
  const row={j,b,i,seat,empty,terrain:m.terrain,players:m.players,combat:d.combat,results,links,traces}
  save(root,'seat-'+j,row,verify)
  save(root,'done-'+j,{j,key,hash:digest(row)},verify)
  return row
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=protectedView(M)
  let plan
  batch(url,tag,null,job=>{
    if(!plan){
      plan=get(root,'plan')
      eq([digest(plan),plan.revision,plan.actions,plan.opponent,plan.split],[job.key,revision,actions,opponent,'search'])
    }
    return trial(M,mask,plan,job)
  })
}
export function read(plan,key,j){
  const r=get(root,'seat-'+j)
  eq(get(root,'done-'+j),{j,key,hash:digest(r)})
  eq([r.b,r.i,r.seat,r.empty,Object.keys(r.results)],[...['b','i','seat','empty'].map(k=>plan.tasks[j][k]),actions])
  return r
}
export function summary(rows){
  const sum=f=>rows.reduce((n,r)=>n+Number(f(r)),0)
  const win=r=>actions.some(a=>r.results[a].win)
  const all={seats:rows.length,empty:sum(r=>r.empty),rescued:sum(r=>r.empty&&win(r)),
    distinct:sum(r=>Object.values(r.traces).filter(v=>!v.duplicate).length),
    additionalWins:sum(r=>!r.results.base.win&&win(r)),byArm:{}}
  for(const k of actions){
    const yes=r=>r.results[k].win
    all.byArm[k]={wins:sum(yes),rescued:sum(r=>r.empty&&yes(r)),timeout:sum(r=>r.results[k].timeout),
      gained:sum(r=>yes(r)&&!r.results.base.win),lost:sum(r=>!yes(r)&&r.results.base.win),
      changed:sum(r=>r.results[k].hash!==r.results.base.hash)}
  }
  return all
}
export async function run(mode){
  const again=mode==='rerun',verify=mode==='verify'||again
  assert.ok(verify||mode==='run')
  const unlock=verify?()=>{}:lock(root)
  try{
    const {plan,key}=setup()
    save(root,'plan',plan,verify)
    console.log(root,key)
    const jobs=plan.tasks.map((_,j)=>({key,j,verify,again}))
    const work=jobs.filter(t=>verify||!has(root,'done-'+t.j))
    if(work.length)await batch(url,tag,work,null,Number(process.env.JETTY_THREADS??2))
    if(!verify&&existsSync(join(root,'STOP')))return
    const rows=jobs.map(t=>read(plan,key,t.j))
    const report={key,rows:digest(rows),all:summary(rows),pilot:summary(rows.slice(0,18)),remaining:summary(rows.slice(18))}
    save(root,'summary',report,verify)
    console.log(report)
  }finally{unlock()}
}
if(isMainThread&&import.meta.main)await run(process.argv[2]?.replace(/^--/,'')??'run')
