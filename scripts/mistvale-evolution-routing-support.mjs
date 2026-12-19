// Compare only end-of-turn support with the unmodified archived controls.
// Stream zero, all original seats and opponents, including untriggered games.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {open,play} from './mistvale-v138-ffa.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {controls} from './mistvale-evolution-reactive-control.mjs'
import {location,label} from './mistvale-evolution-reactive-source.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {home,setup,readPanel,load as readControl} from './mistvale-evolution-routing-games.mjs'
import {support} from './mistvale-evolution-routing-buff.mjs'

const tag='routing-support/'
// Same control book as routing-data. No fitted policy or shared action
// needs to be executed to play the treatment.
const riverHash='25be4c663157a0573ed1946a82f5b2de26209c67f4d5ecb6d8920bfa6c38940f'
function river(worker){
  const {key,input,config,load}=controls(worker)
  const dir=join(location,'control')
  write(dir,'config',config,true)
  const book=read(join(dir,'summary.json'))
  assert.equal(digest(book),riverHash)
  assert.equal(book.key,key)
  const {tasks}=input
  assert.equal(tasks.length,128)
  assert.deepEqual(book.games.map(t=>t.id),tasks.map(label))
  return {tasks,book,original(task){
    const {proof,game:base,hash}=load(task)
    assert.equal(hash,book.games[task.i].hash)
    assert.equal(base.trace.length,book.games[task.i].actions)
    return {proof,base,reference:hash}
  }}
}
function rotations(split,index,worker){
  const env=worker?setup(split,index,true):null
  const source=worker?{env,book:read(join(env.folder,'outcomes.json'))}:readPanel(split,index)
  const {book}=source,{input,key}=source.env
  assert.equal(book.key,key)
  assert.equal(digest(book.rows),book.hash)
  assert.equal(input.tasks.length,108)
  const bySeat=new Map(book.rows.map(r=>[r.i+'-'+r.seat,r]))
  return {tasks:input.tasks,book,original(task){
    const {row,data}=readControl(source.env,task)
    assert.equal(digest(row),digest(bySeat.get(task.i+'-'+task.seat)))
    return {proof:input.load(task),base:data.base,reference:row.link}
  }}
}
export function prepare(split,index,quiet=true,worker=false){
  assert.ok(['river','search','dev'].includes(split)&&typeof quiet==='boolean')
  assert.ok(Number.isSafeInteger(index)&&index>=0&&index<16384)
  if(split==='river')assert.equal(index,7)
  const {tasks,book,original}=split==='river'?river(worker):rotations(split,index,worker)
  const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...[
    'routing-buff','routing-data','routing-games','adaptive-driver','reactive-control',
    'reactive-play','known-forts','rank-cache','rescue'].map(n=>'mistvale-evolution-'+n+'.mjs')])
  const config={split,index,quiet,stream:0,revision,control:book.key,archive:digest(book),tasks}
  const folder=join(home,'support',quiet?'all':'active',split+'-'+index)
  const file=t=>join(folder,'games',(split==='river'?label(t):t.i+'-'+t.seat)+'.json.gz')
  return {tasks,config,key:digest(config),folder,file,original}
}

// Mirror playRules(proof,0,()=>0). Decorate only the assigned physical seat.
// An opponent can use the very same champion weights, so a global wrapper
// selected by model identity would also change that opponent's actions.
export function simulate(M,{row,pool},quiet=true){
  const {seat,config,rival}=row
  const game=open(config)
  try{
    const combat=game.s.rng=game.s.rng>>>0
    const terrain=digest(M.mapOf(game.view()).tiles)
    assert.equal(terrain,row.terrain)
    const view=game.view
    game.view=()=>{
      const v=view()
      v.config.seed=0
      return v
    }
    const trace=[],events=[]
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat){
        if(rival==='previous'||rival==='champion')return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
        return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
      }
      const model={memory,weights:pool.champion}
      const previous=v=>adaptiveDriver(M,M.v1313Turn,v,model,()=>0)
      const option={memory,weights:{...model.weights,support:{quiet}}}
      return v=>support(M,previous,v,option,e=>events.push({...e,offset:trace.length}))
    })
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {combat,terrain,trace,hash:traceHash(trace),win:result.winner===seat,result,events}
  }finally{game.dispose()}
}

