import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest,save} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version,root} from './mistvale-evolution-jobs.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {adaptiveInput} from './mistvale-evolution-adaptive-input.mjs'
import {tree,lineage} from './mistvale-evolution-adaptive-tree.mjs'
import {learn} from './mistvale-evolution-adaptive-planner.mjs'

const source=()=>digest([simulation(),version(['parallel','v13-auto-jobs','v13-auto-planner',
  ...['kernel','rescue','frontier','sortie','confirm','openings','known-forts','recruit-menu',
    'residual-input','explore','expeditions','adaptive-town','adaptive-input','adaptive-menu',
    'adaptive-tree','adaptive-planner','adaptive'].map(k=>'evolution-'+k)].map(k=>'mistvale-'+k+'.mjs'))])
const dir=join(root,'training/mistvale/evolution/adaptive'),tag='adaptive-v1/'
const id=t=>[t.stage,t.i].join('-')
const priorPattern=/^(hard|river-[1-9]\d*):([1-9]\d*)$/
const summary=(folder,until)=>join(folder,'until-'+until+'.json')
function prepare(panel,compare,until){
  const input=adaptiveInput(panel),cfg={source:source(),panel,input:input.hash,tasks:input.tasks}
  let name=panel
  if(compare){
    const m=priorPattern.exec(compare)
    assert.ok(m,'Expected training panel:depth')
    const folder=join(dir,m[1]),old=read(join(folder,'config.json')),book=read(summary(folder,m[2]))
    assert.equal(book.key,digest(old))
    assert.equal(old.source,cfg.source)
    assert.equal(book.until,Number(m[2]))
    assert.ok(!old.prior&&book.arms.plain)
    // A search prior must be frozen on strictly earlier training batches.
    assert.ok(Math.max(...old.tasks.map(t=>t.stage))<Math.min(...cfg.tasks.map(t=>t.stage)))
    const seeds=new Set(),terrain=new Set()
    for(const t of book.games){seeds.add(t.seed);terrain.add(t.terrain)}
    for(const task of input.tasks){
      const {row}=input.load(task)
      assert.ok(!seeds.has(row.config.seed)&&!terrain.has(row.terrain),'Repeated map across search panels')
    }
    cfg.cap=until
    cfg.prior=book.table
    cfg.training=digest(book)
    name+='-vs-'+m[1]+'-'+m[2]+'-budget-'+until
  }
  return {cfg,folder:join(dir,name)}
}
function trial(folder,key,job,input,arm,prior,until,capped,verify){
  let link=digest([key,job,arm]),restored=0,billed=0
  function slot(k,generate,rebuild){
    const file=join(folder,'games',id(job),arm+'-'+k+'.json.gz'),prev=link
    if(!existsSync(file)){
      assert.ok(!verify,'Missing '+file)
      const data=generate()
      const cost=rebuild()-billed
      billed+=cost
      link=digest([prev,data,cost])
      compress(file,{prev,hash:link,data,cost})
      restored+=cost
      return data
    }
    const item=packed(file)
    assert.equal(item.prev,prev)
    link=digest([prev,item.data,item.cost])
    assert.equal(link,item.hash)
    restored+=item.cost
    return item.data
  }
  const cap=capped?Math.ceil(input.row.trace.length*.75*until):Infinity
  const {records,spent,replayed,win,over}=tree(input,{until,cap,prior,slot,verify})
  const chain=win||replayed?lineage(records,records.length-1):[]
  const moves=records.slice(1).map(t=>({parent:t.parent,round:t.move.round,family:t.move.family,
    name:t.move.name,detail:t.move.detail,context:t.move.context,actions:t.cost.actions,
    duplicate:t.duplicate,hash:t.outcome.hash,turns:t.outcome.turns,attacks:t.outcome.attacks}))
  return {link,win,spent,replayed,restored,over,attempts:moves.length,choices:records[0].options.length,
    solution:chain.map(t=>[t.round,t.kind,t.a.name]),moves,stats:learn(records)}
}
if(workerData?.startsWith?.(tag)){
  const {folder,key,until,verify}=JSON.parse(workerData.slice(tag.length))
  const cfg=read(join(folder,'config.json'))
  assert.equal(cfg.source,source())
  assert.equal(digest(cfg),key)
  const input=adaptiveInput(cfg.panel)
  assert.equal(input.hash,cfg.input)
  const M=runtime()
  installKnownForts(M)
  if(!verify)installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const data=input.load(job),{row}=data
    const result={stage:job.stage,i:job.i,seed:row.config.seed,terrain:row.terrain,
      sides:row.config.sides,root:row.trace.length}
    for(const arm of cfg.prior?['plain','guided']:['plain']){
      const t=trial(folder,key,job,data,arm,arm==='guided'?cfg.prior:null,until,cfg.cap,verify)
      result[arm]=t
    }
    return result
  })
}

export function summarize(games,key,until,paired){
  const arms={},table={}
  for(const arm of paired?['plain','guided']:['plain']){
    const rows=games.map(t=>t[arm]),wins=games.filter(t=>t[arm].win)
    const sum=k=>rows.reduce((s,t)=>s+t[k],0)
    arms[arm]={wins:wins.length,solved:wins.map(id),attempts:sum('attempts'),spent:sum('spent'),
      over:rows.filter(t=>t.over).length,restored:sum('restored'),replayed:sum('replayed'),
      combinations:wins.filter(t=>t[arm].solution.length>1).length,
      duplicates:rows.flatMap(t=>t.moves).filter(t=>t.duplicate).length,
      curve:Array.from({length:until},(_,i)=>wins.filter(t=>t[arm].attempts<=i+1).length)}
  }
  for(const game of games)for(const [key,row] of Object.entries(game.plain.stats)){
    const total=table[key]??={trials:0,wins:0,reward:0,work:0}
    for(const k of Object.keys(total))total[k]=Math.round((total[k]+row[k])*1e6)/1e6
  }
  const root=games.reduce((s,t)=>s+t.root,0)
  const report={key,until,maps:games.length,root,arms}
  if(paired){
    const count=f=>games.filter(f).length
    report.paired={cap:games.reduce((s,t)=>s+Math.ceil(.75*until*t.root),0),
      both:count(t=>t.plain.win&&t.guided.win),union:count(t=>t.plain.win||t.guided.win),
      gained:count(t=>!t.plain.win&&t.guided.win),lost:count(t=>t.plain.win&&!t.guided.win),
      differentFirst:count(t=>t.plain.moves[0]?.hash!==t.guided.moves[0]?.hash)}
  }
  return {report,table}
}
export async function adaptive({panel='hard',until=6,compare,threads=10,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  assert.ok(Number.isSafeInteger(until)&&until>=1)
  const {folder,cfg}=prepare(panel,compare,until),key=digest(cfg)
  const unlock=verify?()=>{}:lock(folder)
  function record(file,v){
    if(verify||existsSync(file))assert.equal(digest(read(file)),digest(v),'Changed '+file)
    else save(file,v)
  }
  try{
    record(join(folder,'config.json'),cfg)
    const stamp=tag+JSON.stringify({folder,key,until,verify})
    const games=await batch(new URL(import.meta.url),stamp,cfg.tasks,null,threads)
    const {report,table}=summarize(games,key,until,!!cfg.prior)
    record(summary(folder,until),{...report,table,games})
    return report
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{panel:{type:'string'},until:{type:'string'},compare:{type:'string'},
    threads:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['threads','until'])if(v[k]!==undefined)v[k]=Number(v[k])
  console.log(JSON.stringify(await adaptive(v)))
}
