import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {read,digest,save} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {batch} from './mistvale-parallel.mjs'
import {environment,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {session} from './mistvale-evolution-kernel.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {confirm} from './mistvale-evolution-confirm.mjs'
import {unresolved,base} from './mistvale-evolution-residual-input.mjs'
import {scheduleEvents,timedOrders} from './mistvale-evolution-residual-policy.mjs'

const dir=join(base,'residual/river-45'),tag='residual-events/'
const source=()=>digest([environment(),version(['parallel','v13-auto-jobs','v13-auto-planner',
  ...['budget','search','rescue','kernel','known-forts','rank-cache','sortie','sortie-rules','openings',
    'explore','expeditions','confirm','residual-input','residual-policy','residual'].map(t=>'evolution-'+t)]
  .map(t=>'mistvale-'+t+'.mjs'))])
const dataPath=({stage,i},n)=>join(dir,'games',stage+'-'+i,n+'.json.gz')
function run(job,input,key,until,verify){
  const {row,records,pool}=input.load(job.i),{stage,i}=job
  const prior=new Set(records.map(t=>t.outcome.hash))
  let game,sim,baseline,link=digest([key,job])
  let saved=0
  function openRoot(){
    game=open(row.config)
    sim=session(game,row,pool)
    assert.equal(sim.terrain,row.terrain)
    const frames=[]
    baseline=timedOrders(3,()=>sim.run(null),frames)
    assert.deepEqual(baseline.outcome,row.root)
    assert.deepEqual(baseline.trace,row.trace)
    return frames
  }
  function slot(n,produce){
    const file=dataPath(job,n),prev=link
    if(!existsSync(file)){
      assert.ok(!verify,'Missing '+file)
      const data=produce()
      link=digest([prev,data])
      compress(file,{prev,hash:link,data})
      saved++
      return data
    }
    const item=packed(file)
    assert.equal(item.prev,prev)
    link=digest([prev,item.data])
    assert.equal(item.hash,link)
    return item.data
  }
  let spent=0,duplicates=0,attempts=0,win=null
  try{
    const frames=slot(0,openRoot),plan=scheduleEvents(frames,records)
    for(const [index,t] of plan.slice(0,until).entries()){
      const {at,round,mode,duration}=t
      const a=slot(index+1,()=>{
        if(!baseline)assert.deepEqual(openRoot(),frames)
        const node=baseline.nodes[at]
        assert.equal(node.kind,'order')
        assert.equal(node.round,round)
        assert.equal(node.offset,node.origin.offset)
        const choice=node.options.findIndex(o=>o.name===mode)
        assert.ok(choice>0)
        const {trace,outcome,cost}=timedOrders(duration,()=>sim.run(baseline,{at,choice}))
        const edit={at,choice,round,kind:'order',prefix:node.prefix,offset:node.offset}
        const points=outcome.win?timedOrders(duration,()=>confirm(row,pool,[edit],outcome)).points:null
        return {t,edit,outcome,cost,suffix:trace.slice(node.offset),points}
      })
      const {edit,outcome,cost,suffix,points}=a
      assert.deepEqual(a.t,t)
      assert.equal(edit.at,at)
      assert.equal(edit.round,round)
      assert.equal(edit.kind,'order')
      assert.equal(edit.offset,row.trace.findIndex(([s,r])=>s===row.seat&&r===round))
      const prefix=row.trace.slice(0,edit.offset)
      assert.equal(traceHash(prefix),edit.prefix)
      assert.equal(traceHash(prefix.concat(suffix)),outcome.hash)
      assert.equal(suffix.length,cost.actions)
      assert.equal(outcome.win,outcome.winner===row.seat)
      assert.equal(outcome.timeout,outcome.reason==='timeout')
      spent+=cost.actions
      attempts++
      duplicates+=Number(prior.has(outcome.hash))
      prior.add(outcome.hash)
      if(outcome.win){
        assert.equal(points[0].a.name,mode)
        if(verify||!saved){
          const replay=timedOrders(duration,()=>confirm(row,pool,[edit],outcome))
          assert.equal(digest(replay.points),digest(points))
        }
        win={...t,actions:prefix.length+suffix.length}
        break
      }
      assert.equal(points,null)
    }
    return {stage,i,link,root:row.trace.length,available:plan.length,attempts,spent,duplicates,win}
  }finally{game?.dispose()}
}
if(workerData?.startsWith?.(tag)){
  const {key,until,verify}=JSON.parse(workerData.slice(tag.length))
  const inputs={4:unresolved(4),5:unresolved(5)}
  const cfg=read(join(dir,'config.json'))
  assert.equal(digest(cfg),key)
  assert.equal(cfg.source,source())
  for(const s of [4,5])assert.equal(cfg.inputs[s],inputs[s].hash)
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,j=>run(j,inputs[j.stage],key,until,verify))
}
export async function residual({threads=8,until=4,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  assert.ok(Number.isSafeInteger(until)&&until>=1)
  const a=unresolved(4),b=unresolved(5),jobs=a.tasks.concat(b.tasks)
  const cfg={source:source(),inputs:{4:a.hash,5:b.hash},jobs},key=digest(cfg)
  const unlock=verify?()=>{}:lock(dir)
  function write(name,x){
    const file=join(dir,name+'.json')
    if(verify||existsSync(file))assert.equal(digest(read(file)),digest(x),'Changed '+file)
    else save(file,x)
  }
  try{
    write('config',cfg)
    const stamp=tag+JSON.stringify({key,until,verify})
    const games=await batch(new URL(import.meta.url),stamp,jobs,null,threads)
    const sum=k=>games.reduce((s,t)=>s+t[k],0),won=games.filter(t=>t.win)
    const report={key,until,maps:games.length,solved:won.map(t=>[t.stage,t.i]),wins:won.length,
      exhausted:games.filter(t=>!t.win&&t.available===t.attempts).length,
      curve:Array.from({length:until},(_,i)=>won.filter(t=>t.attempts<=i+1).length),
      attempts:sum('attempts'),spent:sum('spent'),duplicates:sum('duplicates'),root:sum('root'),
      replayed:won.reduce((s,t)=>s+t.win.actions,0)}
    write('until-'+until,{...report,games})
    return report
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},until:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['threads','until'])if(v[k]!==undefined)v[k]=Number(v[k])
  console.log(await residual(v))
}
