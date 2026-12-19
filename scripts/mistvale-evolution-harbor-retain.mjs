// Hold only a unit that is actually next to the commander at the beginning
// of the assault turn. Preserve supplies, commands and all other budgets.
import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {get,baseline} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {inspect} from './mistvale-evolution-harbor-hard-games.mjs'
import {revisit} from './mistvale-evolution-harbor-revisit-policy.mjs'
import {book as controls} from './mistvale-evolution-harbor-revisit-games.mjs'
import {id,home} from './mistvale-evolution-harbor-games.mjs'
const url=new URL(import.meta.url),revision=version([url.href,'mistvale-evolution-harbor-revisit-games.mjs'])
const tag='retain/'+revision,control='revisit-keep',names=['hold-line','hold-pair']
export function duty(M,b,medic){
  const near=b.friends.filter(t=>M.distance(t,b.lord)===1).sort((a,b)=>b.hp-a.hp)
  const shield=near.find(t=>['line','armor'].includes(M.formation(t)))
  const support=medic?near.find(t=>M.stats(t).heal>0&&t!==shield):null
  return [shield,support].filter(Boolean).map(t=>t.id)
}
export function restrict(v,ids){
  if(!ids.length)return v
  return {...v,units:v.units.map(t=>!t.side&&ids.includes(t.id)?{...t,mp:0,acted:true}:t)}
}
function probe(M,src,intent,q,arm){
  const log=[],repairs=[],assignments=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    const base=revisit(M,team,intent,q,e=>log.push(e))
    return checked(M,team,v=>{
      if(v.round<q.launch||v.round>q.launch+1)return base(v)
      const b=situation(M,v),ids=b?duty(M,b,arm===names[1]):[]
      assignments.push({round:v.round,ids})
      const driver=base(restrict(v,ids))
      return {next(live=v){return driver.next(restrict(live,ids))}}
    },e=>repairs.push(e))
  })
  return {data,log,repairs,assignments}
}
export function shape(M,proof,data,round){
  const seat=proof.row.seat
  let after=null
  scan({proof,base:{...data,win:data.result.winner===seat}},({round:r,view})=>{
    if(r!==round)return
    const b=situation(M,view)
    if(!b)return
    const adj=b.friends.filter(t=>M.distance(b.lord,t)===1)
    after={guard:adj.some(t=>['armor','line'].includes(M.formation(t))),heal:adj.some(t=>M.stats(t).heal>0)}
  },['end'])
  return {after,alive:data.result.outAt[seat]??data.result.rounds,win:data.result.winner===seat,
    wind:data.trace.filter(([k,r,a])=>k===seat&&r===round&&a.kind==='use'&&a.item==='tailwind').length}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,dir,key,arm,choice,compare,link:anchor,verify})=>{
    const src=fetch(t),old=baseline(t,src).data,{q}=choice
    const {i,index,players,terrain,seat}=t
    const name=i+'-'+seat+'.json.gz',file=join(dir,arm,name)
    const base=packed(join(compare,control,name))
    assert.equal(anchor,base.link)
    assert.equal(anchor,digest([base.request,base.game]))
    const request=digest([key,t,src.proof,src.env.config.policy,choice,arm,anchor])
    const run=()=>probe(M,src,intent,q,arm)
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=run()
      inspect(t,old,game,q)
      compress(file,{game,request,link:digest([request,game])})
    }
    const {game,link,request:w}=packed(file)
    assert.equal(request,w)
    assert.equal(link,digest([request,game]))
    const {result:r,edits,first}=inspect(t,old,game,q)
    const c=base.game.data,x=game.data
    const pivot=c.trace.findIndex(([s,r])=>s===seat&&r===q.launch)
    if(pivot<0)assert.deepEqual(x.trace,c.trace)
    else assert.deepEqual(x.trace.slice(0,pivot),c.trace.slice(0,pivot))
    const diff=x.trace.findIndex((e,j)=>digest(e)!==digest(c.trace[j]??null))
    if(diff>=0){
      assert.ok(diff>=pivot)
      assert.equal(x.trace[diff][0],seat)
      assert.ok(x.trace[diff][1]>=q.launch)
    }
    if(r.win||game.repairs.length)assert.deepEqual(run(),game)
    const wins=r.win?[evidence(t,src.proof,arm,file,link,x,r)]:[]
    const measures={control:shape(M,src.proof,c,q.launch),new:shape(M,src.proof,x,q.launch)}
    return {i,index,players,terrain,seat,results:{base:t.source,[arm]:r},wins,
      trials:{[arm]:{link,repairs:game.repairs.length,first,choice,edits,diff,measures,assignments:game.assignments}}}
  })
}
export function stats(rows){
  return Object.fromEntries(names.map(arm=>{
    const trials=rows.map(t=>t.trials[arm])
    const m=trials.map(t=>t.measures),paired=m.filter(t=>t.control.after&&t.new.after)
    const both=f=>['control','new'].map(k=>paired.filter(t=>f(t[k])).length)
    return [arm,{wins:rows.filter(t=>t.results[arm].win).map(id),
      changed:trials.filter(t=>t.diff>=0).length,repairs:trials.reduce((s,t)=>s+t.repairs,0),
      paired:paired.length,guard:both(t=>t.after.guard),heal:both(t=>t.after.heal),wind:both(t=>t.wind),
      longer:m.filter(t=>t.control.alive<t.new.alive).length,shorter:m.filter(t=>t.control.alive>t.new.alive).length}]
  }))
}
function setup(){
  const c=controls()
  const plan={revision,source:c.key,hash:c.summary.hash,control,names,rounds:2}
  const key=digest(plan),dir=join(home,'retain',key)
  return {key,dir,plan,c}
}
export function book(){
  const {key,dir,plan,c}=setup(),summary=get(dir,'summary'),rows=get(dir,'rows')
  assert.deepEqual([get(dir,'plan'),summary.key,summary.hash,summary.stats,rows.map(id)],
    [plan,key,digest(rows),stats(rows),c.rows.map(id)])
  return {key,dir,plan,summary,rows}
}
export async function run(verify=false){
  const {key,dir,plan,c}=setup(),closed=verify||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=c.selected.flatMap(({t},j)=>names.map(arm=>{
      const {choice,link}=c.rows[j].trials[control]
      return {t,dir,key,arm,choice,link,compare:c.dir,verify:closed}
    }))
    console.log(JSON.stringify({key,n:jobs.length}))
    const parts=await batch(url,tag,jobs,null,Number(process.env.HARBOR_WORKERS||3))
    const rows=[...Map.groupBy(parts,id).values()].map(([a,b])=>{
      assert.deepEqual(a.results.base,b.results.base)
      return {...a,results:{...a.results,...b.results},trials:{...a.trials,...b.trials},wins:[...a.wins,...b.wins]}
    })
    assert.deepEqual(rows.map(id),c.rows.map(id))
    const summary={key,hash:digest(rows),stats:stats(rows)}
    for(const [k,v] of Object.entries({rows,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
