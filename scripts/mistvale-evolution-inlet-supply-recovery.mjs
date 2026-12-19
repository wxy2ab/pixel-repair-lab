import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as duration,batchPlan,allocate} from './mistvale-evolution-inlet-supply-duration.mjs'
import {root as paths,load} from './mistvale-evolution-inlet-supply-paths.mjs'
import {fit,choosePlayer,chooseSearch} from './mistvale-evolution-inlet-supply-timing.mjs'
import {firstChoice,nextChoice,evaluate,safeguard,summarize} from './mistvale-evolution-inlet-supply-retry.mjs'

const revision=version([...sources('mistvale-evolution-inlet-supply-recovery.mjs')])
export const root=join(home,'supply-recovery',revision)
function prepare(job,b,history,model,gate){
  const {n,i,seat,arm}=job,p=get(paths,'path-'+n)
  assert.deepEqual([digest(p),{...p.job,n}],[b.pages[n-1],job])
  const {map,ref}=load(p.job)
  assert.equal(ref.link,p.link)
  const visible={x:p.path[0].x,players:map.players,arm}
  const player=choosePlayer(model,visible)
  const guarded=gate.use?player:'long'
  const long=terminal(ref.one.data,seat),won=long.win
  const order=chooseSearch(model,visible,won)
  const choices=allocate(p.path,order)
  const cuts={single:6,cover:choices.cover.round,reserve:choices.reserve.round}
  const state={n,i,seat,...visible,won,long,order,cuts,player,guarded}
  return {...state,...firstChoice(state,history)}
}
function compare(state,row,past){
  const {n,i,seat,arm,player,order,long,unique,evidence}=state
  assert.deepEqual([row.n,row.i,row.seat,row.arm,row.player,row.order,row.results.long,row.x,row.players],
    [n,i,seat,arm,player,order,long,state.x,state.players])
  const {results}=row
  for(const k of ['cover','reserve']){
    assert.equal(state.cuts[k],row.choices[k].round)
    if(state.cuts[k]===null)assert.deepEqual(results[k],long)
    if(state.cuts[k]===6)assert.deepEqual(results[k],results.single)
  }
  if(state.cuts.cover===state.cuts.reserve)assert.deepEqual(results.cover,results.reserve)
  const k=evidence[0]?.k
  const second=nextChoice(state,evidence,k?{k,y:results[k]}:null,past)
  const learned=evaluate(long,results,k?[k,...second.map(t=>t.k)]:[])
  return {...state,second,learned,results,prior:evaluate(long,results,order),pruned:evaluate(long,results,unique)}
}
async function awaitSource(name,verify){
  while(!existsSync(join(duration,name+'.json'))){
    if(verify||!alive(duration))throw Error('Missing duration page '+name)
    await wait(15000)
  }
}
export async function run(limit,verify){
  const {spec,b}=batchPlan()
  assert.deepEqual(get(duration,'plan'),spec)
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=spec.groups.length)
  const release=verify?()=>{}:lock(root)
  try{
    const exists=existsSync(join(root,'plan.json'))
    const names=new Set(readdirSync(duration))
    let observed=0
    while(names.has('map-'+(observed+1)+'.json'))observed++
    // Also exclude the currently running map from the later report.
    const warmup=exists?get(root,'plan').warmup:Math.min(spec.groups.length,observed+1)
    const plan={revision,split:'search',usage:'offline comparison only',input:digest(spec),warmup}
    save(root,'plan',plan,exists||verify)
    console.log(root,warmup)
    let chain=digest(plan),source=plan.input
    const past=[],later=[]
    for(let index=1;index<=limit;index++){
      const name='map-'+index,check=verify||existsSync(join(root,name+'.json'))
      const gate=safeguard(past),model=fit(past)
      const picks=spec.groups[index-1].map(job=>prepare(job,b,past,model,gate))
      const ticket={chain,source,index,gate,picks}
      save(root,'ticket-'+index,ticket,check)
      await awaitSource(name,check)
      const parent=get(duration,name),ref=get(duration,'ticket-'+index)
      assert.deepEqual([parent.chain,parent.index,parent.key,ref.chain,ref.model,parent.group.length],
        [source,index,digest(ref),source,model,picks.length])
      const rows=picks.map((pick,j)=>compare(pick,parent.group[j],past))
      const page={chain,key:digest(ticket),index,source:digest(parent),rows}
      save(root,name,page,check)
      past.push(...rows)
      if(index>warmup)later.push(...rows)
      chain=digest(page);source=page.source
      if(index===warmup||index===limit||!check&&index>warmup)
        console.log(JSON.stringify({index,chain,gate,all:summarize(past),later:summarize(later)}))
    }
    if(limit===spec.groups.length)save(root,'summary',{chain,all:summarize(past),later:summarize(later)},verify)
  }finally{release()}
}
if(import.meta.main)await run(Number(process.argv[2]??99),process.argv.includes('--verify'))
