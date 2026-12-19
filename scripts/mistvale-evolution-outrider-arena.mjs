// One fixed controller, one physical seat. These development boards use
// the leaders objective excluded from the reserve experiment. No promotion.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isDeepStrictEqual,parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {setup as campaign} from './mistvale-evolution-outrider-campaign.mjs'
import {column} from './mistvale-evolution-outrider-column.mjs'
import {home,indices,readControl,load,match,control,inspect} from './mistvale-evolution-frontier-arena-control.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'

const url=new URL(import.meta.url),revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  'mistvale-v13-fast.mjs','mistvale-v13-paths.mjs',...['outrider-campaign','outrider-column','outrider-wing',
  'outrider-games','frontier-arena-control','guardrail-games','challenger-games','campaign-stats','campaign-gate',
  'adaptive-driver','reactive-format','rescue','rendezvous-play','known-forts','rank-cache','runtime']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='outrider-arena/'+revision+'/'
const parent='4ed1e07f1ca849ef209829a1dd378ee9949870a2784e87b9cde7961cfdb30329'
const manifest='41a08a5b2fcb37b0d36784358a5bf1f24e198e9b60416fec9406dbf36d73aba9'
const policyHash='670d43c152a083df54b6e79ef81dec76c057926a561e3c920153bb9a3528787c'
const id=t=>t.i+'/'+t.seat
const source=()=>read(join(home,'manifest.json'))
function plain(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
}
export function setup(){
  const prior=campaign()
  assert.equal(prior.key,parent)
  assert.deepEqual(read(join(prior.dir,'plan.json')),prior.plan)
  const policy=prior.plan.options.storm
  assert.equal(digest(policy),policyHash)
  assert.deepEqual(indices,[31,32])
  const data=source()
  assert.equal(digest(data),manifest)
  const controls=indices.map(readControl)
  const blocks=controls.map(t=>t.summary)
  assert.deepEqual(read(join(home,'summary.json')),{manifest,blocks})
  const targets=[],selected=[]
  for(const {env,rows} of controls){
    const before=targets.length
    for(const task of env.jobs){
      const {proof,data:base,row}=load(env,task)
      const {config,terrain,seat}=proof.row
      if(config.victory!=='leaders'){assert.equal(config.victory,'eliminate');continue}
      assert.deepEqual(row,rows[task.j])
      assert.equal(base.hash,traceHash(base.trace))
      assert.equal(data.maps.find(t=>t.i===row.i&&t.index===env.index)?.terrain,terrain)
      assert.deepEqual([proof.row.split,proof.row.rival,seat,config.races.length],['dev','shared',row.seat,row.players])
      targets.push({index:env.index,...task.task,terrain,proof:digest(proof),anchor:row.link,hash:base.hash})
      selected.push({proof,base,row,task,shared:env.weights.policy})
    }
    assert.equal(targets.length-before,54)
  }
  assert.equal(targets.length,108)
  assert.equal(new Set(targets.map(id)).size,108)
  assert.equal(new Set(targets.map(t=>t.terrain)).size,36)
  for(const n of [2,3,4])assert.equal(targets.filter(t=>t.players===n).length,12*n)
  const plan={revision,parent,policy,manifest,blocks,targets,split:'dev',objective:'leaders',stream:0}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/outrider-arena',key)
  const jobs=selected.map(({proof,base,row,task,shared},j)=>{
    const t=targets[j]
    const request={proof,shared,policy,key:digest([key,t]),file:join(dir,'games',t.i+'-'+t.seat+'.json.gz')}
    return {request,base,row,task}
  })
  return {key,dir,plan,jobs}
}
// Worker sees no control trajectory, intervention labels or outcomes.
function play(M,{proof,shared,policy,key}){
  assert.equal(proof.row.config.victory,'leaders')
  assert.equal(digest(policy),policyHash)
  const log=[]
  const data=match(M,proof,shared,ctx=>column(M,{fallback:control(ctx),notify:ctx.notify},policy,log))
  inspect(proof,data)
  return {data,log,link:digest([key,proof,data,log])}
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData===tag+'repeat'
  assert.ok(repeat||workerData===tag+'run')
  if(repeat)plain()
  const M=runtime()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,request=>{
    if(request.baseline){
      assert.ok(repeat&&request.proof.row.seat===0)
      const data=match(M,request.proof,request.shared,control)
      assert.deepEqual(data.events,[])
      const link=digest([request.key,request.proof,data])
      assert.equal(link,packed(request.file).link)
      return link
    }
    const result=play(M,request)
    if(repeat)assert.equal(result.link,packed(request.file).link)
    else{
      assert.ok(!existsSync(request.file))
      compress(request.file,result)
    }
    return result.link
  })
}
// Taking over the queue may emit the same first order as Shared. Keep
// ownership of the queue separate from the first truly different command.
export function difference(base,data){
  const limit=Math.min(base.trace.length,data.trace.length)
  let offset=0
  while(offset<limit&&isDeepStrictEqual(base.trace[offset],data.trace[offset]))offset++
  if(offset===limit){
    assert.equal(base.trace.length,data.trace.length)
    assert.deepEqual(base.result,data.result)
    assert.equal(base.hash,data.hash)
    return null
  }
  assert.ok(data.events.length&&data.events[0].offset<=offset)
  const [seat,round,action]=data.trace[offset]
  assert.deepEqual(base.trace[offset].slice(0,2),[seat,round])
  return {offset,seat,round,original:base.trace[offset][2],action}
}
function review({request,base,row}){
  const {key,proof,file}=request,{link,data,log}=packed(file)
  assert.equal(link,digest([key,proof,data,log]))
  assert.equal(data.hash,traceHash(data.trace))
  const storm=inspect(proof,data)
  assert.deepEqual(storm,check({proof,base},data))
  const first=data.events[0]??null,change=difference(base,data)
  if(change)assert.equal(change.seat,row.seat)
  const stages={}
  for(const e of data.events){
    assert.ok(e.round>=request.policy.start&&e.round<=request.policy.stop)
    assert.ok(['power','chief','stock','reinforce','advance','pace'].includes(e.stage))
    if(e.stage==='chief')assert.equal(e.visible,true)
    stages[e.stage]=(stages[e.stage]??0)+1
  }
  return {i:row.i,players:row.players,seat:row.seat,anchor:row.link,link,terrain:row.terrain,combat:row.combat,
    first,change,stages,orders:data.events.length,results:{shared:row.shared,storm}}
}
export function summarize(db,verify){
  const {dir,key,jobs}=db
  const rows=jobs.map(review)
  const flips=rows.filter(t=>t.results.storm.win!==t.results.shared.win).map(id)
  const summary={key,hash:digest(rows),flips,used:rows.filter(t=>t.first).length,
    sameFirst:rows.filter(t=>t.first&&t.first.offset!==t.change?.offset).length,
    ...report(rows,['shared','storm'])}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  return summary
}
function repeatJobs(db,summary){
  const flips=new Set(summary.flips),selected=db.jobs.filter(t=>flips.has(id(t.row)))
  assert.equal(selected.length,flips.size)
  const maps=new Set(selected.map(t=>t.row.i))
  const anchors=db.jobs.filter(t=>!t.row.seat&&maps.has(t.row.i))
  assert.equal(anchors.length,maps.size)
  return [...selected.map(t=>t.request),...anchors.map(({request,task})=>({
    baseline:true,proof:request.proof,shared:request.shared,key:task.key,file:task.file}))]
}
export async function run({threads=4,verify=false,repeat=false}={}){
  assert.ok([1,2,3,4].includes(threads)&&!(verify&&repeat))
  if(repeat)plain()
  const db=setup(),{dir,key,plan,jobs}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    if(!sealed){
      const todo=jobs.map(t=>t.request).filter(t=>!existsSync(t.file))
        .sort((a,b)=>b.proof.row.config.races.length-a.proof.row.config.races.length)
      console.log(JSON.stringify({dir,key,todo:todo.length,threads}))
      if(todo.length)await batch(url,tag+'run',todo,null,threads)
    }
    const summary=summarize(db,sealed)
    const requests=repeatJobs(db,summary)
    const receipt={parent:digest(summary),checks:requests.map(t=>({i:t.proof.row.i,seat:t.proof.row.seat,
      arm:t.baseline?'shared':'storm',link:packed(t.file).link}))}
    if(repeat){
      console.log(JSON.stringify({flips:summary.flips.length,controls:requests.length-summary.flips.length,threads}))
      const links=await batch(url,tag+'repeat',requests,null,threads)
      assert.deepEqual(links,receipt.checks.map(t=>t.link))
      write(dir,'verified',receipt,existsSync(join(dir,'verified.json')))
    }else if(verify&&existsSync(join(dir,'verified.json')))write(dir,'verified',receipt,true)
    console.log(JSON.stringify({dir,key,verified:existsSync(join(dir,'verified.json')),summary}))
    return {dir,key,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??4)})
}
