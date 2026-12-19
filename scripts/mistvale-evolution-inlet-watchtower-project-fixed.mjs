// Replay the same fixed public policy across the five diagnostic seats.
// Never choose between its first and later orders using a terminal label.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {census} from './mistvale-evolution-inlet-jetty-source.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {closeTown} from './mistvale-evolution-inlet-watchtower-project-town.mjs'
import {root as trial} from './mistvale-evolution-inlet-watchtower-project-run.mjs'

const revision=version([...sources('mistvale-evolution-inlet-watchtower-project-fixed.mjs')])
export const root=join(home,'watchtower-project-fixed',revision)
const eq=assert.deepEqual
export function run(verify){
  const prior=get(trial,'plan'),summary=get(trial,'summary'),all=get(trial,'rows')
  eq([prior.split,digest(prior),digest(all)],['search',summary.plan,summary.rows])
  const inputs=prior.cases.slice(0,5).concat(prior.cases[7])
  eq(inputs.map(t=>[t.i,t.seat]),[[7040,2],[8076,0],[8548,0],[7369,1],[7330,2],[7066,2]])
  const plan={revision,source:digest(summary),split:'search',mode:'finish',inputs,
    scope:'Frozen continuation on five preselected failures and a two-slot purchase control. No map-ID or result at inference.'}
  save(root,'plan',plan,verify)
  const key=digest(plan),old=stages(184,210),fresh=census(),rows=[]
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  console.log(root)
  try{
    for(const [j,t] of inputs.entries()){
      const {i,k,seat}=t
      const src=old.find(s=>s.plan.maps.some(m=>m.i===i))
      const map=(src?src.plan.maps:fresh.maps).find(m=>m.i===i)
      const parent=src?artifact(src,src.rows.findIndex(r=>r.i===i&&r.seat===seat),k):
        verified(join(home,'variety',fresh.variety,String(i)),
          fresh.rows.find(t=>t.i===i&&t.seat===seat).folder,map,seat,k)
      const single=map.config.townLimits.actions===1
      eq([parent.link,parent.receipt.repairs,t.empty,t.terrain,single],[t.source,0,j<5,map.terrain,j<5])
      const priorIndex=prior.cases.indexOf(t)
      const once=all.find(q=>q.j===priorIndex&&q.mode==='once'),name=k+'-finish'
      const saved=single&&all.find(q=>q.j===priorIndex&&q.mode==='finish')
      const driver=closeTown(actor(domain(map.config),k,{}))
      const out=saved?verified(trial,summary.plan,map,seat,name):
        runOne(M,mask,map,seat,name,root,key,driver,verify,verify)
      if(saved)eq(saved.link,out.link)
      eq(check(M,map,out.one,seat),out.receipt)
      const d=out.one.data,origin=parent.one.data
      eq([d.combat,d.terrain,d.repairs,out.receipt.repairs],[origin.combat,origin.terrain,[],0])
      const changes=out.one.orders[seat].filter(o=>o.stage==='command/watchtower-project')
      const prefix=changes[0].offset
      eq([prefix,changes[0].action],[once.prefix,once.changes[0].action])
      eq(d.trace.slice(0,prefix),origin.trace.slice(0,prefix))
      for(const a of changes){
        eq(a.mode,'finish')
        eq(d.trace[a.offset],[seat,a.round,a.action])
      }
      const after=terminal(d,seat)
      const row={j,i,k,seat,name,empty:t.empty,origin:t.source,reused:!!saved,link:out.link,
        prefix,prefixHash:digest(d.trace.slice(0,prefix)),changes,repairs:out.receipt.repairs,
        before:t.before,after,city:d.result.city[seat],originalEliminations:origin.result.outAt,
        eliminations:d.result.outAt}
      save(root,'case-'+j,row,verify)
      rows.push(row)
      console.log(i,seat,k,after.win,after.rounds,changes.map(t=>t.round))
    }
    const stats={plan:key,rows:digest(rows),n:rows.length,won:rows.filter(t=>t.after.win).length,
      emptySolved:rows.filter(t=>t.empty&&t.after.win).length,
      sameLosses:rows.filter(t=>t.before.losses===t.after.losses).length,
      repairs:rows.reduce((s,t)=>s+t.repairs,0)}
    save(root,'rows',rows,verify)
    save(root,'summary',stats,verify)
    console.log(stats)
  }finally{mask.close();undo()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  run(process.argv.includes('--verify'))
}
