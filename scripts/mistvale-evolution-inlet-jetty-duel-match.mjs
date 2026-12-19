// SEARCH replay handoff. Run the first three turns once per seat, then
// branch at the start of turn four. Independently run the combined policy
// from the initial game, even when its result is a loss.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {sources,native} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {get,save,home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {session} from './mistvale-evolution-inlet-ferry-game.mjs'
import {original} from './mistvale-evolution-inlet-jetty-source.mjs'
import {setup as census} from './mistvale-evolution-inlet-jetty-sprint.mjs'
import {duel,branch,route} from './mistvale-evolution-inlet-jetty-duel.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const revision=version([...sources('mistvale-evolution-inlet-jetty-duel-match.mjs')])
export const root=join(home,'jetty-duel-match',revision)
const eq=assert.deepEqual
export function setup(){
  const {plan:p,key:source}=census()
  const pilot=p.tasks.slice(0,5)
  const remaining=p.tasks.filter(t=>!pilot.some(r=>r.i===t.i))
  const tasks=pilot.concat(remaining,p.tasks.filter(t=>pilot.some(r=>r.i===t.i&&r.seat!==t.seat)))
  eq([tasks.length,new Set(tasks.map(t=>t.i+'/'+t.seat)).size,remaining.length],[72,72,62])
  const plan={revision,opponent,engine:environment(),source,split:'search',tasks,maps:p.maps,
    choices:p.maps.map(m=>[m.i,route(m.config)]),arms:['base','west','ring','refuge','duel'],
    protocol:'R4 snapshots. Re-execute combined player from start. First five seats are post hoc. Omit both seats on their maps from otherMaps. No map-based or run-based selection.'}
  return {plan,key:digest(plan)}
}
function play(M,mask,plan,key,j,mode){
  const ref=plan.tasks[j],{i,seat,empty}=ref,map=plan.maps.find(t=>t.i===i),choice=route(map.config)
  eq(plan.choices.find(t=>t[0]===i),[i,choice])
  const {t,saved}=original(map,ref),base=saved.one.data
  const offset=base.trace.findIndex(([k,r])=>k===seat&&r===4)
  const results={base:t.results.base},routes={base:'base'},branches={}
  if(offset>=0){
    const fork=session(M,mask,{map,base,link:saved.link},seat,[4],root,key,mode)
    try{
      for(const k of ['west','ring','refuge']){
        const a=fork.branch(k,{start:4},branch(k),false)
        eq([a.offset,a.b],[offset,results.base])
        results[k]=a.y;routes[k]=k;branches[k]=a
      }
    }finally{fork.close()}
  }else for(const k of ['west','ring','refuge']){results[k]=results.base;routes[k]='base'}
  const full=runOne(M,mask,map,seat,'duel',root,key,duel,mode!=='run',mode==='verify')
  const d=full.one.data
  eq([d.combat,d.repairs,terminal(d,seat)],[base.combat,[],results[choice]])
  eq(digest(d.trace.slice(0,offset<0?base.trace.length:offset)),digest(base.trace.slice(0,offset<0?base.trace.length:offset)))
  for(const t of full.one.orders[seat])eq(d.trace[t.offset],[seat,t.round,t.action])
  routes.duel=routes[choice];results.duel=results[choice]
  const r={j,i,seat,players:2,terrain:map.terrain,empty,offset,branches,results,routes,link:full.link}
  save(root,'seat-'+j,r,mode!=='run')
  return r
}
export async function run(mode){
  const verify=mode!=='run'
  assert.ok(['run','verify','audit'].includes(mode))
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    console.log(root)
    const {plan,key}=setup(),rows=[]
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    for(let j=0;j<72;j++){
      if(!verify&&existsSync(join(root,'STOP')))return
      const r=play(M,mask,plan,key,j,mode)
      rows.push(r)
      console.log(j,r.i,r.seat,r.routes.duel,r.results.duel.win,r.results.duel.rounds)
      if(j===4)save(root,'pilot',{key,hash:digest(rows),wins:rows.filter(t=>t.results.duel.win).length},verify)
    }
    const other=rows.slice(5,67)
    eq(new Set(other.map(t=>t.i)).size,31)
    const summary={key,rows:digest(rows),otherMaps:report(other,plan.arms),diagnostic:report(rows,plan.arms)}
    save(root,'rows',rows,verify);save(root,'summary',summary,verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
