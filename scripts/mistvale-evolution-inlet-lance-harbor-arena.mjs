// One fixed development experiment. No trainer imports this arena. Hide
// all outcomes until every assigned seat and its control has replayed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync,readdirSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {summarize} from './mistvale-evolution-inlet-ladder-arena.mjs'
import {runtime,game,audit,release,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {frozenPolicy} from './mistvale-evolution-inlet-lance-harbor-eval.mjs'
import {decide} from './mistvale-evolution-inlet-lance-harbor-effect.mjs'
import {harborPlayer} from './mistvale-evolution-inlet-lance-harbor-live.mjs'
import {queue} from './mistvale-evolution-inlet-lance-harbor-panel.mjs'
const eq=assert.deepEqual,url=new URL(import.meta.url)
const file='mistvale-evolution-inlet-lance-harbor-arena.mjs'
const source=()=>version([...sources(file)].sort())
export const revision=source()
export const root=join(home,'lance-harbor-arena',revision)
const id='harbor-dev/'+revision
const frozen='0ca8a1fe001fbf2bca294a3e2703a696bfc5d2e0f565c95d978668e308896e59'
const stopped=()=>existsSync(join(root,'STOP'))
export function status(){
  const ls=d=>existsSync(d)?readdirSync(d):[]
  return {root,alive:alive(root),done:ls(root).filter(k=>/^done-\d+\.json$/.test(k)).length,maps:360,
    games:ls(join(root,'games')).filter(k=>k.endsWith('.json.gz')).length,required:1440,
    complete:existsSync(join(root,'report.json')),stop:stopped()}
}
function setup(){
  const {key,maps}=queue(),policy=frozenPolicy()
  eq([maps.length,policy.pick,digest(policy),new Set(maps.map(m=>m.terrain)).size],[360,'both',frozen,360])
  for(const n of [2,3,4])eq(maps.filter(m=>m.players===n).length,120)
  const plan={revision,split:'dev',panel:key,maps:digest(maps),release,frozen,engine:environment(),targets:[.7,.5,.4],
    protocol:'Single frozen both policy. Native replay, no order repairs. All Shoal reference and every one-seat replacement from R1. No interim scoring, outcome feedback or map substitution.'}
  return {maps,plan,policy}
}
function compete(rt,m,seat,policy){
  const logs=[]
  const adapter=(_,q)=>(M,ctx,base,record)=>harborPlayer(M,ctx,base,e=>{
    if(e.window==='delay')logs.push(e)
    record(e)
  },rt.weights,q)
  const one=game(rt,m,seat,adapter,policy)
  assert.ok(logs.length<=1)
  one.harbor=logs[0]??null
  return one
}
function record(rt,key,m,seat,policy,mode){
  const arm=seat===null?'control':'candidate',dest=path(root,m,seat,arm),fresh=!existsSync(dest)
  const play=()=>seat===null?game(rt,m):compete(rt,m,seat,policy)
  if(fresh){
    eq(mode,'--run')
    const disk=statfsSync(root)
    assert.ok(disk.bavail*disk.bsize>5*1024**3,'Insufficient space')
    const one=play(),receipt=audit(rt,m,one,seat)
    const request=digest([key,m.i,m.terrain,seat,arm])
    compress(dest,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const item=verified(root,key,m,seat,arm)
  eq([item.receipt.repairs,item.one.data.repairs],[0,[]])
  if(!fresh)eq(audit(rt,m,item.one,seat),item.receipt)
  if(mode==='--replay')eq(digest(play()),digest(item.one))
  return item
}
export function validateBranch(control,other,seat,policy){
  const {data:c}=control,{data:d,harbor:t}=other
  const off=divergence(c,d,seat)
  const expected=['base','guild','line'].includes(control.openings[seat])&&
    control.data.trace.some(([s,r])=>s===seat&&r===5)
  if(t){
    assert.ok(expected)
    eq([t.round,t.incumbent,t.arm],[5,control.openings[seat],t.projection?decide(policy,t,t.projection):t.incumbent])
    assert.ok(t.c.slots>0&&['base','guild','line'].includes(t.incumbent))
    eq(d.trace.find(([s,r])=>s===seat&&r===5)?.[0],seat)
  }
  if(!t||t.arm===t.incumbent)eq(off,null,'Unchanged policy perturbed play')
  if(off!==null)assert.ok(c.trace[off][1]>=5&&t&&t.arm!==t.incumbent)
  return {first:off,offered:+!!t?.projection,switched:+!!(t&&t.arm!==t.incumbent)}
}
function worker(rt,maps,policy,key){
  return ({j,mode})=>{
    if(stopped()&&mode==='--run')return null
    const m=maps[j],control=record(rt,key,m,null,policy,mode),rows=[]
    for(const seat of m.seats){
      if(stopped()&&mode==='--run')return null
      const alt=record(rt,key,m,seat,policy,mode)
      const data=validateBranch(control.one,alt.one,seat,policy)
      const links={shoal:control.link,candidate:alt.link}
      const results={shoal:terminal(control.one.data,seat),candidate:terminal(alt.one.data,seat)}
      rows.push({i:m.i,players:m.players,seat,...data,links,results,routes:{shoal:'shoal',candidate:'candidate'}})
    }
    const proof={key,j,i:m.i,count:rows.length+1,links:digest(rows.map(t=>t.links))}
    save(root,'done-'+j,proof,mode!=='--run')
    return {proof,rows}
  }
}
export function final(maps,all,plan){
  const base=summarize(all,maps)
  eq([base.games,base.all.n,base.all.maps],[1440,1080,360])
  const rows=all.flatMap(t=>t.rows)
  const players=base.players.map((t,i)=>{
    const group=rows.filter(r=>r.players===i+2)
    const offered=group.filter(r=>r.offered).length,switched=group.filter(r=>r.switched).length
    assert.ok(t.changed<=switched&&switched<=offered)
    return {...t,offered,switched,target:plan.targets[i],met:t.candidateRate>=plan.targets[i]}
  })
  return {...base,players,goals:players.every(t=>t.met),positive:base.all.interval[0]>0,promoted:false}
}
if(!isMainThread&&typeof workerData==='string'&&workerData.startsWith('harbor-dev/')){
  eq(workerData,id)
  const {plan,policy,maps}=get(root,'assignment')
  eq([plan.revision,plan.frozen,digest(policy),plan.maps,plan.release],[revision,frozen,frozen,digest(maps),release])
  eq(plan,get(root,'plan'))
  await batch(url,id,null,worker(runtime(),maps,policy,digest(plan)))
}
export async function run(mode,workers){
  assert.ok(['--run','--verify','--replay'].includes(mode)&&Number.isSafeInteger(workers)&&workers>0&&workers<=4)
  const verify=mode!=='--run',unlock=lock(root)
  try{
    const {maps,plan,policy}=setup()
    eq(source(),revision)
    save(root,'plan',plan,verify);save(root,'assignment',{plan,maps,policy},verify)
    const jobs=maps.map((_,j)=>({j,mode}))
    console.log(JSON.stringify(status()))
    const all=await batch(url,id,jobs,null,workers)
    if(all.some(t=>!t))return status()
    eq(source(),revision)
    eq(setup(),{maps,plan,policy})
    const seal={plan:digest(plan),maps:maps.length,proof:digest(all.map(t=>t.proof)),rows:digest(all.flatMap(t=>t.rows))}
    const report=final(maps,all,plan)
    save(root,'seal',seal,verify)
    save(root,'rows',all.flatMap(t=>t.rows),verify)
    save(root,'report',{seal,...report},verify)
    return status()
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const [mode,n='2']=process.argv.slice(2)
  console.log(JSON.stringify(mode==='--status'?status():await run(mode,Number(n))))
}
