import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {read,digest,save} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {environment,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {unresolved,base} from './mistvale-evolution-residual-input.mjs'
import {combinations,nextPair,cross,crossReplay,check} from './mistvale-evolution-cross-policy.mjs'

const dir=join(base,'cross/river-45'),tag='cross-search/'
const source=()=>digest([environment(),version(['parallel','v13-auto-jobs','v13-auto-planner',
  ...['budget','search','rescue','kernel','known-forts','rank-cache','sortie','sortie-rules','openings',
    'explore','expeditions','confirm','residual-input','residual-policy','recruit-menu','cross-policy','cross']
    .map(t=>'evolution-'+t)].map(t=>'mistvale-'+t+'.mjs'))])

const id=t=>[t.stage,t.i].join('-')
function panel(arm,n){
  const dir=join(base,arm,'river-45')
  const cfg=read(join(dir,'config.json')),book=read(join(dir,'until-'+n+'.json'))
  assert.equal(digest(cfg),book.key)
  assert.deepEqual(cfg.jobs.map(id),book.games.map(id))
  const results=new Map(book.games.map(t=>[id(t),t]))
  function load(job){
    const t=results.get(id(job))
    let link=digest([book.key,job])
    const data=[]
    for(let k=0;k<=(t.attempts??t.trials.length);k++){
      const part=packed(join(dir,'games',id(job),k+'.json.gz'))
      assert.equal(part.prev,link)
      link=digest([link,part.data])
      assert.equal(link,part.hash)
      data.push(part.data)
    }
    assert.equal(link,t.link)
    assert.ok(data.slice(1).every(a=>!a.outcome.win))
    return {root:data[0],attempts:data.slice(1)}
  }
  return {cfg,book,load,wins:new Set(book.solved.map(t=>t.join('-')))}
}
function prepare(){
  const a=panel('recruit',2),b=panel('residual',4)
  const inputs={4:unresolved(4),5:unresolved(5)}
  assert.deepEqual(a.cfg.jobs,b.cfg.jobs)
  assert.deepEqual(a.cfg.jobs,inputs[4].tasks.concat(inputs[5].tasks))
  assert.deepEqual(a.cfg.inputs,b.cfg.inputs)
  for(const stage of [4,5])assert.equal(a.cfg.inputs[stage],inputs[stage].hash)
  const singles=a.wins.union(b.wins)
  const jobs=a.cfg.jobs.filter(t=>!singles.has(id(t)))
  const cfg={source:source(),a:digest(a.book),b:digest(b.book),jobs}
  return {a,b,inputs,cfg,singles}
}
if(workerData?.startsWith?.(tag)){
  const {key,until,verify}=JSON.parse(workerData.slice(tag.length))
  const {a,b,inputs,cfg}=prepare()
  assert.equal(digest(cfg),key)
  installKnownForts(M)
  if(!verify)installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const {row,pool}=inputs[job.stage].load(job.i)
    const {attempts:drafts}=a.load(job),{attempts:orders,root:frames}=b.load(job)
    const pairs=combinations(drafts,orders,frames),history=[]
    const hashes=new Set(drafts.concat(orders).map(t=>t.outcome.hash))
    let link=digest([key,job]),duplicates=0,win=null
    for(let k=1;k<=until;k++){
      const pair=nextPair(pairs,drafts,orders,history)
      if(!pair)break
      const file=join(dir,'games',id(job),k+'.json.gz'),prev=link
      let data
      if(!existsSync(file)){
        assert.ok(!verify,'Missing '+file)
        data=cross(row,pool,pair)
        check(row,data,drafts[pair.d])
        link=digest([prev,data])
        compress(file,{prev,hash:link,data})
      }else{
        const item=packed(file)
        assert.equal(item.prev,prev)
        data=item.data
        link=digest([prev,data])
        assert.equal(item.hash,link)
        assert.deepEqual(data.pair,pair)
        check(row,data,drafts[pair.d])
      }
      history.push(data)
      duplicates+=Number(hashes.has(data.outcome.hash))
      hashes.add(data.outcome.hash)
      if(data.outcome.win){
        if(verify){
          const replay=crossReplay(row,pool,data)
          assert.equal(digest(replay.points),digest(data.points))
        }
        win={pair,rounds:data.edits.map(e=>e.round),actions:data.trace.length}
        break
      }
    }
    return {...job,link,available:pairs.length,attempts:history.length,duplicates,
      fired:history.filter(t=>t.edits.length===2).length,
      spent:history.reduce((s,t)=>s+t.cost.actions,0),win}
  })
}
export async function crossSearch({threads=8,until=4,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  assert.ok(Number.isSafeInteger(until)&&until>=1)
  const {cfg,singles}=prepare(),key=digest(cfg)
  const unlock=verify?()=>{}:lock(dir)
  function write(name,x){
    const file=join(dir,name+'.json')
    if(verify||existsSync(file))assert.equal(digest(read(file)),digest(x),'Changed '+file)
    else save(file,x)
  }
  try{
    write('config',cfg)
    const stamp=tag+JSON.stringify({key,until,verify})
    const games=await batch(new URL(import.meta.url),stamp,cfg.jobs,null,threads)
    const won=games.filter(t=>t.win),sum=k=>games.reduce((s,t)=>s+t[k],0)
    const report={key,until,maps:games.length,eligible:games.filter(t=>t.available).length,
      singles:[...singles],solved:won.map(id),wins:won.length,combined:singles.size+won.length,
      curve:Array.from({length:until},(_,i)=>won.filter(t=>t.attempts<=i+1).length),
      attempts:sum('attempts'),spent:sum('spent'),duplicates:sum('duplicates'),fired:sum('fired'),
      replayed:won.reduce((s,t)=>s+t.win.actions,0)}
    write('until-'+until,{...report,games})
    return report
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},until:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['threads','until'])if(v[k]!==undefined)v[k]=Number(v[k])
  console.log(await crossSearch(v))
}
