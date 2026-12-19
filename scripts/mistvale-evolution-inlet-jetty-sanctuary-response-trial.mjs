// Replay the five diagnosed same-turn knockouts under the exact rules
// and combat stream. Difficult SEARCH cases only. Never a promotion panel.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne,validate,opponent} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {response as shelter} from './mistvale-evolution-inlet-jetty-sanctuary-response.mjs'

const revision=version([...sources('mistvale-evolution-inlet-jetty-sanctuary-response-trial.mjs')])
const source=join(home,'jetty-wind-audit','d6489cb634b39f110b4beb959ab791ff9b8b1e787ba83a0ebd4f812681c5166c')
const archive=join(home,'variety','07bb9bea9c3973cd3d12dfb277e82bef8cc7b6458ba53d017a187b72ca11c1dc')
const eq=assert.deepEqual
export function setup(){
  const raw=get(source,'rows'),proof=get(source,'summary')
  eq([digest(raw),proof.split],[proof.hash,'historical SEARCH only'])
  const cases=raw.filter(r=>r.death?.round<=10).sort((a,b)=>a.i-b.i).map(t=>{
    const d=join(archive,String(t.i)),p=get(d,'plan'),{map}=p
    eq([p.split,map.config.victory,map.players],['search','leaders',2])
    eq(verified(d,digest(p),map,null,'base').link,t.link)
    return {map,seat:t.seat,link:t.link,hash:t.hash,key:digest(p)}
  })
  eq(cases.map(t=>t.map.i),[7608,7779,7818,7875,8301])
  validate(cases.map(t=>t.map),'search')
  const plan={revision,split:'search',opponent,engine:environment(),cases,arms:['ring','refuge'],
    diagnosis:digest(proof),purpose:'Post-hoc anti-burst test on five failed seats. No selection or promotion.'}
  const key=digest(plan),dir=join(home,'jetty-sanctuary-response',key)
  return {plan,key,dir}
}
export function run(mode){
  const verify=mode!=='run',rerun=mode==='rerun'
  assert.ok(['run','verify','rerun'].includes(mode))
  const {plan,key,dir}=setup(),rows=[]
  console.log(dir)
  save(dir,'plan',plan,verify)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    for(const {map,seat,key:prior,hash} of plan.cases){
      const {i}=map,d=join(archive,String(i)),ref=verified(d,prior,map,null,'base').one.data
      eq(ref.hash,hash)
      for(const arm of plan.arms){
        const {one,link,receipt}=runOne(M,mask,map,seat,arm,dir,key,shelter(arm),verify,rerun)
        const {data,observations}=one,y=terminal(data,seat),base=terminal(ref,seat)
        eq([receipt.hash,data.combat,data.repairs],[data.hash,ref.combat,[]])
        for(const {action,offset,round} of one.orders[seat])eq(data.trace[offset],[seat,round,action])
        const k=data.trace.findIndex((a,j)=>digest(a)!==digest(ref.trace[j]??null))
        const winds=data.trace.filter(([k,r,a])=>k!==seat&&a.kind==='use'&&a.item==='tailwind').map(t=>t[1])
        const row={i,seat,base,arm,y,link,k,winds,observations,orders:one.orders[seat]}
        save(dir,'case-'+i+'-'+arm,row,verify)
        console.log(i,arm,y.win,y.rounds,k,JSON.stringify(winds))
        rows.push(row)
      }
    }
    const summary={key,n:rows.length,rows:digest(rows),rescued:rows.filter(t=>t.y.win).map(t=>[t.i,t.arm])}
    save(dir,'rows',rows,verify);save(dir,'summary',summary,verify)
  }finally{mask.close();undo()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv[2]?.replace(/^--/,'')??'run')
}
