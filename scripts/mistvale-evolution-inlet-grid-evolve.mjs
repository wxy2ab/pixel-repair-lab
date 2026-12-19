// Learn both models only from previously closed, fully paired panels.
// Predict before accessing this seat's unplayed results. Score substitutions
// using deterministic full trajectories checked against the common prefix.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {start} from './mistvale-evolution-inlet-resume.mjs'
import {root as gridRoot,readStage,audit,parent,alive} from './mistvale-evolution-inlet-grid.mjs'
import {extract} from './mistvale-evolution-inlet-grid-snap.mjs'
import {windowFor} from './mistvale-evolution-inlet-grid-view.mjs'
import {defaultArm,path} from './mistvale-evolution-inlet-grid-player.mjs'
import {fit,searchModel,propose} from './mistvale-evolution-inlet-grid-fit.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'

const revision=version([...sources('mistvale-evolution-inlet-grid-evolve.mjs')])
export const root=join(home,'paired',revision)
const count=(a,f)=>a.filter(f).length
export function pair(search,context,read){
  const baseline=read(context.active)
  const first=propose(search,context,baseline)
  const result=read(first.arm)
  const second=propose(search,context,baseline,{arm:first.arm,result})
  assert.equal(new Set([context.active,first.arm,second.arm]).size,3)
  return [first.arm,second.arm]
}
function gain(t,active,arms){
  const base=t.results[active],xs=arms.map(a=>t.results[a])
  const hits=xs.map(r=>improves(base,r))
  return {first:hits[0],either:hits.some(Boolean),rescued:!base.win&&hits.some(Boolean),
    better:base.win&&hits.some(Boolean),win:base.win||xs.some(r=>r.win),
    repeated:new Set([base.hash,...xs.map(r=>r.hash)]).size<3}
}
export function decide(m,search,old,t){
  const {index,group,windows,results}=t
  assert.deepEqual([m.index,search.index],[index,index])
  const [w]=windowFor(group),x=windows[w]?.x
  const candidate=path(m,group,windows),prior=old.active,ray=defaultArm(group)
  const route=active=>pair(search,{group,active,gate:old.gate,x},a=>results[a])
  const original=old.routes.slice(0,2)
  const ranked=route(prior),adaptive=candidate===prior?ranked:route(candidate)
  return {i:t.i,seat:t.seat,players:t.players,index,group,prior,ray,candidate,original,ranked,adaptive,
    control:gain(t,prior,original),search:gain(t,prior,ranked),combined:gain(t,candidate,adaptive),
    results:{base:results.base,ray:results[ray],player:results[prior],candidate:results[candidate]}}
}
export function summarize(rows){
  const policy=report(rows,['base','ray','player','candidate'])
  const search={}
  for(const k of ['control','search','combined'])
    search[k]=Object.fromEntries(Object.keys(rows[0][k]).map(f=>[f,count(rows,t=>t[k][f])]))
  const extra=count(rows,t=>t.search.either&&!t.control.either)
  const missed=count(rows,t=>!t.search.either&&t.control.either)
  return {hash:digest(rows),seats:rows.length,policy,search,extra,missed}
}
export function models(history,index){
  return {...fit(history,index),search:searchModel(history,index)}
}
export async function evolve(through,mode){
  assert.ok(Number.isSafeInteger(through)&&through>=184&&through<=210)
  assert.ok(['verify','run','status','follow'].includes(mode))
  const status=mode==='status',verify=mode==='verify'
  const release=verify||status?()=>{}:lock(root)
  const run=start(),history=[],all=[]
  assert.equal(run.series,parent)
  let M,mask,undo
  try{
    let previous=parent,chain=revision,heads=models(history,184)
    console.log(JSON.stringify({revision,mode,through}))
    for(let index=184;index<=through;index++){
      const file='batch-'+index,closed=existsSync(join(root,file+'.json')),src=join(gridRoot,file+'.json')
      if(status&&!closed)break
      while(mode==='follow'&&!existsSync(src)&&alive(gridRoot))await wait(20000)
      if(!existsSync(src)&&mode==='follow')break
      const input=readStage(run,index,previous),{plan,grid,rows:original}=input
      previous=input.previous
      const stamp=get(gridRoot,file),rows=get(input.dir,'rows')
      assert.deepEqual([get(input.dir,'plan'),audit(input,rows)],[plan,stamp])
      const spec={revision,parent,index,grid,stamp,chain,split:'search',heads:digest(heads)}
      const key=digest(spec),dir=join(root,String(index),key),pinned=verify||closed||status
      write(dir,'plan',spec,pinned)
      write(dir,'models',heads,pinned)
      let positions
      if(closed&&!verify)positions=get(dir,'positions')
      else{
        if(!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
        positions=extract(M,mask,input,rows)
        write(dir,'positions',positions,pinned)
      }
      assert.deepEqual(positions.map(t=>[t.i,t.seat]),rows.map(t=>[t.i,t.seat]))
      const joined=rows.map((t,j)=>({...t,windows:positions[j].windows}))
      const picks=joined.map((t,j)=>decide(heads.model,heads.search,original[j],t))
      const s=summarize(picks)
      history.push(...joined)
      all.push(...picks)
      heads=models(history,index+1)
      const summary={key,index,positions:digest(positions),next:digest(heads),...s}
      write(dir,'rows',picks,pinned)
      write(dir,'next',heads,pinned)
      write(dir,'summary',summary,pinned)
      chain=digest(summary)
      write(root,file,{key,chain},pinned)
      console.log(JSON.stringify({index,key,changes:s.policy.all.pairs.candidateVsRay.changed,
        player:Object.values(s.policy.all.arms).map(v=>v.wins),tries:s.search,extra:s.extra,missed:s.missed}))
    }
    if(all.length){
      const s=summarize(all)
      if(through===210&&history.at(-1).index===210&&!status)write(root,'summary',{chain,...s},verify)
      console.log(JSON.stringify({through:history.at(-1).index,seats:s.seats,arms:s.policy.all.arms,tries:s.search}))
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await evolve(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
