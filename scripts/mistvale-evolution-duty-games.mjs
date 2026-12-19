// The role policy and the two unassigned reserves share the same frozen
// forecast, reference policy, legal overlay and assignments.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join,basename} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {environment,dir as parent} from './mistvale-evolution-reserve-games.mjs'
import {frozen} from './mistvale-evolution-rendezvous-learn.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {duty} from './mistvale-evolution-duty-policy.mjs'
const revision=version([import.meta.url,...['policy','line','roster','support'].map(
  t=>'mistvale-evolution-duty-'+t+'.mjs')])
export const home=join(root,'training/mistvale/evolution/duties')
export const dir=join(home,revision)
const tag='duties/'+revision+'/'
export function setup(split,index,worker=false){
  const parentDB=environment(split,index,worker)
  const plan={revision,reserve:basename(parent),design:parentDB.key,split,index,policy:parentDB.plan.policy,
    forecast:parentDB.plan.forecast,tasks:parentDB.plan.tasks}
  const folder=join(dir,split+'-'+index)
  return {...parentDB,plan,key:digest(plan),folder,
    file:t=>join(folder,'games',t.i+'-'+t.seat+'.json.gz')}
}
export function play(M,db,t,decide){
  const choose=shared(db.policy)
  return match(M,db.env.input.load(t),ctx=>duty(M,
    {...ctx,fallback:v=>ctx.fallback(v,choose)},db.model,decide))
}
const url=new URL(import.meta.url)
if(workerData?.startsWith?.(tag)){
  const [split,id]=workerData.slice(tag.length).split('/')
  const db=setup(split,Number(id),true),M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(url,tag+split+'/'+id+'/'+db.key,null,t=>{
    const data=play(M,db,t)
    const link=digest([db.key,t,data])
    assert.ok(!existsSync(db.file(t)))
    compress(db.file(t),{link,data})
    return link
  })
}
export function verified(db,t){
  const {env,key,file}=db,proof=env.input.load(t)
  const {row,data:control}=load(env,t),base=control.shared??control.base
  const {data,link}=packed(file(t))
  assert.equal(link,digest([key,t,data]))
  const result=check({base,proof},data),first=data.events[0]
  const stages={},roles={}
  if(first){
    assert.ok(first.opening)
    assert.equal(base.trace[first.offset][2].kind,'end')
    assert.equal(data.events.filter(e=>e.opening).length,1)
    let prev
    for(const e of data.events){
      assert.ok(e.round>=first.round&&e.round<first.round+5)
      stages[e.stage]=(stages[e.stage]??0)+1
      if(e.plan){
        assert.deepEqual(e.action,e.plan.actions[0])
        assert.equal(new Set(e.roles.map(t=>t.id)).size,e.roles.length)
        assert.ok(e.roles.find(t=>t.id===e.plan.guard)?.screen)
        assert.notEqual(e.plan.guard,e.plan.gun)
        for(const u of e.roles)roles[u.role]=(roles[u.role]??0)+1
      }else if(e.stage==='guard'){
        assert.equal(prev.stage,'rear')
        assert.equal(prev.offset+1,e.offset)
        assert.deepEqual(e.action,prev.plan.actions[1])
      }
      if(e.stage==='fire'||e.stage==='counterpress')assert.equal(e.action.kind,'attack')
      else assert.equal(e.action.kind,'move')
      prev=e
    }
  }
  assert.equal(!!first,result.hash!==row.shared.hash)
  return {base,proof,data,row:{...t,terrain:row.terrain,control:row.link,link,
    first:first?{round:first.round,x:first.plan.x,stage:first.stage}:null,
    roles,stages,orders:data.events.length,turns:new Set(data.events.map(e=>e.round)).size,
    results:{base:row.base,shared:row.shared,duty:result}}}
}
export function stats(rows){
  const sum=k=>{
    const counts={}
    for(const t of rows)for(const [name,n] of Object.entries(t[k]))counts[name]=(counts[name]??0)+n
    return counts
  }
  return {stages:sum('stages'),roles:sum('roles'),...report(rows,['base','shared','duty'])}
}
export function readGames(split,index){
  const folder=join(dir,split+'-'+index),json=k=>read(join(folder,k+'.json'))
  const plan=json('plan'),rows=json('rows'),summary=json('summary')
  assert.equal(plan.revision,revision)
  assert.equal(plan.split,split)
  assert.equal(plan.index,index)
  assert.equal(summary.plan,digest(plan))
  assert.equal(summary.hash,digest(rows))
  assert.equal(rows.length,108)
  assert.deepEqual(rows.map(({i,players,seat})=>({i,players,seat})),plan.tasks)
  assert.deepEqual(summary.stats,stats(rows))
  return {folder,plan,rows,summary}
}
export async function run({split,index,threads=4,verify=false,sample=false}){
  const db=setup(split,index),{folder,plan,env,key,file}=db
  const locked=verify||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    const used=new Set(frozen().plan.terrains),terrain=new Set()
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
    const summary={plan:key,hash:digest(rows),source:book.hash,stats:stats(rows)}
    write(folder,'rows',rows,locked)
    write(folder,'summary',summary,locked)
    const {all,stages}=summary.stats
    console.log(JSON.stringify({index,stages,arms:all.arms,paired:all.pairs.dutyVsShared}))
    return readGames(split,index)
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{split:{type:'string',default:'search'},index:{type:'string',default:'0'},
    count:{type:'string',default:'1'},threads:{type:'string',default:'4'},verify:{type:'boolean'},sample:{type:'boolean'}}})
  for(let i=0;i<Number(v.count);i++)await run({...v,index:Number(v.index)+i,threads:Number(v.threads)})
}
