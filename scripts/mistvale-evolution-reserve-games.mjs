// Every seat is assigned before sampling. Each branch restarts the game,
// including opponent memory and all pre-intervention decisions.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {setup,load,readPanel} from './mistvale-evolution-routing-games.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {frozen} from './mistvale-evolution-rendezvous-learn.mjs'
import {reserve} from './mistvale-evolution-reserve-policy.mjs'

const revision=version([import.meta.url,...['reserve-policy','reserve-plan','rendezvous-screen',
  'rendezvous-sight','rendezvous-front','rendezvous-lanes','rendezvous-zones','rendezvous-play',
  'rendezvous-field','role-matrix','role-moves','contact-field','fork-push','routing-games',
  'reactive-format','adaptive-driver','rank-cache','known-forts','campaign-stats'].map(
  t=>'mistvale-evolution-'+t+'.mjs')])
export const home=join(root,'training/mistvale/evolution/reserve')
export const dir=join(home,revision)
const tag='reserves/'+revision+'/'
const url=new URL(import.meta.url)
export function environment(split,index,worker=false){
  assert.ok(split==='search'||split==='dev'&&index>=14)
  const env=setup(split,index,worker),{seal,model}=teamModel()
  const policy=env.config.policy
  assert.equal(digest(policy),'c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f')
  const folder=join(dir,split+'-'+index),plan={revision,split,index,base:env.key,
    policy:digest(policy),forecast:seal,tasks:env.input.tasks}
  const key=digest(plan),file=t=>join(folder,'games',t.i+'-'+t.seat+'.json.gz')
  return {env,model,policy,folder,plan,key,file}
}
export function play(M,db,t,decide){
  const select=shared(db.policy)
  return match(M,db.env.input.load(t),ctx=>reserve(M,
    {...ctx,fallback:v=>ctx.fallback(v,select)},db.model,decide))
}
if(workerData?.startsWith?.(tag)){
  const [split,id]=workerData.slice(tag.length).split('/')
  const db=environment(split,Number(id),true)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(url,tag+split+'/'+id+'/'+db.key,null,t=>{
    const data=play(M,db,t)
    const link=digest([db.key,t,data])
    assert.ok(!existsSync(db.file(t)))
    compress(db.file(t),{data,link})
    return link
  })
}
export function verified(db,t){
  const {env,key,file}=db,proof=env.input.load(t)
  const {row,data:control}=load(env,t),base=control.shared??control.base
  const {data,link}=packed(file(t))
  assert.equal(link,digest([key,t,data]))
  const result=check({base,proof},data),e=data.events[0]
  if(e){
    assert.ok(e.opening&&e.x.chance>=.5&&e.x.step>=3&&e.x.step<=5)
    assert.equal(base.trace[e.offset][2].kind,'end')
    assert.equal(e.actions.length,2)
    assert.equal(data.events.filter(x=>x.opening).length,1)
    for(const event of data.events){
      assert.ok(event.round>=e.round&&event.round<e.round+3)
      assert.equal(event.action.kind,'move')
      assert.ok(e.actions.some(a=>a.id===event.action.id))
    }
  }
  assert.equal(!!e,result.hash!==row.shared.hash)
  return {proof,data,base,row:{...t,terrain:row.terrain,control:row.link,link,
    x:e?.x??null,orders:data.events.length,turns:new Set(data.events.map(t=>t.round)).size,
    results:{base:row.base,shared:row.shared,reserve:result}}}
}
export function readGames(split,index){
  const folder=join(dir,split+'-'+index)
  const json=k=>read(join(folder,k+'.json'))
  const plan=json('plan'),rows=json('rows'),summary=json('summary')
  assert.equal(plan.revision,revision)
  assert.equal(plan.split,split)
  assert.equal(plan.index,index)
  assert.equal(summary.plan,digest(plan))
  assert.equal(summary.hash,digest(rows))
  assert.deepEqual(rows.map(({i,seat,players})=>({i,players,seat})),plan.tasks)
  assert.equal(rows.length,108)
  return {folder,plan,rows,summary}
}
export async function run({split,index,threads=4,verify=false,sample=false}){
  const db=environment(split,index),{folder,plan,env,key,file}=db
  const locked=verify||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    const used=new Set(frozen().plan.terrains)
    const terrain=new Set()
    for(const t of plan.tasks){
      const {row}=env.input.load(t)
      assert.equal(row.rival,'v1312')
      if(split==='dev'||index>=3)assert.ok(!used.has(row.terrain))
      terrain.add(row.terrain)
    }
    assert.equal(terrain.size,36)
    write(folder,'plan',plan,locked)
    const todo=plan.tasks.filter(t=>!existsSync(file(t))).sort((a,b)=>b.players-a.players)
    if(locked)assert.equal(todo.length,0)
    console.log(JSON.stringify({folder,todo:todo.length,key}))
    if(todo.length)await batch(url,tag+split+'/'+index+'/'+key,todo,null,threads)
    if(sample)return
    const {book}=readPanel(split,index)
    const rows=plan.tasks.map((t,j)=>{
      const {row}=verified(db,t)
      assert.equal(row.control,book.rows[j].link)
      return row
    })
    const stats=report(rows,['base','shared','reserve'])
    const summary={plan:key,hash:digest(rows),source:book.hash,
      commands:rows.reduce((n,r)=>n+r.orders,0),turns:rows.reduce((n,r)=>n+r.turns,0),stats}
    write(folder,'rows',rows,locked)
    write(folder,'summary',summary,locked)
    console.log(JSON.stringify({index,orders:summary.commands,arms:stats.all.arms,paired:stats.all.pairs.reserveVsShared}))
    return readGames(split,index)
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{split:{type:'string',default:'search'},index:{type:'string',default:'0'},
    count:{type:'string',default:'1'},threads:{type:'string',default:'4'},verify:{type:'boolean'},sample:{type:'boolean'}}})
  for(let i=0;i<Number(v.count);i++)await run({...v,index:Number(v.index)+i,threads:Number(v.threads)})
}
