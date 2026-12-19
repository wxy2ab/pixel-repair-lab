// Chronological training. A frozen policy and search queue enter each block.
// Search acts on actual finished games. Only after both paid choices and
// the fixed comparator have been scored do we fill the untried branches.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {sealed} from './mistvale-evolution-estuary-maps.mjs'
import {home,game} from './mistvale-evolution-estuary-series.mjs'
import {fitChoice,fitSearch,choose,fixed,retry,available} from './mistvale-evolution-estuary-learn.mjs'
import {distill,probe} from './mistvale-evolution-estuary-probe.mjs'
import {field} from './mistvale-evolution-estuary-force.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-estuary-loop.mjs')])
const tag='estuary-loop/'+revision
const methods=['fixed','greedy','lookahead']
const sum=(xs,fn)=>xs.reduce((n,t)=>n+Number(fn(t)),0)
const plans=t=>available(t.fog)
const kind=(q,b)=>q.fog+'/'+b.win
const tiers=['all','off','partial'].flatMap(f=>[f+'/false',f+'/true'])
const counts=(rows,k)=>({
  newWins:sum(rows,r=>!r.results.base.win&&r.log[k].better),
  improveWins:sum(rows,r=>r.results.base.win&&r.log[k].better),
  better:sum(rows,r=>r.log[k].better),
  distinct:sum(rows,r=>r.log[k].history.filter(t=>t.different).length),
  tries:sum(rows,r=>r.log[k].history.length)
})
// Decisions learned from earlier folds only. A single positive block does
// not replace the fixed pair. Ties retain the incumbent search order.
export function adapt(past,folds){
  const policy=fitChoice(past),greedy=fitSearch(past),lookahead=distill(past)
  const routes={},pairs={}
  for(const k of tiers){
    const [fog,won]=k.split('/')
    pairs[k]=fixed(past,fog,won==='true')
    const by=folds.map(f=>f.rows.filter(t=>kind(t,t.results.base)===k))
    const scores=Object.fromEntries(methods.map(m=>{
      const change=by.map(xs=>sum(xs,t=>Number(t.log[m].better)-Number(t.log.fixed.better)))
      const gain=change.reduce((s,v)=>s+v,0),positive=change.filter(n=>n>0).length
      return [m,{gain,positive,change}]
    }))
    const pick=methods.filter(m=>m==='fixed'||scores[m].positive>=2)
      .sort((a,b)=>scores[b].gain-scores[a].gain)[0]
    routes[k]={pick,scores}
  }
  return {policy,pairs,greedy,lookahead,routes}
}
export function exercise(q,base,brain,run){
  const k=kind(q,base),route=brain.routes[k].pick
  const log={}
  for(const m of new Set([route,...methods])){
    log[m]=m==='lookahead'?probe(brain.lookahead,q,base,run):
      retry(brain.greedy,q,base,run,2,m==='fixed'?brain.pairs[k]:null)
  }
  log.live=log[route]
  log.exhaust=retry(brain.greedy,q,base,run,plans(q).length)
  return {pick:choose(brain.policy,q),route,log}
}
function compact(t){
  const {i,index,players,seat,fog,size,mode,richness,results}=t
  return {i,index,players,seat,fog,size,mode,richness,results}
}
function stats(rows){
  const search=Object.fromEntries([...methods,'live','exhaust'].map(k=>[k,counts(rows,k)]))
  const games=rows.map(t=>({...compact(t),results:{base:t.results.base,anchor:t.results.anchor,policy:t.results[t.pick]}}))
  const {all,byPlayers}=report(games,['base','anchor','policy'])
  return {search,all,byPlayers}
}
export function backtest(lists){
  const past=[],folds=[]
  for(const {start,rows} of lists){
    if(past.length){
      const brain=adapt(past,folds)
      const out=rows.map(t=>{
        assert.ok(t.index>past.at(-1).index)
        const {i,seat,players,fog,size,mode,richness}=t
        const q={players,fog,size,mode,richness}
        const called=new Set()
        const a=exercise(q,t.results.base,brain,name=>{called.add(name);return t.results[name]})
        assert.equal(called.size,plans(q).length)
        return {...compact(t),...a}
      })
      folds.push({start,rows:out})
    }
    past.push(...rows.map(compact))
  }
  return {past,folds}
}

function playMap(M,mask,map,plan,brain,key,dir,verify,rerun){
  const {config,players,index,seats,i}=map
  const q={players,fog:config.fog,mode:config.mode,size:config.size,richness:config.richness}
  const receipts=[]
  function trial(seat,arm){
    const file=path(dir,map,seat,arm),fresh=!existsSync(file)
    const start=()=>game(M,mask,map,seat,(P,ctx,base,record)=>
      field(P,ctx,base,record,brain.risk,plan.options[arm]))
    if(fresh){
      assert.ok(!verify,'Incomplete experiment')
      const one=start(),receipt=check(M,map,one,seat),request=digest([key,i,map.terrain,seat,arm])
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,receipt,link}=verified(dir,key,map,seat,arm)
    if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
    if(rerun)assert.equal(digest(one),digest(start()))
    assert.equal(one.data.repairs.length,0)
    if(receipts.length)assert.equal(one.data.combat,receipts[0].combat)
    receipts.push({seat,arm,link,combat:one.data.combat,commands:receipt.n})
    return one.data
  }
  const original=trial(null,'base')
  const rows=seats.map(seat=>{
    const base=terminal(original,seat),results={base}
    const run=arm=>results[arm]??=terminal(trial(seat,arm),seat)
    const a=exercise(q,base,brain,run)
    assert.equal(Object.keys(results).length,1+plans(q).length)
    const playOrder=Object.keys(results).slice(1)
    assert.deepEqual(playOrder.slice(0,2),a.log.live.history.map(t=>t.arm))
    const canonical=Object.fromEntries(['base',...plans(q)].map(k=>[k,results[k]]))
    return {i,index,seat,...q,...a,results:canonical,playOrder}
  })
  return {i,rows,receipts}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M)
  let plan,brain
  batch(url,tag,null,({dir,key,i,verify,rerun})=>{
    if(!plan){
      plan=get(dir,'plan');brain=get(dir,'brain')
      assert.deepEqual([digest(plan),plan.revision,plan.brain],[key,revision,digest(brain)])
    }
    return playMap(M,mask,plan.maps.find(t=>t.i===i),plan,brain,key,dir,verify,rerun)
  })
}

