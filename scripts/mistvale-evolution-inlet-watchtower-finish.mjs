// All-seat test of the exact proposed closing policy over frozen Shoal.
// A trace is reused only if no turn ever entered the order branch. Re-run
// even if the first new order happens to be identical to Shoal's first.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
import {setup as source,reference} from './mistvale-evolution-inlet-watchtower-scan.mjs'
import {closeProject,projectOrder} from './mistvale-evolution-inlet-watchtower-project.mjs'
const revision=version([...sources('mistvale-evolution-inlet-watchtower-finish.mjs')])
export const root=join(home,'watchtower-finish',revision)
const eq=assert.deepEqual
export function firstOrder(M,mask,m,seat,d){
  if(m.config.mode!=='city'||!m.config.project||m.config.project==='off')return null
  const g=open(m.config)
  try{
    g.s.rng=g.s.rng>>>0
    const field=M.mapOf(g.view()),limit=field.limit
    eq([g.s.rng,digest(field.tiles)],[d.combat,m.terrain])
    assert.ok(Number.isSafeInteger(limit))
    // At project level zero the widest window is ten rounds.
    if(d.trace.at(-1)[1]<limit-9)return null
    const remnant=new Map()
    for(const [offset,[k,r,a]] of d.trace.entries()){
      eq([g.side,g.s.round],[k,r])
      const prev=d.trace[offset-1]
      if(!prev||prev[0]!==k||prev[1]!==r){
        const orphan=!g.s.units.some(u=>!u.side&&u.type==='leader')
        if(orphan&&remnant.get(k)!==r){
          g.remnantTurns[k]++
          remnant.set(k,r)
        }
        if(!orphan&&k===seat&&r>=limit-9){
          const v=g.view()
          v.config.seed=0
          const order=mask.wrap(s=>({next:()=>projectOrder(M,s)}))(v).next(v)
          if(order)return {offset,round:r,action:order,prior:a}
        }
      }
      assert.ok(g.act(a))
    }
    eq(g.result(),d.result)
    return null
  }finally{g.dispose()}
}
export function assess(M,mask,p,key,m,r,verify){
  const {i,seat,empty}=r,{data,arm,y,link}=reference(p,m,r)
  const first=firstOrder(M,mask,m,seat,data)
  const row={i,seat,arm,empty,first,links:{shoal:link,finish:link},results:{shoal:y,finish:y},
    routes:{shoal:'shoal',finish:'finish'},changes:[]}
  if(first){
    const parent=actor(domain(m.config),arm,p.config),driver=closeProject(parent,'finish')
    const call=(check,again)=>runOne(M,mask,m,seat,'finish',root,key,driver,check,again)
    const q=call(verify,verify),{one}=q
    const {offset,round,action}=first
    eq(one.data.trace.slice(0,offset),data.trace.slice(0,offset))
    eq([one.data.combat,one.data.repairs,one.data.trace[offset]],[data.combat,[],[seat,round,action]])
    for(const e of one.orders[seat])eq(one.data.trace[e.offset],[seat,e.round,e.action])
    const changes=one.orders[seat].filter(e=>e.stage==='command/watchtower-project')
    eq(changes[0].offset,offset)
    row.changes=changes
    row.links.finish=q.link
    const z=row.results.finish=terminal(one.data,seat)
    if(!verify&&y.win!==z.win)eq(call(true,true).link,q.link)
  }
  return row
}
export function run(mode){
  assert.ok(['run','verify'].includes(mode))
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const p=source(),plan={revision,source:p.key,opponent,split:'search',maps:p.plan.maps,mode:'finish'},key=digest(plan)
    save(root,'plan',plan,verify)
    const M=native(),rows=[]
    undo=installKnownForts(M);mask=protectedView(M)
    console.log(root)
    for(const [j,m] of plan.maps.entries()){
      if(!verify&&existsSync(join(root,'STOP')))return
      const batch=p.plan.rows.filter(r=>r.i===m.i).map(r=>assess(M,mask,p,key,m,r,verify))
      eq(batch.map(t=>t.seat),m.seats)
      save(root,'map-'+j,{key,batch},verify)
      rows.push(...batch)
      if(j%12===11)console.log(j+1,rows.length,rows.filter(t=>t.first).length)
      for(const t of batch)if(t.first)console.log(m.i,t.seat,t.arm,t.first.round,t.results.shoal.win,t.results.finish.win)
    }
    const touched=rows.filter(t=>t.first)
    const summary={key,hash:digest(rows),count:rows.length,touched:touched.length,
      affected:touched.filter(t=>t.results.shoal.hash!==t.results.finish.hash).length,
      empty:touched.filter(t=>t.empty&&t.results.finish.win).length,delta:compare(rows,'finish','shoal')}
    save(root,'rows',rows,verify)
    save(root,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(process.argv[2]?.slice(2))
