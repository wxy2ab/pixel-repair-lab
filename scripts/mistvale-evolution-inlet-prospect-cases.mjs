// Explanatory reruns of deliberately selected training seats. Keep them
// outside the map-level evaluation and outside the held-back second layouts.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {root as source,deck} from './mistvale-evolution-inlet-contact-series.mjs'
import {controller,arms} from './mistvale-evolution-inlet-volley-policy.mjs'
const revision=version([...sources('mistvale-evolution-inlet-prospect-cases.mjs')])
export const root=join(home,'prospect-cases',revision)
export function run(verify){
  const panel=deck()
  assert.deepEqual(panel,get(source,'plan'))
  const plan={revision,source:digest(panel),split:'search',diagnostic:true,arms,
    seats:[[7004,1],[7096,0],[7090,0],[7004,3],[7510,2],[7510,0]]}
  const done=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    save(root,'plan',plan,verify)
    const pages=[]
    for(const [i,seat] of plan.seats){
      const n=panel.jobs.findIndex(t=>t.map.i===i),job=panel.jobs[n]
      const rows=get(join(source,String(i)),'rows'),stamp=get(source,'map-'+(n+1))
      assert.deepEqual([i,digest(rows)],[stamp.i,stamp.hash])
      const row=rows[seat],results={...row.results},links={...row.links},first={}
      for(const arm of arms){
        const {one,link}=runOne(M,mask,job.map,seat,arm,root,digest(plan),controller(arm),verify,verify)
        for(const t of one.orders[seat])assert.deepEqual(one.data.trace[t.offset],[seat,t.round,t.action])
        first[arm]=one.observations.filter(t=>t.value.stage==='volley').slice(0,2)
        results[arm]=terminal(one.data,seat)
        links[arm]=link
        console.log(JSON.stringify({i,seat,arm,win:results[arm].win,rounds:results[arm].rounds,losses:results[arm].losses}))
      }
      const page={i,seat,source:digest(stamp),results,links,first}
      save(root,'case-'+i+'-'+seat,page,verify)
      pages.push(page)
    }
    save(root,'summary',{plan:digest(plan),hash:digest(pages)},verify)
  }finally{mask.close();undo();done()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