function terminal(game,row){
  const {trace,result,hash,win}=game,{seat,config}=row
  assert.equal(game.terrain,row.terrain)
  assert.equal(hash,traceHash(trace))
  const commands=Array(config.races.length).fill(0)
  let turn=0
  for(const [actor,round,a] of trace){
    assert.ok(Number.isSafeInteger(actor)&&actor>=0&&actor<commands.length)
    assert.ok(Number.isSafeInteger(round)&&round>=1&&round>=turn&&typeof a.kind==='string')
    turn=round
    commands[actor]++
  }
  assert.deepEqual(commands,result.commands)
  assert.equal(result.losses.length,commands.length)
  const {rounds}=result,losses=result.losses[seat],timeout=result.reason==='timeout'
  assert.ok(Number.isSafeInteger(rounds)&&rounds>=turn&&turn>0)
  assert.ok(Number.isSafeInteger(losses)&&losses>=0)
  assert.equal(win,result.winner===seat)
  assert.ok(!(timeout&&win))
  return {win,timeout,hash,rounds,losses,actions:trace.length}
}
export function inspect(row,base,other,quiet=true){
  const {seat,config,i,rival,terrain}=row,players=config.races.length
  assert.ok([2,3,4].includes(players)&&Number.isSafeInteger(seat)&&seat>=0&&seat<players)
  assert.ok(base.menus.every(m=>m.choice===0))
  assert.equal(other.combat,base.combat,'Different combat stream')
  const results={base:terminal(base,row),support:terminal(other,row)}
  const {events,trace}=other
  assert.ok(Array.isArray(events))
  const first=events[0]??null
  if(!first){
    assert.equal(base.hash,other.hash,'Commands changed without a cast')
    assert.equal(digest(base.result),digest(other.result),'Outcome changed without a cast')
  }else{
    const {offset,round}=first
    assert.equal(traceHash(trace.slice(0,offset)),traceHash(base.trace.slice(0,offset)),'Changed prefix')
    assert.deepEqual(base.trace[offset],[seat,round,{kind:'end'}],'Unexpected first divergence')
    assert.notEqual(base.hash,other.hash)
  }
  for(const [j,e] of events.entries()){
    const {round,action,offset}=e
    assert.ok(Number.isSafeInteger(offset)&&offset>=0&&offset<trace.length)
    assert.equal(action.kind,'skill')
    assert.ok(typeof e.quiet==='boolean'&&(quiet||!e.quiet))
    assert.deepEqual(trace[offset],[seat,round,action])
    const prev=events[j-1],next=events[j+1]
    if(prev)assert.ok(prev.offset<offset&&prev.round<=round)
    if(prev?.round===round){
      assert.equal(prev.offset+1,offset)
      assert.notEqual(prev.action.id,action.id)
      assert.ok(!e.quiet&&!prev.quiet&&events[j-2]?.round!==round)
    }
    if(next?.round!==round)assert.deepEqual(trace[offset+1],[seat,round,{kind:'end'}])
  }
  return {i,players,seat,rival,terrain,mode:config.mode,results,first,
    casts:events.length,quietCasts:events.filter(e=>e.quiet).length}
}

