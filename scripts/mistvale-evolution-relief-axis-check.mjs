// Training only. Check the original and public custom turn prefixes on
// the archived live views. On any divergence, rerun all seats from turn
// one. No archived command or retrospective target enters a controller.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {existsSync} from 'node:fs'
import {join,relative} from 'node:path'
import {read,digest,fingerprint} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {setup as original} from './mistvale-evolution-relief-adjust.mjs'
import {axis} from './mistvale-evolution-relief-axis.mjs'
import {budget} from './mistvale-evolution-relief-budget.mjs'
import {publicAxis,publicBudget} from './mistvale-evolution-relief-public.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'

const rev=version([import.meta.url,...['relief-public','relief-axis','relief-adjust','relief-compare',
  'relief-muster','relief-budget','relief-mask','relief-watch','maneuver-stage','maneuver-intent',
  'outrider-column','outrider-wing','council-games','beacon-orders','rendezvous-play','rendezvous-sight',
  'known-forts','fork-play','adaptive-driver'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const priorKey='dc6594e199da63abb63930c2e26dbd529ea62e5bcb2325d428a9ae77f0730502'
const home=join(root,'training/mistvale/evolution/relief/axis-check')
const get=(p,k)=>read(join(p,k+'.json'))
const name=id=>id.replace('/','-')
const path=p=>relative(root,p).replaceAll('\\','/')
export const arms=['flank','pressure','budget']
export function setup(){
  const prior=original(),folder=join(prior.dir,'compare',priorKey)
  const meta=get(folder,'24/summary'),rows=get(folder,'24/attempts'),plan=get(folder,'plan')
  const parentSeal=get(prior.dir,'33/summary')
  assert.equal(digest(plan),priorKey)
  assert.equal(meta.key,priorKey)
  assert.equal(digest(rows),meta.hash)
  assert.equal(plan.source,digest(parentSeal))
  assert.equal(parentSeal.key,digest(prior.plan))
  const fit=frozen()
  assert.equal(plan.model,fit.seal.key)
  assert.deepEqual(prior.model,fit.model.x)
  assert.equal(rows.length,51)
  assert.equal(new Set(rows.map(t=>t.terrain)).size,24)
  assert.ok(rows.every(t=>!fit.plan.terrains.includes(t.terrain)))
  const jobs=rows.map(t=>{
    const job=prior.rows.find(a=>a.i+'/'+a.seat===t.id)
    assert.equal(t.terrain,job.terrain)
    assert.ok(t.players===job.players&&job.players>2)
    return {id:t.id,t,job}
  })
  const spec={rev,engine:fingerprint(),priorKey,parent:parentSeal.key,source:digest(meta),arms,model:fit.seal.key,
    tasks:rows.map(({id,terrain})=>[id,terrain]),split:'search',rival:'v1312',
    protocol:'retain clear games, compare custom commands and handoff points in fog, rerun on any difference'}
  const key=digest(spec),dir=join(home,key)
  return {key,dir,spec,jobs,model:fit.model.x,folder,base:prior.dir,getSource:input()}
}
function driver(M,team,model,k,log,repair,fixed){
  const start=k==='budget'?(fixed?publicBudget:budget)(M,team,model,{intent:true},log):
    (fixed?publicAxis:axis)(M,team,model,k,log)
  return checked(M,team,start,repair)
}
export function simulate(M,source,model,k){
  const log=[],repairs=[]
  const data=match(M,source.proof,ctx=>driver(M,parent(ctx,source.env.config.policy),model,k,log,t=>repairs.push(t),true))
  return {data,log,repairs}
}
export function probe(M,model,k,fixed){
  // The sentinel only signals that Shared has taken over. Its end order
  // is never applied, compared as a command, or returned to a game.
  let handed=false,turn,offset
  const log=[],events=[],history=[]
  const team={notify:e=>events.push({offset,...e}),fallback:()=>{
    handed=true
    return {next:()=>({kind:'end'})}
  }}
  const start=driver(M,team,model,k,log,()=>{},fixed)
  return {log,events,history,step(v,first,j){
    offset=j
    if(first){handed=false;turn=start(v)}
    if(handed&&!first)return null
    const a=turn.next(v)
    const item={offset:j,round:v.round,action:handed?null:a}
    history.push(item)
    return item
  }}
}
function replay(M,proof,game,probes=[]){
  const {row:{config,seat,terrain}}=proof,{data}=game
  assert.equal(data.terrain,terrain)
  const g=open(config),shots=[],turns=[]
  const view=()=>{const v=g.view();v.config.seed=0;return v}
  let orphan=false,first=true,change=null
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),terrain)
    for(const [j,[actor,round,a]] of data.trace.entries()){
      assert.equal(g.side,actor);assert.equal(g.s.round,round)
      if(first)turns.push({actor,round,offset:j})
      if(!orphan&&!g.s.units.some(u=>u.side===0&&u.type==='leader')){
        orphan=true;g.remnantTurns[actor]++
      }
      if(!orphan&&actor===seat&&probes.length){
        const prev=probes[0].step(view(),first,j)
        if(prev?.action)assert.deepEqual(prev.action,a)
        if(!change){
          const next=probes[1].step(view(),first,j)
          if(!isDeepStrictEqual(prev,next))change={offset:j,round,old:prev,now:next}
        }
      }
      if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'){
        const victim=g.s.units.find(u=>u.id===a.target)
        assert.ok(victim?.side>0)
        shots.push({offset:j,round,actor,from:{id:a.id},target:victim.id,leader:victim.type==='leader',
          defender:(actor+victim.side)%config.sides})
      }
      assert.ok(g.act(a))
      first=actor!==g.side||a.kind==='end'
      if(first)orphan=false
    }
    assert.notEqual(g.s.phase,'playing')
    assert.deepEqual(g.result(),data.result)
    if(probes.length){
      const [a,b]=probes
      assert.deepEqual(a.events,data.events)
      assert.deepEqual(a.log,game.log)
      if(!change){
        assert.deepEqual(a.history,b.history)
        assert.deepEqual(a.events,b.events)
        assert.deepEqual(a.log,b.log)
      }
    }
    return {turns,shots,change}
  }finally{g.dispose()}
}
function sourceOf(db,id,k){
  const item=db.jobs.find(t=>t.id===id)
  assert.ok(item&&arms.includes(k))
  const {job,t}=item,src=db.getSource(job),{proof,env}=src,{row}=proof
  assert.deepEqual([row.i,row.seat,row.terrain,row.rival,row.split,row.config.races.length,row.config.victory],
    [job.i,job.seat,job.terrain,'v1312','search',job.players,'leaders'])
  const old=join(k==='budget'?db.base:db.folder,k,name(id)+'.json.gz')
  const {game,link,request}=packed(old)
  assert.equal(request,digest(k==='budget'?[db.spec.parent,k,proof,env.config.policy]:
    [priorKey,proof,env.config.policy,k]))
  assert.equal(link,t[k].link)
  assert.equal(link,digest([request,game]))
  assert.deepEqual(terminal(game.data,job.seat),t[k].score)
  assert.equal(game.data.terrain,job.terrain)
  const requestKey=digest([db.key,id,k,link,proof,env.config.policy])
  const out=join(db.dir,k),file=join(out,name(id)+'.json.gz')
  return {src,item,old,game,link,out,file,requestKey}
}
function stored(file,requestKey){
  const {game,request,link}=packed(file)
  assert.equal(request,requestKey)
  assert.equal(link,digest([request,game]))
  return {game,link}
}
export function load(db,id,k){
  const {item,old,game:previous,link,out,file,requestKey}=sourceOf(db,id,k)
  const report=get(out,name(id))
  assert.equal(report.request,requestKey)
  assert.equal(report.source,link)
  const result=report.change?stored(file,requestKey):{game:previous,link}
  assert.equal(report.path,path(report.change?file:old))
  assert.equal(result.link,report.link)
  assert.deepEqual(terminal(result.game.data,item.job.seat),report.score)
  return {game:result.game,report}
}
function inspect(M,db,id,k,verify){
  const {src,item,old,game:original,link,out,file,requestKey}=sourceOf(db,id,k)
  const {proof}=src,{seat,config}=proof.row
  const fog=config.fog!=='off'
  const probes=fog?[false,true].map(f=>probe(M,db.model,k,f)):[]
  const before=replay(M,proof,original,probes),change=before.change
  let result={game:original,link},observed=before
  if(change){
    const done=existsSync(file)
    if(!done){
      assert.ok(!verify)
      const game=simulate(M,src,db.model,k)
      compress(file,{request:requestKey,game,link:digest([requestKey,game])})
    }
    result=stored(file,requestKey)
    const {game}=result,j=change.offset
    assert.deepEqual(game.data.trace.slice(0,j),original.data.trace.slice(0,j))
    if(change.now?.action)assert.deepEqual(game.data.trace[j],[seat,change.round,change.now.action])
    observed=replay(M,proof,game)
    const changedWin=game.data.result.winner===seat||item.t[k].score.win
    if(changedWin&&(verify||!existsSync(join(out,name(id)+'.json'))))assert.deepEqual(simulate(M,src,db.model,k),game)
  }
  const {game}=result,score=terminal(game.data,seat)
  const checks=p=>({steps:p.history.length,handoffs:p.history.filter(t=>!t.action).length,hash:digest(p.history)})
  const report={request:requestKey,id,k,fog:config.fog,old:item.t[k].score,score,change,checks:probes.map(checks),
    source:link,path:path(change?file:old),link:result.link,shots:observed.shots,turns:observed.turns}
  write(out,name(id),report,verify)
  return report
}
export function run(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),release=verify?()=>{}:lock(db.dir)
  const M=runtime(),undo=installKnownForts(M)
  try{
    const locked=verify||existsSync(join(db.dir,'summary.json'))
    write(db.dir,'plan',db.spec,locked)
    const priority=['353/3','503/0']
    const tasks=db.jobs.flatMap(({id})=>arms.map(k=>({id,k,priority:k==='flank'&&priority.includes(id)?priority.indexOf(id):2})))
    const reports=[]
    console.log(JSON.stringify({dir:db.dir,total:tasks.length}))
    for(const {id,k} of tasks.sort((a,b)=>a.priority-b.priority)){
      const r=inspect(M,db,id,k,locked)
      reports.push(r)
      if(r.change||reports.length<=2||reports.length%6===0)
        console.log(JSON.stringify({n:reports.length,id,k,old:r.old.win,now:r.score.win,at:r.change?.offset??null}))
    }
    const index=reports.map(t=>({id:t.id,k:t.k,hash:digest(t)}))
    const changes=reports.filter(t=>t.change).map(t=>({id:t.id,k:t.k,at:t.change.offset,old:t.old,score:t.score}))
    const summary={key:db.key,hash:digest(index),n:reports.length,fog:reports.filter(t=>t.fog!=='off').length,
      changes,total:arms.map(k=>({k,old:reports.filter(t=>t.k===k&&t.old.win).length,won:reports.filter(t=>t.k===k&&t.score.win).length}))}
    write(db.dir,'index',index,locked)
    write(db.dir,'summary',summary,locked)
    console.log(JSON.stringify({key:db.key,n:summary.n,fog:summary.fog,changed:changes.length,total:summary.total}))
  }finally{undo();release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
