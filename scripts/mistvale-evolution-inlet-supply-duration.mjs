// All 99 training maps, chronological within the frozen intervention
// list. Before joining a map's outcomes, freeze one pair of decisions for
// every affected seat. Never mix other seats of that map into training.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {root as windows,handoff} from './mistvale-evolution-inlet-supply-window.mjs'
import {root as paths,load} from './mistvale-evolution-inlet-supply-paths.mjs'
import {variants,dispatch,schedule} from './mistvale-evolution-inlet-supply-turn.mjs'
import {fit,choosePlayer,chooseSearch,summary} from './mistvale-evolution-inlet-supply-timing.mjs'

const revision=version([...sources('mistvale-evolution-inlet-supply-duration.mjs')])
export const root=join(home,'supply-duration',revision)
export function batchPlan(){
  const w=get(windows,'plan'),a=get(paths,'plan'),b=get(paths,'summary')
  assert.deepEqual([w.split,w.engine,w.opponent,a.source,a.split,b.spec,b.pages.length],
    ['search',environment(),opponent,digest(w),'search',digest(a),w.jobs.length])
  const groups=[...Map.groupBy(w.jobs.map((t,j)=>({...t,n:j+1})),t=>t.i).values()]
  assert.deepEqual([groups.length,w.jobs.length],[99,168])
  assert.deepEqual(groups.flat().map(t=>t.n),w.jobs.map((_,i)=>i+1))
  const spec={revision,split:'search',windows:digest(w),paths:digest(b),groups,warmup:18}
  return {spec,b}
}
function prepare({n,...job},b,model){
  const page=get(paths,'path-'+n),{map,ref}=load(job)
  assert.deepEqual([digest(page),page.job,page.link,page.path[0].round],[b.pages[n-1],job,ref.link,6])
  const {i,seat,arm}=job,long=terminal(ref.one.data,seat)
  const state={i,seat,arm,x:page.path[0].x,players:map.players}
  const player=choosePlayer(model,state),order=chooseSearch(model,state,long.win)
  const pick={...state,n,player,retry:order[0],order,prior:ref.link}
  return {pick,map,ref,path:page.path,long}
}
export function allocate(path,order){
  const byRound=new Map([[6,'single'],[null,'long']]),choices={}
  for(const mode of [...new Set([...order,...variants])]){
    if(!variants.includes(mode))continue
    const plan=schedule(path,mode)
    if(!byRound.has(plan.round))byRound.set(plan.round,mode)
    choices[mode]={...plan,source:byRound.get(plan.round)}
  }
  return choices
}
function play(M,mask,task,key,verify,again,receipt){
  const {pick,map,ref,path,long}=task,{seat,arm,n,order}=pick
  const w=receipt.row,source=join(windows,'job-'+n)
  const p=get(source,'plan')
  assert.deepEqual([digest(p),p.chain,p.ref,p.job,receipt.row.results.long],
    [receipt.key,receipt.chain,ref.link,get(windows,'plan').jobs[n-1],long])
  const results={long},links={long:ref.link}
  for(const k of ['single','adaptive']){
    const {one,link}=verified(source,receipt.key,map,seat,k)
    const signal=handoff(ref.one,one,seat,k)
    assert.deepEqual([link,terminal(one.data,seat),signal],[w.links[k],w.results[k],w.stop[k]])
    results[k]=w.results[k];links[k]=link
  }
  assert.equal(w.stop.single.round,6)
  const choices=allocate(path,order),played=[],dir=join(root,'job-'+n)
  for(const [mode,t] of Object.entries(choices)){
    if(t.source===mode){
      const drive=dispatch(arm,mode)
      const {one,link}=runOne(M,mask,map,seat,mode,dir,key,drive,verify,again)
      const cut=handoff(ref.one,one,seat,mode)
      assert.deepEqual([cut.round??null,cut.reason],[t.round,t.stop??'complete'])
      const seen=one.observations.filter(e=>e.value.stage==='handoff')
      assert.deepEqual(seen.map(e=>[e.offset,e.value.round,e.value.x]),
        path.filter(e=>!t.round||e.round<=t.round).map(e=>[e.offset,e.round,e.x]))
      results[mode]=terminal(one.data,seat)
      links[mode]=link
      if(!verify&&!again&&improves(long,results[mode]))
        assert.equal(runOne(M,mask,map,seat,mode,dir,key,drive,true,true).link,link)
      played.push(mode)
    }else{
      results[mode]=results[t.source]
      links[mode]=links[t.source]
    }
  }
  const samples=indexSeat(Object.entries(results).map(([label,y])=>({label,y,link:links[label],
    stream:label==='long'?'grid':label==='adaptive'||label==='single'?'supply-window':'supply-duration',page:n})))
  return {...pick,choices,played,results,links,samples}
}
export async function run(limit,verify,again){
  const {spec,b}=batchPlan()
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=spec.groups.length)
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    save(root,'plan',spec,verify)
    console.log(root)
    const rows=[],terrains=new Set()
    let chain=digest(spec),prior=spec.windows
    for(let index=1;index<=limit;index++){
      const name='map-'+index,check=verify||existsSync(join(root,name+'.json'))
      const model=fit(rows),tasks=spec.groups[index-1].map(t=>prepare(t,b,model))
      const terrain=tasks[0].map.terrain
      assert.ok(!terrains.has(terrain));terrains.add(terrain)
      const ticket={chain,index,model,picks:tasks.map(t=>t.pick)},key=digest(ticket)
      save(root,'ticket-'+index,ticket,check)
      const group=[]
      for(const task of tasks){
        const visit='visit-'+task.pick.n
        while(!existsSync(join(windows,visit+'.json'))){
          if(check||!alive(windows))throw Error('Missing control '+visit)
          await wait(15000)
        }
        const receipt=get(windows,visit)
        assert.equal(receipt.chain,prior)
        prior=digest(receipt)
        group.push(play(M,mask,task,key,check,again,receipt))
      }
      rows.push(...group)
      const page={chain,key,index,prior,group}
      save(root,name,page,check)
      chain=digest(page)
      if(!check||index===limit)console.log(JSON.stringify({index,chain,...summary(rows)}))
    }
    if(limit===spec.groups.length){
      const later=rows.slice(spec.groups.slice(0,spec.warmup).flat().length)
      save(root,'summary',{chain,all:summary(rows),afterWarmup:summary(later),next:fit(rows)},verify)
    }
  }finally{mask.close();undo();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??99),process.argv.includes('--verify'),process.argv.includes('--again'))
