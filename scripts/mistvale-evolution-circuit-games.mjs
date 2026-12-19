// Training interventions are selected from the original public view,
// independently rediscovered by the live policy and replayed to terminal.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {setup as panel,input,parent,book} from './mistvale-evolution-council-games.mjs'
import {frozen as pressure} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home,episodes} from './mistvale-evolution-circuit-data.mjs'
import {dir as models,frozen} from './mistvale-evolution-circuit-fit.mjs'
import {windowOf,circuit,features} from './mistvale-evolution-circuit-policy.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['circuit-policy','circuit-fit','circuit-data','circuit-vector','council-games',
  'maneuver-stage','maneuver-policy','rendezvous-play','fork-source','fork-play','contact-field','known-forts',
  'rank-cache','runtime'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='circuit-games/'+revision
export function rules(index){
  assert.ok(Number.isInteger(index)&&index>=8)
  const f=frozen(),early=index<10,pressureModel=pressure()
  const risk=early?read(join(models,'full.json')):f.model
  assert.equal(digest(risk),early?f.plan.full:f.plan.model)
  const model={intent:pressureModel.model.x,risk,minimum:1.6,accept:true}
  const maps=f.plan.maps.slice(0,early?144:216)
  return {model,maps,source:f.key}
}
export function setup(index){
  const {model,maps,source}=rules(index),db=panel([index])
  const held=db.plan.sources[0].maps
  assert.ok(!held.some(k=>maps.includes(k)))
  const plan={revision,index,model:digest(model),source,training:maps.length,reference:db.key,maps:held}
  const key=digest(plan),dir=join(home,'trials',key)
  const tasks=db.tasks.map(t=>({t,key:digest([key,t.key]),file:join(dir,'games',t.i+'-'+t.seat+'.json.gz')}))
  return {dir,plan,key,model,tasks,db}
}
export function proposal(M,proof,base,model){
  const menu=new Map(base.events.filter(t=>t.stage==='exchange').map(t=>[t.offset,t]))
  if(!menu.size)return null
  const inspect=windowOf(M,model.risk)
  let decision=null
  scan({proof,base:{...base,win:base.result.winner===proof.row.seat}},({view:v,offset,action})=>{
    if(decision||!menu.has(offset))return
    const event=menu.get(offset)
    assert.deepEqual(event.action,action)
    const pick=inspect(v,event,model.minimum)
    if(pick)decision={round:v.round,pick,x:features(v,pick),accepted:true,offset}
  },['move','attack'])
  return decision
}
export function effects(M,proof,data,decision){
  const {round,pick,offset}=decision
  const hit=episodes(M,proof,data).find(t=>t.round===round&&t.actor===pick.attack.id&&t.offset>=offset)
  if(!hit)return null
  const action=data.trace[hit.offset][2]
  if(action.target!==pick.attack.target||action.attack!==pick.attack.attack)return null
  return {dealt:hit.enemy-hit.enemyNext,taken:hit.hp-hit.after,dead:+(hit.hpNext===0),
    lost:hit.hp-hit.hpNext,casualties:hit.casualties,attack:hit.offset,end:hit.end}
}
export function boundary(base,data,decision,seat){
  const {offset,round,pick}=decision
  assert.deepEqual(base.trace[offset],[seat,round,pick.original])
  assert.equal(traceHash(base.trace.slice(0,offset)),traceHash(data.trace.slice(0,offset)))
  assert.deepEqual(data.trace[offset],[seat,round,pick.action])
  assert.notDeepEqual(pick.action,pick.original)
}
function play(M,task,source,model,repeat){
  const {t,file,key}=task,{proof,env}=source
  const {link:prior,data:base,log}=packed(t.file)
  assert.equal(prior,digest([t.key,proof,base,log]))
  const decision=proposal(M,proof,base,model)
  let data=null,pair=null
  if(decision){
    const undo=installKnownForts(M),calls=[]
    try{
      data=match(M,proof,ctx=>circuit(M,parent(ctx,env.config.policy),model,o=>calls.push(o)))
      const {offset,...predicted}=decision
      assert.deepEqual(calls,[predicted])
      boundary(base,data,decision,t.seat)
      pair=[base,data].map(g=>effects(M,proof,g,decision))
    }finally{undo()}
  }
  const item={prior,decision,data,pair}
  const link=digest([key,item])
  if(repeat)assert.equal(packed(file).link,link)
  else{assert.ok(!existsSync(file));compress(file,{link,...item})}
  return inspect(task,source).link
}
export function inspect({t,file,key},{proof}){
  const {link,...item}=packed(file)
  assert.equal(link,digest([key,item]))
  const {prior,decision,data,pair}=item
  const {link:prev,data:base,log}=packed(t.file)
  assert.equal(prior,prev)
  assert.equal(prior,digest([t.key,proof,base,log]))
  assert.equal(!!data,!!decision)
  if(data)boundary(base,data,decision,t.seat)
  const staged=terminal(base,t.seat),safer=data?check({proof,base},data):staged
  return {i:t.i,index:t.index,seat:t.seat,players:t.players,terrain:base.terrain,link,prior,decision,
    pair,results:{staged,safer}}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),get=input(),repeat=workerData.endsWith('/repeat')
  const index=Number(workerData.slice(tag.length+1).split('/')[0]),{model}=rules(index)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,task=>play(M,task,get(task.t),model,repeat))
}
export function summarize(rows){
  const changed=rows.filter(t=>t.decision),same=changed.filter(t=>t.pair.every(Boolean))
  const totals=arm=>Object.fromEntries(['dealt','taken','dead','lost','casualties'].map(k=>[k,same.reduce((n,t)=>n+t.pair[arm][k],0)]))
  const win=k=>rows.filter(t=>t.results[k].win).length
  return {n:rows.length,changed:changed.length,matched:same.length,base:totals(0),new:totals(1),
    staged:win('staged'),safer:win('safer'),gains:changed.filter(t=>!t.results.staged.win&&t.results.safer.win).length,
    losses:changed.filter(t=>t.results.staged.win&&!t.results.safer.win).length}
}
export function readGames(index){
  const {dir,key,plan}=setup(index)
  write(dir,'plan',plan,true)
  const summary=read(join(dir,'summary.json')),rows=read(join(dir,'rows.json'))
  assert.equal(summary.key,key)
  assert.equal(summary.hash,digest(rows))
  assert.equal(rows.length,108)
  return {summary,rows}
}
export async function run({index=8,threads=4,verify=false,repeat=false}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=6)
  const {key,dir,plan,db,tasks}=setup(index)
  const base=book(db)
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const before=repeat?readGames(index).rows:null
    const todo=tasks.filter((entry,i)=>{
      if(sealed)assert.ok(existsSync(entry.file))
      if(repeat)return before[i].results.staged.win!==before[i].results.safer.win
      return !existsSync(entry.file)
    }).sort((a,b)=>b.t.players-a.t.players)
    console.log(JSON.stringify({dir,index,n:todo.length}))
    if(todo.length)await batch(url,tag+'/'+index+(repeat?'/repeat':'/play'),todo,null,threads)
    const get=input(),rows=tasks.map(task=>inspect(task,get(task.t)))
    rows.forEach((r,j)=>assert.deepEqual(r.results.staged,base.rows[j].results.staged))
    const summary={key,hash:digest(rows),index,...summarize(rows)}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    if(repeat)write(dir,'verified',{hash:digest(summary),n:todo.length})
    console.log(JSON.stringify(summary))
    return {rows,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,index:Number(v.index??8),threads:Number(v.threads??4)})
}