// Fix the observed player-count mix and keep paired seats on a single
// physical map together, even when their win differences cancel.
function describe(maps){
  const rows=maps.flat(),games=rows.length
  const count=f=>rows.filter(f).length
  const gained=count(r=>!r.results.base.win&&r.results.support.win)
  const lost=count(r=>r.results.base.win&&!r.results.support.win),net=gained-lost
  const arms=Object.fromEntries(['base','support'].map(k=>{
    const wins=count(r=>r.results[k].win),timeouts=count(r=>r.results[k].timeout)
    return [k,{wins,winRate:wins/games,timeouts,timeoutRate:timeouts/games}]
  }))
  const groups=[...Map.groupBy(maps,m=>m[0].players).values()].map(group=>
    group.map(m=>m.reduce((s,r)=>s+Number(r.results.support.win)-Number(r.results.base.win),0)))
  let ci95PP=null
  if(groups.some(g=>g.length>1)){
    const values=[]
    let state=348223
    for(let k=0;k<10000;k++){
      let delta=0
      for(const g of groups)for(let j=0;j<g.length;j++){
        state=(Math.imul(state,1664525)+1013904223)>>>0
        delta+=g[Math.floor(state*g.length/4294967296)]
      }
      values.push(100*delta/games)
    }
    values.sort((a,b)=>a-b)
    ci95PP=[values[249],values[9750]]
  }
  const sum=k=>rows.reduce((s,r)=>s+r[k],0)
  return {maps:maps.length,games,arms,gained,lost,net,deltaPP:100*net/games,ci95PP,
    changed:count(r=>r.first!==null),firstQuiet:count(r=>r.first?.quiet),
    casts:sum('casts'),quietCasts:sum('quietCasts')}
}
export function summarize(rows,rotation){
  assert.ok(rows.length&&typeof rotation==='boolean')
  const maps=[...Map.groupBy(rows,r=>r.i).values()].sort((a,b)=>a[0].players-b[0].players||a[0].i-b[0].i)
  assert.equal(new Set(maps.map(m=>m[0].terrain)).size,maps.length,'Repeated terrain')
  for(const map of maps){
    const {players,terrain}=map[0]
    assert.equal(map.length,rotation?players:1,'Incomplete rotation')
    assert.equal(new Set(map.map(r=>r.seat)).size,map.length,'Repeated seat')
    assert.ok(map.every(r=>r.players===players&&r.terrain===terrain&&r.seat>=0&&r.seat<players))
  }
  const byPlayers={}
  for(const [n,group] of Map.groupBy(maps,m=>m[0].players))byPlayers[n]=describe(group)
  return {all:describe(maps),byPlayers,method:'Paired 95% percentile bootstrap in percentage points, 10000 whole-map draws stratified by player count.'}
}

if(workerData?.startsWith?.(tag)){
  const [,split,k,mode,key]=workerData.split('/')
  const quiet=mode==='all',env=prepare(split,Number(k),quiet,true)
  assert.equal(env.key,key)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,task=>{
    const {proof,base,reference}=env.original(task)
    const game=simulate(M,proof,quiet)
    inspect(proof.row,base,game,quiet)
    const file=env.file(task),data={reference,game}
    assert.ok(!existsSync(file))
    compress(file,{data,link:digest([key,task,data])})
    return true
  })
}
export function review(env,task){
  const {proof,base,reference}=env.original(task)
  const {data,link}=packed(env.file(task))
  assert.equal(link,digest([env.key,task,data]))
  assert.equal(data.reference,reference)
  return {...inspect(proof.row,base,data.game,env.config.quiet),reference,link}
}
export async function panel({split='river',index=split==='river'?7:split==='dev'?1:0,
  threads=5,verify=false,quiet=true,limit}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  assert.ok(limit===undefined||(!verify&&Number.isSafeInteger(limit)&&limit>=1))
  const env=prepare(split,index,quiet)
  const {folder,tasks,file,config,key}=env
  const release=verify?()=>{}:lock(folder)
  try{
    write(folder,'config',config,verify)
    const missing=tasks.filter(t=>!existsSync(file(t)))
    console.log(JSON.stringify({split,index,quiet,key,todo:missing.length}))
    if(missing.length){
      assert.ok(!verify&&!existsSync(join(folder,'outcomes.json')),'Incomplete support panel')
      const todo=missing.slice(0,limit).sort((a,b)=>(b.players??0)-(a.players??0))
      const tagName=tag+split+'/'+index+'/'+(quiet?'all':'active')+'/'+key
      await batch(new URL(import.meta.url),tagName,todo,null,threads)
      if(todo.length<missing.length){
        for(const task of todo)review(env,task)
        return {key,remaining:missing.length-todo.length}
      }
    }
    const rows=tasks.map(t=>review(env,t))
    const book={key,hash:digest(rows),...summarize(rows,split!=='river'),rows}
    write(folder,'outcomes',book,verify)
    return book
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{split:{type:'string'},index:{type:'string'},threads:{type:'string'},
    limit:{type:'string'},verify:{type:'boolean'},'no-quiet':{type:'boolean'}}})
  const {rows,...stats}=await panel({split:v.split,verify:v.verify,quiet:!v['no-quiet'],
    ...Object.fromEntries(['index','limit','threads'].filter(k=>v[k]!==undefined).map(k=>[k,Number(v[k])]))})
  console.log(JSON.stringify(stats))
}
