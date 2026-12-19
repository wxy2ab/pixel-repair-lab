// Coverage-directed continuation. Keep the verified prefix unchanged. At
// the boundary use an upper confidence bonus for rarely tried public menus.
// There is no opponent state, future result or per-map rule in this bonus.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,root,version} from './mistvale-evolution-jobs.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {tree,lineage} from './mistvale-evolution-adaptive-tree.mjs'
import {learn} from './mistvale-evolution-adaptive-planner.mjs'
import {adaptiveInput} from './mistvale-evolution-adaptive-input.mjs'

const parent=join(root,'training/mistvale/evolution/adaptive/hard'),dir=join(parent,'restart-12')
const tag='adaptive-resume/'
const source=()=>digest([simulation(),version(['known-forts','adaptive-input','adaptive-town','adaptive-menu',
  'adaptive-tree','adaptive-planner','adaptive-restart','confirm','rescue','sortie','recruit-menu']
  .map(t=>'mistvale-evolution-'+t+'.mjs'))])
export function exploration(records){
  const history=learn(records)
  const table={}
  // The planner estimates an additive preference using a regularized table.
  // Encode a *bonus only* on that scale. Never add it to outcome statistics.
  function add(key,weight){
    if(Object.hasOwn(table,key))return
    const n=history[key]?.trials??0
    const bonus=weight*Math.sqrt(2*Math.log(records.length)/(1+n))
    table[key]={trials:0,work:0,reward:bonus*6/2.5}
  }
  for(const t of records)if(!t.duplicate)for(const q of t.options){
    add(q.family,.76)
    add(q.family+':'+q.detail,.22)
    add(q.context,.24)
  }
  return table
}
function prepare(){
  const input=adaptiveInput('hard')
  const cfg=read(join(parent,'config.json')),book=read(join(parent,'until-12.json'))
  const coverage=read(join(parent,'coverage-12.json'))
  assert.equal(cfg.input,input.hash)
  assert.deepEqual(cfg.tasks,input.tasks)
  assert.equal(book.key,digest(cfg))
  assert.equal(coverage.after,digest(book))
  const jobs=cfg.tasks.flatMap((job,i)=>{
    const game=book.games[i],arm=game.plain
    assert.equal(game.stage,job.stage)
    assert.equal(game.i,job.i)
    if(arm.win)return []
    assert.equal(arm.attempts,book.until)
    return [{job,link:arm.link,spent:arm.spent}]
  })
  assert.deepEqual(coverage.remaining.map(t=>t.id),jobs.map(({job:t})=>t.stage+'-'+t.i))
  return {input,cfg:{source:source(),origin:book.key,archive:digest(book),prefix:book.until,jobs}}
}
function resume(input,cfg,key,info,until,verify){
  const {job}=info,{stage,i}=job,id=stage+'-'+i
  const prior={},seen=[],tried=new Set()
  let link=digest([cfg.origin,job,'plain']),rebuilt=0,billed=0
  function slot(k,generate,rebuild){
    let t
    if(k<=cfg.prefix){
      const part=packed(join(parent,'games',id,'plain-'+k+'.json.gz'))
      assert.equal(part.prev,link)
      link=digest([link,part.data,part.cost])
      assert.equal(link,part.hash)
      t=part.data
      if(k)tried.add(t.move.family)
      if(k===cfg.prefix){
        assert.equal(link,info.link)
        link=digest([key,info])
      }
    }else{
      const path=join(dir,'games',id,k+'.json.gz'),prev=link
      if(!existsSync(path)){
        assert.ok(!verify)
        const data=generate(),cost=rebuild()-billed
        billed+=cost
        compress(path,{prev,data,cost,hash:digest([prev,data,cost])})
      }
      const part=packed(path)
      assert.equal(part.prev,prev)
      link=digest([prev,part.data,part.cost])
      assert.equal(link,part.hash)
      rebuilt+=part.cost
      t=part.data
    }
    seen.push(t)
    if(k>=cfg.prefix&&k<until&&!t.outcome.win)Object.assign(prior,exploration(seen))
    return t
  }
  const {records,win,spent,replayed}=tree(input.load(job),{prior,until,verify,cap:Infinity,slot})
  assert.ok(records.length>cfg.prefix)
  const moves=records.slice(cfg.prefix+1).map(t=>{
    const {family,detail,round}=t.move
    const fresh=!tried.has(family)
    tried.add(family)
    return {family,detail,round,fresh,depth:t.depth,duplicate:t.duplicate}
  })
  const solution=win?lineage(records,records.length-1).map(t=>[t.round,t.kind,t.a.name]):[]
  return {id,link,win,spent:spent-info.spent,rebuilt,replayed,moves,solution}
}
if(workerData?.startsWith?.(tag)){
  const {key,until,verify}=JSON.parse(workerData.slice(tag.length))
  const {input,cfg}=prepare()
  assert.equal(key,digest(cfg))
  const M=runtime()
  installKnownForts(M)
  if(!verify)installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,info=>resume(input,cfg,key,info,until,verify))
}
export async function restart({until=15,threads=10,verify=false}={}){
  const {cfg}=prepare(),key=digest(cfg)
  assert.ok(Number.isSafeInteger(until)&&until>cfg.prefix)
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  const unlock=verify?()=>{}:lock(dir)
  function store(name,x){
    const path=join(dir,name+'.json')
    if(verify||existsSync(path))assert.equal(digest(read(path)),digest(x))
    else save(path,x)
  }
  try{
    store('config',cfg)
    const stamp=tag+JSON.stringify({key,until,verify})
    const games=await batch(new URL(import.meta.url),stamp,cfg.jobs,null,threads)
    const moves=games.flatMap(t=>t.moves),sum=k=>games.reduce((s,t)=>s+t[k],0)
    const report={key,until,maps:games.length,solved:games.filter(t=>t.win).map(t=>t.id),
      attempts:moves.length,fresh:moves.filter(t=>t.fresh).length,
      duplicates:moves.filter(t=>t.duplicate).length,rebuilt:sum('rebuilt'),
      spent:sum('spent'),replayed:sum('replayed')}
    store('until-'+until,{...report,games})
    return report
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['threads','until'])if(v[k]!==undefined)v[k]=Number(v[k])
  console.log(await restart(v))
}
