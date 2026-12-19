// Recover missing training labels for a *frozen*, single strategy edit.
// Only the original river search jobs, never a development panel, are read.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {M,empty,schedule} from './mistvale-v13-auto-search.mjs'
import {digest,read,save,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {root,version,packed,compress,match} from './mistvale-evolution-jobs.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {runtime,validatePlayer} from './mistvale-evolution-runtime.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {strategyMenu} from './mistvale-evolution-support.mjs'
import {menus,structure,signature} from './mistvale-evolution-river-distinct.mjs'
import {label} from './mistvale-evolution-targeted.mjs'

const dir=join(root,'training/mistvale/evolution'),river=join(dir,'river')
export const home=join(dir,'river-repair')
const revision=()=>digest([simulation(),version([import.meta.url,'mistvale-parallel.mjs',
  'mistvale-evolution-river-distinct.mjs','mistvale-evolution-targeted.mjs','mistvale-evolution-support.mjs'])])
const tag='river-repair/'
const source=(stage,file)=>join(stagePath(river,stage),file)
const archive=(stage,i)=>source(stage,'search/'+i+'.json.gz')
const file=(folder,kind,i)=>join(folder,kind,i+'.json.gz')
const clean=x=>JSON.parse(JSON.stringify(x))
function hash(trace,stop=trace.length){
  const h=createHash('sha256')
  for(let i=0;i<stop;i++)h.update(JSON.stringify(trace[i])+'\n')
  return h.digest('hex')
}
export function validateCandidate(weights){
  const p=structure(weights)
  assert.ok(p.heads.strategy&&p.strategyLimit===1,'Expected one strategic change')
  assert.deepEqual(p,{heads:{strategy:p.heads.strategy},strategyLimit:1},'Unsupported additional policy')
  return weights
}
function training(row){
  const {seed}=row.config
  assert.ok(Number.isSafeInteger(seed)&&seed>0&&seed<0x80000000,'Expected a training seed')
  assert.equal(row.root.hash,hash(row.trace),'Damaged original commands')
}
function stageData(stage){
  assert.ok(Number.isSafeInteger(stage)&&stage>=1)
  const c=read(join(river,'config.json')),s=read(source(stage,'summary.json'))
  const weights=validateCandidate(read(source(stage,'model.json')))
  assert.equal(s.stage,stage)
  assert.equal(weights.stage,stage)
  assert.equal(digest(weights),s.hashes.model)
  assert.deepEqual(c.baseline,empty())
  let previous=empty()
  if(stage>1){
    const prior=read(source(stage-1,'summary.json'))
    assert.equal(prior.champion,0,'Expected unedited baseline')
    assert.equal(digest(prior),s.hashes.prev)
    previous=validatePlayer(read(source(stage-1,'model.json')))
    assert.equal(digest(previous),prior.hashes.model)
  }
  const pool={champion:c.baseline,previous}
  const rows=schedule(c,stage+8192,'search').map(job=>{
    const {row,hash:h}=packed(archive(stage,job.i))
    for(const k of ['config','seat','rival','i'])assert.deepEqual(row[k],job[k])
    assert.equal(digest(row),h)
    training(row)
    return row
  })
  assert.equal(rows.length,s.maps)
  assert.equal(rows.filter(r=>r.root.win).length,s.originalWins)
  assert.equal(digest(rows),s.hashes.search)
  const examples=packed(source(stage,'examples.json.gz'))
  assert.equal(digest(examples),s.hashes.data)
  const roots=rows.map(r=>({seed:r.config.seed,seat:r.seat,base:r.root}))
  const boards=menus(roots,examples.player)
  const config={stage,revision:revision(),commit:digest(s),search:s.hashes.search,examples:s.hashes.data,
    weights,policy:signature(weights),pool,rows:rows.map(r=>digest(r))}
  const key=digest(config),folder=join(stagePath(home,stage),key)
  return {rows,boards,config,key,folder}
}

// Opponents' already signed orders are consumed only in this scan. Before
// the first trigger, run every own command and count all menu types, so at
// has exactly the same meaning as in the original searcher and fitSupport.
export function scan(row,weights){
  training(row)
  validateCandidate(weights)
  const {config,seat,trace}=row,g=open(config),memory={},nodes=[],stop={}
  let offset=0,at=0
  try{
    assert.equal(digest(M.mapOf(g.view()).tiles),row.terrain)
    const players=config.races.map((_,k)=>k!==seat?
      ()=>({next:()=>structuredClone(trace[offset][2])}):
      v=>M.v1313Turn(v,{memory,weights,decide(kind,plans,pick){
        const index=at++
        if(kind!=='strategy'){assert.equal(pick,0);return 0}
        const options=clean(plans.map(({name,x})=>({name,x})))
        assert.deepEqual(options,strategyMenu(options[0].x))
        assert.equal(pick,M.v13AutoPick(kind,options,weights))
        nodes.push({at:index,round:v.round,offset,prefix:hash(trace,offset),options,choice:pick})
        if(pick)throw stop
        return 0
      }}))
    const result=play(g,players,null,(v,k,a)=>{
      assert.equal(JSON.stringify([k,v.round,a]),JSON.stringify(trace[offset++]),'Changed original prefix')
    })
    assert.equal(offset,trace.length)
    for(const k of ['winner','reason','rounds','hp','losses'])assert.deepEqual(result[k],row.root[k])
  }catch(e){if(e!==stop)throw e}
  finally{g.dispose()}
  return nodes
}
function first(nodes){return nodes.at(-1)?.choice?nodes.at(-1):null}
function checkScan(row,weights,nodes){
  let last=-1
  for(const n of nodes){
    assert.ok(Number.isSafeInteger(n.at)&&n.at>last)
    last=n.at
    assert.deepEqual(row.trace[n.offset].slice(0,2),[row.seat,n.round])
    assert.equal(n.prefix,hash(row.trace,n.offset))
    assert.deepEqual(n.options,strategyMenu(n.options[0].x))
    assert.equal(n.choice,M.v13AutoPick('strategy',n.options,weights))
    if(n.choice)assert.equal(n,nodes.at(-1))
  }
}

// Do not reuse a later trial, even when it chose exactly the same action.
// Rewinding past every preceding edit restores the original continuation.
export function retained(row,node){
  if(!node)return null
  let hit=null
  for(const path of [row,row.probe])if(path)for(const [i,t] of path.trials.entries()){
    if(t.kind!=='strategy'||t.at!==node.at||t.choice!==node.choice)continue
    let p=t.parent
    while(p>=0&&path.trials[p].at>=t.at){
      assert.ok(path.trials[p].parent<p)
      p=path.trials[p].parent
    }
    if(p>=0)continue
    assert.equal(t.offset,node.offset)
    assert.equal(t.prefix,node.prefix)
    assert.equal(t.round,node.round)
    assert.equal(t.naturalIndex,0)
    assert.deepEqual(t.baseline,row.root)
    assert.deepEqual(t.a.x,node.options[node.choice].x)
    assert.deepEqual(t.natural.x,node.options[0].x)
    const trace=row.trace.slice(0,t.offset).concat(t.suffix)
    assert.equal(hash(trace),t.after.hash,'Changed historical suffix')
    if(hit)assert.deepEqual(hit.outcome,t.after)
    else hit={trace,outcome:t.after,trial:i,arm:path===row?'search':'probe'}
  }
  return hit
}

// Keep the old first *sampled* switch separate from the actual switch.
// A later label is an off-policy observation even if the two wins agree.
export function classify(board,nodes,weights){
  const actual=first(nodes)
  let sampled=null
  for(const t of board.nodes){
    const choice=M.v13AutoPick('strategy',t.options,weights)
    if(!choice)continue
    sampled={at:t.at,choice,swing:t.tested.get(choice)??null}
    break
  }
  assert.ok(!sampled||actual&&sampled.at>=actual.at,'Sampled change preceded real trigger')
  if(sampled?.at===actual?.at&&actual)assert.equal(sampled.choice,actual.choice)
  const status=!actual?'noTrigger':!board.nodes.length?'noMenu':!sampled?'noSampledSwitch':
    actual.at!==sampled.at?'laterSwitch':sampled.swing===null?'untested':'covered'
  return {status,sampled,trigger:actual&&{at:actual.at,round:actual.round,offset:actual.offset,
    from:actual.options[0].name,to:actual.options[actual.choice].name,choice:actual.choice}}
}
function checkGame(row,node,game){
  const {outcome:o,trace}=game
  assert.equal(hash(trace),o.hash)
  assert.equal(o.win,o.winner===row.seat)
  assert.equal(o.timeout,o.reason==='timeout')
  if(!node){assert.deepEqual(o,row.root);assert.deepEqual(trace,row.trace)}
  else assert.equal(hash(trace,node.offset),node.prefix,'Changed pre-intervention commands')
  if(game.result){
    const r=game.result
    assert.equal(trace.length,r.commands.reduce((a,b)=>a+b,0))
    for(const k of ['winner','reason','rounds','hp','losses'])assert.deepEqual(o[k],r[k])
  }
}
function write(folder,kind,i,key,row){
  const path=file(folder,kind,i)
  assert.ok(!existsSync(path))
  compress(path,{key,hash:digest(row),row})
}
function load(folder,kind,i,key){
  const data=packed(file(folder,kind,i))
  assert.equal(data.key,key)
  assert.equal(data.hash,digest(data.row))
  return data.row
}
if(workerData?.startsWith?.(tag)){
  const {folder,kind,key}=JSON.parse(workerData.slice(tag.length))
  const config=read(join(folder,'config.json'))
  assert.equal(key,digest(config))
  assert.equal(config.revision,revision())
  installRankCache(runtime())
  await batch(new URL(import.meta.url),workerData,null,i=>{
    const {row}=packed(archive(config.stage,i))
    assert.equal(digest(row),config.rows[i])
    if(kind==='scans')write(folder,kind,i,key,scan(row,config.weights))
    else{
      const {seat,config:c,rival}=row
      const nodes=load(folder,'scans',i,key),node=first(nodes)
      assert.ok(node&&!retained(row,node))
      // Real fresh game. No saved commands, decisions, or evaluation
      // labels are made available to either side's controller.
      const g=match({i,config:c,seat,rival},config.pool,config.weights)
      assert.equal(g.terrain,row.terrain)
      const game={trace:g.trace,outcome:g.outcome,result:g.result}
      checkGame(row,node,game)
      write(folder,kind,i,key,game)
    }
    return i
  })
}
function record(folder,name,value,verify){
  const f=join(folder,name)
  if(!verify&&!existsSync(f))save(f,value)
  assert.equal(digest(read(f)),digest(value),'Changed '+name)
}

export function summarize(rows){
  function sums(list){
    const count=fn=>list.filter(fn).length
    const observed=list.filter(t=>t.sampled&&t.sampled.swing!==null)
    const sampledNet=observed.reduce((s,t)=>s+t.sampled.swing,0)
    const gained=count(t=>!t.win&&t.candidate),lost=count(t=>t.win&&!t.candidate)
    return {maps:list.length,originalWins:count(t=>t.win),triggers:count(t=>t.trigger),
      sampledLabels:observed.length,sampledNet,gained,lost,net:gained-lost,
      correction:gained-lost-sampledNet,candidateWins:count(t=>t.candidate),changed:count(t=>t.changed),
      originalTimeouts:count(t=>t.timeout),candidateTimeouts:count(t=>t.candidateTimeout)}
  }
  return {all:sums(rows),originalWins:sums(rows.filter(t=>t.win)),originalLosses:sums(rows.filter(t=>!t.win)),
    byStatus:Object.fromEntries([...Map.groupBy(rows,t=>t.status)].map(([k,g])=>[k,sums(g)]))}
}
export async function repair({stage=19,threads=2,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=2)
  const data=stageData(stage),unlock=verify?()=>{}:lock(data.folder)
  try{return await collect(data,threads,verify)}finally{unlock()}
}
async function collect({rows,boards,config,key,folder},threads,verify){
  const {stage}=config
  record(folder,'config.json',config,verify)
  async function fill(kind,ids){
    const waiting=ids.filter(i=>!existsSync(file(folder,kind,i)))
    if(verify||!waiting.length){assert.equal(waiting.length,0,'Incomplete '+kind);return}
    waiting.sort((a,b)=>rows[b].trace.length-rows[a].trace.length)
    console.log(kind,'pending',waiting.length,'of',ids.length)
    await batch(new URL(import.meta.url),tag+JSON.stringify({folder,kind,key}),waiting,null,threads)
  }
  await fill('scans',rows.map(r=>r.i))
  const scans=[],pending=[]
  const plan=rows.map((row,i)=>{
    const nodes=load(folder,'scans',i,key)
    scans.push(nodes)
    checkScan(row,config.weights,nodes)
    const facts=classify(boards[i],nodes,config.weights)
    const hit=retained(row,first(nodes))
    assert.equal(!!hit,facts.status==='covered')
    if(hit)assert.equal(facts.sampled.swing,+hit.outcome.win-Number(row.root.win))
    if(facts.trigger&&!hit)pending.push(i)
    return {i,seed:row.config.seed,seat:row.seat,rival:row.rival,players:row.config.sides,
      win:row.root.win,timeout:row.root.timeout,root:row.root.hash,scan:digest(nodes),...facts,
      source:hit?.arm??(facts.trigger?'new':'original'),trial:hit?.trial??null}
  })
  const count={maps:plan.length,triggers:plan.filter(t=>t.trigger).length,
    triggeredWins:plan.filter(t=>t.trigger&&t.win).length,pending:pending.length}
  record(folder,'plan.json',{key,count,plan},verify)
  console.log('training',key,count)
  await fill('games',pending)
  const labels=[]
  const results=plan.map((t,i)=>{
    const row=rows[i],nodes=scans[i],node=first(nodes)
    const game=!node?{trace:row.trace,outcome:row.root}:
      retained(row,node)??load(folder,'games',i,key)
    checkGame(row,node,game)
    const sample=label({...row,nodes,candidate:game,base:{outcome:row.root}})
    if(sample)labels.push(sample)
    return {...t,candidate:game.outcome.win,candidateTimeout:game.outcome.timeout,
      hash:game.outcome.hash,changed:game.outcome.hash!==row.root.hash,game:digest(game)}
  })
  const stats=summarize(results)
  record(folder,'labels.json',{key,labels},verify)
  const summary={stage,key,policy:config.policy,stats,labels:digest(labels),results}
  record(folder,'summary.json',summary,verify)
  return {folder,summary}
}
if(import.meta.main&&!workerData){
  const {values:o}=parseArgs({options:{stage:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  const {summary}=await repair({stage:Number(o.stage??19),threads:Number(o.threads??2),verify:o.verify})
  console.log(JSON.stringify(summary.stats))
}
