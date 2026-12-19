// Prospective paired experiment. No responses to candidate moves are
// needed to construct the plan, the offers or the original-game frames.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {points} from './mistvale-evolution-fork-points.mjs'
import {terminal,validate as single} from './mistvale-evolution-fork-play.mjs'
import {arms,probe,validate as multi} from './mistvale-evolution-horizon-games.mjs'
import {predictSeat} from './mistvale-evolution-horizon-fit.mjs'
import {frozenAction} from './mistvale-evolution-observe-action-fit.mjs'
import {frozen,revision as learner} from './mistvale-evolution-race-fit.mjs'
import {frames,menu} from './mistvale-evolution-race-data.mjs'
import {allocate,summary} from './mistvale-evolution-race-search.mjs'
import {start} from './mistvale-evolution-race-engine.mjs'
import {measure} from './mistvale-evolution-race-view.mjs'

const revision=version([import.meta.url,...['race-engine','race-view','race-data','race-search','race-fit',
  'fork-source','fork-points','horizon-games','horizon-learn'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/race-trials',revision)
const tag='race-trial/'+revision
const file=t=>join(dir,'rows',t.i+'-'+t.seat+'.json.gz')
function setup(){
  const db=source('search-2',{worker:true})
  const {receipt,model,selection,legacy}=frozen()
  const prior=frozenAction(8).summary.terrains
  assert.equal(prior.length,200)
  assert.ok(receipt.terrains.every(t=>prior.includes(t)))
  assert.equal(legacy.search.selection.order,'yield')
  const settings={reference:'reference',active:selection.selected}
  const plan={revision,learner,model:receipt.hash,exclude:digest(prior),source:db.key,
    tasks:db.tasks,settings,multiplier:2}
  return {plan,db,prior,model,settings,key:digest(plan),old:legacy.search}
}
function describe(M,env,record){
  const {base,proof}=record,{seat,config,terrain,split,rival}=proof.row
  assert.equal(split,'search')
  assert.equal(rival,'v1312')
  assert.ok(!env.prior.includes(terrain))
  const players=config.races.length,original=terminal(base,seat)
  if(original.win)return {terrain,original}
  const pts=points(M,record),obs=probe(M,record)
  const q={players,original,first:obs.first,control:frames(M,proof,base),options:menu(pts,obs.offers)}
  const prior=pts.flatMap(p=>Object.keys(p.options).map(arm=>({arm,offset:p.offset})))
  const results=Object.fromEntries(arms.map(a=>[a,{changes:obs.offers[a]?[obs.offers[a]]:[]}]))
  const order=predictSeat(env.old,{players,original,first:q.first,results},prior).plans.active
  // No tie depends on the input enumeration of the single-edit arms.
  assert.equal(new Set(order.map(t=>t.score)).size,order.length)
  return {terrain,original,pts,obs,q,order,budget:env.plan.multiplier*original.actions}
}

function evaluate(M,env,record,description,replay){
  if(description.original.win)return {}
  const {pts,obs,q,order,budget}=description,{base,proof}=record,{seat}=proof.row
  const methods={},records={}
  for(const [method,name] of Object.entries(env.settings)){
    const history=records[method]=[]
    methods[method]=allocate(q,order,env.model,name,budget,arm=>{
      const once=arm.startsWith('once/'),key=arm.slice(5)
      const point=once?pts.find(p=>p.options[key]):undefined
      const game=replay?null:start(M,proof,{arm,point})
      return {advance(limit,until){
        const request={arm,limit,until:Number.isFinite(until)?until:null}
        let response,data
        if(replay){
          const h=replay[method][history.length]
          assert.deepEqual(request,h.request)
          ;({response,data}=h)
        }else{
          let pause
          const step=game.advance(limit,request.until===null?undefined:({round,offset,view})=>{
            if(round<until)return false
            pause={round,offset,x:measure(M,view)}
            return true
          })
          data=step.data
          response={spent:step.spent,offset:step.offset,ended:step.ended}
          if(pause)response.point=pause
          if(data)Object.assign(response,{win:data.result.winner===seat,hash:data.hash})
        }
        assert.equal(response.ended,!!data)
        if(data){
          const outcome=once?single(base,seat,point,key,data):multi(base,seat,arm,obs,data)
          assert.deepEqual([response.offset,response.win,response.hash],[outcome.actions,outcome.win,outcome.hash])
        }
        history.push({request,response,...(data?{data}:{})})
        return response
      },dispose(){game?.dispose()}}
    })
    if(replay)assert.equal(replay[method].length,history.length)
  }
  return {methods,records}
}
function check(env,task){
  const {data,link}=packed(file(task))
  assert.equal(link,digest([env.key,task,data]))
  return {data,link}
}
if(workerData?.startsWith?.(tag+'/')){
  const env=setup(),M=runtime()
  assert.equal(workerData,tag+'/'+env.key)
  await batch(new URL(import.meta.url),workerData,null,({task,repeat})=>{
    const record=env.db.load(task),description=describe(M,env,record)
    const restore=installKnownForts(M)
    try{
      const data={description,...evaluate(M,env,record,description)},link=digest([env.key,task,data])
      if(!existsSync(file(task))){
        assert.ok(!repeat)
        compress(file(task),{data,link})
      }
      assert.equal(check(env,task).link,link)
      return link
    }finally{restore()}
  })
}
export function report(env=setup()){
  const M=runtime(),rows=[],links=[],maps=new Map()
  for(const task of env.db.tasks){
    const {data,link}=check(env,task),record=env.db.load(task)
    const {description:d}=data,{terrain,original,budget}=d
    assert.ok(!env.prior.includes(terrain))
    assert.equal(terrain,record.base.terrain)
    assert.deepEqual(original,terminal(record.base,task.seat))
    if(maps.has(task.i))assert.equal(maps.get(task.i),terrain)
    maps.set(task.i,terrain)
    links.push(link)
    if(original.win)continue
    assert.equal(budget,original.actions*env.plan.multiplier)
    const {methods}=evaluate(M,env,record,d,data.records)
    assert.deepEqual(methods,data.methods)
    rows.push({...task,terrain,budget,methods})
  }
  assert.deepEqual([maps.size,new Set(maps.values()).size,links.length],[36,36,108])
  const group=a=>({losses:a.length,reference:summary(a,'reference'),active:summary(a,'active')})
  const stats={key:env.key,settings:env.settings,maps:maps.size,seats:links.length,...group(rows),
    byPlayers:[2,3,4].map(players=>({players,...group(rows.filter(t=>t.players===players))}))}
  return {stats,links,rows}
}
export async function experiment({threads=4,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=12)
  const env=setup(),locked=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=verify||repeat?()=>{}:lock(dir)
  try{
    write(dir,'plan',env.plan,locked)
    const jobs=[]
    for(const task of env.db.tasks){
      if(!existsSync(file(task)))assert.ok(!locked,'Missing sealed trial')
      if(!existsSync(file(task))||repeat)jobs.push({task,repeat})
    }
    console.log(JSON.stringify({dir,todo:jobs.length,settings:env.settings}))
    if(jobs.length)await batch(new URL(import.meta.url),tag+'/'+env.key,jobs,null,threads)
    const {stats,links}=report(env)
    write(dir,'summary',{...stats,links},locked)
    console.log(JSON.stringify(stats))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  await experiment(v)
}