async function nextBoards(start,excluded){
  const {trainingBoards}=await import('./mistvale-evolution-routing-boards.mjs')
  const maps=[]
  for(let index=start;index<start+3;index++){
    const b=trainingBoards(index,{worker:true})
    for(const t of b.tasks.filter(t=>!t.seat)){
      const {row:{config,i,terrain,split}}=b.load(t)
      assert.ok(split==='search'&&config.seed>0&&config.seed<0x80000000)
      if(config.townLimits?.actions||config.victory!=='leaders')continue
      assert.ok(!excluded.has(terrain),'Development or earlier training map reused')
      maps.push({index,i,config,terrain,players:config.sides,seats:config.races.map((_,k)=>k)})
      excluded.add(terrain)
    }
  }
  assert.equal(maps.length,18)
  return maps
}
async function bootstrap(verify){
  const {panels}=await import('./mistvale-evolution-estuary-fit.mjs')
  const {model}=await import('./mistvale-evolution-cairn-fit.mjs')
  const {formations}=await import('./mistvale-evolution-estuary-force.mjs')
  const {hidden}=await import('./mistvale-evolution-estuary-hidden.mjs')
  const {inputs,maps,lists}=await panels(94,129),{key:risk,m}=model(63)
  const plan={revision,inputs,split:'search',first:94,last:129,engine:environment(),options:{...formations,...hidden},risk}
  const key=digest(plan),dir=join(home,'bootstrap',key)
  const {past,folds}=backtest(lists)
  const rows=folds.flatMap(t=>t.rows)
  const summary={key,hash:digest(folds),through117:stats(rows.filter(t=>t.index<=117)),
    after117:stats(rows.filter(t=>t.index>117)),all:stats(rows)}
  for(const [k,v] of Object.entries({plan,folds,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,after117:summary.after117.search,all:summary.all.search}))
  return {past,folds,key,m,options:plan.options,maps}
}
export async function loop(last,{verify=false,rerun=false}={}){
  assert.ok(Number.isInteger(last)&&last>=132&&last<16384&&last%3===0)
  const {past,folds,key:origin,m,options,maps:seen}=await bootstrap(verify||rerun)
  const bank=sealed(),excluded=new Set([...bank.maps,...seen].map(t=>t.terrain))
  let parent=origin
  for(let start=130;start<last;start+=3){
    if(start===133){
      for(const t of get(join(home,'../estuary-maps'),'excluded'))excluded.add(t)
    }
    const maps=await nextBoards(start,excluded)
    assert.ok(past.every(t=>t.index<start))
    const brain={...adapt(past,folds),risk:m}
    const plan={revision,parent,origin,environment:environment(),bank:bank.key,split:'search',start,through:start+2,
      options,maps,history:digest(past),brain:digest(brain),prior:past.length}
    const key=digest(plan),dir=join(home,'loop',key)
    const done=existsSync(join(dir,'summary.json')),closed=verify||rerun||done
    const release=closed?()=>{}:lock(dir)
    try{
      write(dir,'plan',plan,closed)
      write(dir,'brain',brain,closed)
      let games
      if(done&&!verify&&!rerun){
        games=get(dir,'games')
        assert.equal(digest(games),get(dir,'summary').hash)
      }else{
        const jobs=maps.map(t=>({key,dir,i:t.i,verify:closed,rerun}))
        console.log(JSON.stringify({key,start,prior:past.length,maps:maps.length}))
        games=await batch(url,tag,jobs,null,Number(process.env.ESTUARY_THREADS||6))
      }
      const rows=games.flatMap(g=>g.rows)
      assert.deepEqual(rows.map(t=>[t.i,t.seat]),maps.flatMap(t=>t.seats.map(k=>[t.i,k])))
      const next=past.concat(rows.map(compact)),records=[...folds,{start,rows}]
      const update={...adapt(next,records),risk:m}
      const player={policy:update.policy,options,risk:m}
      const summary={key,hash:digest(games),updated:digest(update),player:digest(player),after:next.length,
        games:sum(games,t=>t.receipts.length),diff:sum(rows,t=>new Set(Object.values(t.results).map(r=>r.hash)).size-1),
        before:Object.fromEntries(tiers.map(k=>[k,brain.routes[k].pick])),
        afterRoutes:Object.fromEntries(tiers.map(k=>[k,update.routes[k].pick])),
        switches:Object.keys(brain.policy).filter(k=>brain.policy[k].pick!==update.policy[k].pick),
        ...stats(rows)}
      for(const [k,v] of Object.entries({games,update,model:player,summary}))write(dir,k,v,closed)
      console.log(JSON.stringify({key,start,games:summary.games,search:summary.search,picks:summary.before,
        next:summary.afterRoutes,switches:summary.switches,arms:summary.all.arms}))
      parent=digest(summary)
      folds.push({start,rows})
      past.push(...rows.map(compact))
    }finally{release()}
  }
}
if(import.meta.main&&isMainThread)await loop(Number(process.argv[2]),{
  verify:process.argv.includes('--verify'),rerun:process.argv.includes('--rerun')})
