// Locked SEARCH continuation. No outcome-based seat selection or retries.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,get,digest,save,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {controller} from './mistvale-evolution-inlet-shoal-pilot.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {brace} from './mistvale-evolution-inlet-ford-strike-policy.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-ford-strike.mjs')])
export const root=join(home,'ford-strike',revision)
export const arms=['direct','screen','brace']
export function schedule(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const jobs=[],sources=[]
  for(let index=201;index<=204;index++){
    const stamp=get(grid,'batch-'+index),key=stamp.grid,dir=join(grid,String(index),key),plan=get(dir,'plan')
    eq([digest(plan),plan.index,plan.config.split],[key,index,'search'])
    sources.push(stamp)
    const maps=plan.maps.filter(t=>t.players===2&&t.config.victory==='leaders')
    eq(maps.length,6)
    for(const map of maps){
      const j=plan.tasks.findIndex(t=>t.i===map.i)
      jobs.push({map,j,group:{dir,plan,grid:key}})
    }
  }
  const maps=jobs.map(t=>t.map)
  validate(maps,'search')
  return {jobs,plan:{revision,split:'search',engine:environment(),opponent,arms,maps,sources,
    selection:'All duel leaders maps in SEARCH 201-204, all seats. One launch R6–20, refusal allowed.',
    primary:'Win, strict simultaneous Pareto polish in rounds and losses, paired saves and losses per arm. Timeouts never count as wins.',
    secondary:'Report fired without strict gain, immediate unfavorable exchanges and death before next turn separately.'}}
}
export function summarize(rows){
  const out={n:rows.length,base:rows.filter(t=>t.base.win).length}
  for(const a of arms){
    const count=f=>rows.filter(t=>f(t[a],t.base)).length
    const won=count(t=>t.y.win),saved=count((t,b)=>!b.win&&t.y.win),lost=count((t,b)=>b.win&&!t.y.win)
    eq(won,out.base+saved-lost)
    out[a]={changed:count(t=>t.diff),fired:count(t=>t.orders===2),moveOnly:count(t=>t.orders===1),
      wins:won,saved,lost,polish:count((t,b)=>b.win&&improves(b,t.y)),timeouts:count(t=>t.y.timeout),
      firedWithoutGain:count((t,b)=>t.orders===2&&!improves(b,t.y))}
  }
  const gains=t=>arms.some(a=>improves(t.base,t[a].y))
  out.recoverable=rows.filter(t=>!t.base.win&&gains(t)).length
  out.polishable=rows.filter(t=>t.base.win&&gains(t)).length
  out.uniqueBrace=rows.filter(t=>improves(t.base,t.brace.y)&&!arms.slice(0,2).some(a=>improves(t.base,t[a].y))).length
  return out
}
export function run(verify){
  const {jobs,plan}=schedule(),key=digest(plan),rows=[]
  const unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    save(root,'plan',plan,verify)
    console.log(root,key)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=key
    for(const {map,j,group} of jobs){
      const ref=artifact(group,j,'base'),d=join(root,String(map.i))
      eq(check(M,map,ref.one,null),ref.receipt)
      for(const seat of map.seats){
        const leaf='seat-'+seat,done=existsSync(join(d,leaf+'.json'))
        const base=terminal(ref.one.data,seat),row={i:map.i,seat,limited:!!map.config.townLimits?.actions,base,source:ref.link,chain}
        for(const arm of arms){
          if(!verify&&existsSync(join(root,'STOP')))return
          const driver=arm==='brace'?brace:controller(arm)
          const r=rollout(M,mask,map,seat,arm,d,key,driver,ref,null,verify,done)
          const {one,link}=verified(d,key,map,seat,arm)
          eq([r.link,one.data.repairs,one.data.terrain],[link,[],map.terrain])
          if(!r.orders)eq(one.data.trace,ref.one.data.trace)
          else{
            const {offset}=one.orders[seat][0]
            eq(one.data.trace.slice(0,offset),ref.one.data.trace.slice(0,offset))
            eq([offset,one.observations.length],[one.observations[0].offset,1])
            assert.ok(r.orders<=2)
          }
          row[arm]={...r,launch:one.observations[0]?.value??null}
        }
        save(d,leaf,row,verify||done)
        rows.push(row)
        chain=digest(row)
        console.log(JSON.stringify({n:rows.length,i:map.i,seat,chain}))
      }
    }
    eq(rows.length,48)
    const summary={key,chain,hash:digest(rows),stats:summarize(rows),limited:summarize(rows.filter(t=>t.limited)),
      open:summarize(rows.filter(t=>!t.limited))}
    save(root,'rows',rows,verify);save(root,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(process.argv[2]==='--verify')
}
