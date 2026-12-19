// R5 transfer into actual Shoal games. Use two deterministic learners
// so the relative speeds of independent producers cannot change training.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,home,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime,release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {read} from './mistvale-evolution-inlet-lance-harbor-data.mjs'
import {frozenPolicy,rowsOf,root as weak} from './mistvale-evolution-inlet-lance-harbor-eval.mjs'
import {menu,eligible} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {decide} from './mistvale-evolution-inlet-lance-harbor-effect.mjs'
import {init,exportPlayer,predict,teach} from './mistvale-evolution-inlet-lance-harbor-fit.mjs'
import {entries} from './mistvale-evolution-inlet-lance-harbor-policy.mjs'
import {create,options,rank,feedback,replay,complete} from './mistvale-evolution-inlet-lance-harbor-optimizer.mjs'
import {ready,lanes,collect} from './mistvale-evolution-inlet-lance-harbor-strong-samples.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-harbor-strong.mjs')].sort())
export const root=join(home,'lance-harbor-strong',revision)
const methods=['prior','live','trained']
export function prior(){
  const frozen=frozenPolicy(),seen=new Set()
  const pages=read(9).map((p,i)=>({...p,...rowsOf(p,i)}))
  const player=init(pages.filter(t=>t.group==='train').flatMap(t=>t.rows))
  const search=create(frozen.shared)
  for(const {tag,rows,group,labels} of pages){
    const commit=get(weak,'commit-'+tag),ys=labels()
    eq(digest(commit),get(weak,tag).commit)
    for(const [k,t] of rows.entries()){
      seen.add(t.terrain)
      teach(player,t,ys[k],group==='train'?null:commit.plans[k].routes)
      if(!eligible(t.view)||!t.x)continue
      const y=ys[k]
      feedback(search,options(search,t),y[t.view.incumbent],y,null,.24/t.view.c.n)
    }
  }
  eq(seen.size,864)
  eq(digest(exportPlayer(player)),digest(frozen))
  return {frozen,seen,state:{player,search}}
}
export function chooseAll(state,frozen,seats){
  const policy=exportPlayer(state.player)
  return seats.map(t=>{
    const {view,x,seat,live,original}=t
    const {routes,scores}=predict(policy,t)
    eq(routes.auto,decide(policy,view,x))
    routes.frozen=decide(frozen,view,x)
    scores.prior=predict(frozen,t).scores.board
    const choices=options(state.search,t)
    return {seat,live,original,features:digest([view,x]),routes,scores,choices}
  })
}
export function compare(rows){
  const play={},search={}
  let exposed=0,added=0,explore=0
  for(const {live,routes,ys,arms,runs,pick} of rows){
    if(!live)continue
    exposed++
    added+=Object.values(arms).filter(t=>t.added).length
    explore+=+pick.explore
    const b=ys[routes.keep]
    for(const [k,a] of Object.entries(routes)){
      const y=ys[a],q=play[k]??={wins:0,rescue:0,lost:0,timeouts:0,changes:0}
      q.wins+=+y.win;q.rescue+=+(!b.win&&y.win);q.lost+=+(b.win&&!y.win)
      q.timeouts+=+y.timeout;q.changes+=+(a!==routes.keep)
    }
    for(const [k,r] of Object.entries(runs)){
      const q=search[k]??={hit:0,rescue:0,polish:0,twice:0,completed:0,spent:0,cap:0}
      for(const f of Object.keys(q))q[f]+=r[f]
    }
  }
  return {trained:rows.length,exposed,added,explore,play,search}
}
function laneState(lane,args,verify){
  const {state,frozen,seen}=args,d=join(root,lane.name)
  const upstream=get(lane.d,'plan')
  eq([upstream.split,upstream.release,upstream.engine],['search',release,environment()])
  const initial=digest(state),plan={revision,split:'search',lane:lane.name,upstream:digest(upstream),
    prior:digest(frozen),initial,first:lane.start,end:lane.end,
    protocol:'Commit every seat before alternatives. Train after whole map. Two parent lengths maximum per search method. Stop after two alternatives. Public player never knows a result.'}
  save(d,'plan',plan,verify)
  return {...lane,output:d,seen:new Set(seen),state:structuredClone(state),hash:initial,chain:digest(plan),rows:[],at:lane.start}
}
function step(rt,lane,frozen,verify){
  const {at:i,output:d,state,chain,hash:before}=lane,tag='closed-'+i
  const sealed=existsSync(join(d,tag+'.json')),check=verify||sealed
  const {j,stamp,terrain,seats}=collect(rt,lane,i)
  assert.ok(!lane.seen.has(terrain));lane.seen.add(terrain)
  const out=join(d,'map-'+j)
  let record=null
  if(seats.length){
    const plans=chooseAll(state,frozen,seats)
    const commit={i,j,chain,stamp,terrain,before,plans}
    save(out,'commit',commit,check)
    const picks=plans.map(({choices,scores},k)=>rank(state.search,choices,scores,seats[k].parent))
    const ticket={commit:digest(commit),picks,parents:seats.map(t=>t.parent)}
    save(out,'ticket',ticket,check)
    const key=digest(ticket)
    const rows=seats.map((t,k)=>{
      const {seat,live,view:{incumbent:b}}=t,{routes}=plans[k],pick=picks[k]
      const lead=pick.trained,queue=[b,lead,menu.find(a=>a!==b&&a!==lead)]
      const arms=entries(queue,a=>t.outcome(a,out,key,check))
      const ys=entries(menu,a=>arms[a].y)
      complete(ys)
      eq(ys[b],t.parent)
      const runs=entries(methods,m=>replay(b,ys,pick[m],ys[b].actions*2))
      return {j,seat,live,routes,arms,ys,runs,pick}
    })
    save(out,'rows',rows,check)
    for(const [k,t] of seats.entries()){
      const {ys,routes,pick}=rows[k]
      teach(state.player,t,ys,t.live?routes:null,5)
      if(t.live)feedback(state.search,plans[k].choices,t.parent,ys,pick)
    }
    lane.rows.push(...rows)
    lane.hash=digest(state)
    const model={player:exportPlayer(state.player),search:state.search}
    save(out,'model',model,check)
    record={key,rows:digest(rows),model:digest(model)}
  }
  const total=compare(lane.rows)
  const seal={i,j,chain,stamp,terrain,record,after:lane.hash,total}
  save(d,tag,seal,check)
  lane.at++;lane.chain=digest(seal)
  if(lane.at===lane.end)save(d,'summary',{chain:lane.chain,total},check)
  if(!sealed)console.log(lane.name,i,j,total.trained,total.exposed,total.added,total.search.trained?.hit??0)
}
export async function run(mode,ends){
  const verify=mode==='--verify'
  assert.ok(['--run','--follow','--verify'].includes(mode))
  assert.ok(ends.length===2&&ends.every((v,k)=>Number.isSafeInteger(v)&&v>=lanes[k].start&&v<=lanes[k].end))
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    console.log(root)
    const args=prior()
    const tasks=lanes.map((lane,k)=>({...laneState(lane,args,verify),until:ends[k]}))
    rt=runtime()
    while(tasks.some(t=>t.at<t.until)){
      let changed=false
      for(const t of tasks){
        if(!verify&&existsSync(join(root,'STOP')))return
        if(t.at===t.until)continue
        if(!ready(t,t.at)){
          assert.ok(mode==='--follow'&&!existsSync(join(t.output,'closed-'+t.at+'.json')))
          continue
        }
        step(rt,t,args.frozen,verify)
        changed=true
      }
      if(!changed)await wait(20000)
    }
    for(const t of tasks)console.log(t.name,t.at,t.chain,JSON.stringify(compare(t.rows)))
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const [mode,to='96',until='360']=process.argv.slice(2)
  await run(mode,[+to,+until])
}
