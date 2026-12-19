import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,save,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {history} from './mistvale-evolution-inlet-lance-pair-data.mjs'
import {root as archive,plan,paired} from './mistvale-evolution-inlet-lance-pair-study.mjs'
import {base} from './mistvale-evolution-inlet-lance-pair-replay.mjs'
import {simulate} from './mistvale-evolution-inlet-lance-pair-budget.mjs'
import {init,rank,teach} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {freeze} from './mistvale-evolution-inlet-lance-routing-study.mjs'
import {state,feedback,modes,policy,pool,complete} from './mistvale-evolution-inlet-lance-pool.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-lance-pool-study.mjs')].sort())
export const root=join(home,'lance-pool-study',revision)
export function group(c){return c.goal+'/'+c.n+'/'+Math.min(2,c.slots)}
export function assess(records){
  const seats=[],totals={}
  for(const {inputs,terrain,old,runs,selected} of records){
    const rows=inputs.map(({seat,b})=>({terrain,search:{old:old[seat]}}))
    const combined={...runs,auto:runs[selected]}
    function sum(name,v){
      const cell=totals[name]??={}
      for(const k of ['hit','rescue','polish','again','cap','spent','wins','completed','cuts'])
        cell[k]=(cell[k]??0)+v[k]
    }
    for(const [s,q] of old.entries()){
      const b=inputs[s].b
      sum('old',{hit:+!!q.hit,rescue:+(!b.win&&q.win),polish:+(b.win&&!!q.hit),
        again:+q.second,cap:q.cap,spent:q.spent,wins:+q.win,completed:q.route.filter(r=>r.complete).length,
        cuts:q.route.filter(r=>!r.complete).length})
    }
    for(const [name,v] of Object.entries(combined)){
      eq(v.cap,old.reduce((s,t)=>s+t.cap,0))
      assert.ok(v.spent<=v.cap)
      sum(name,{...v,completed:v.calls.filter(r=>r.complete).length,cuts:v.calls.filter(r=>!r.complete).length})
      for(const r of v.rows)rows[r.seat].search[name]={hit:r.steps}
    }
    seats.push(...rows)
  }
  return {maps:records.length,seats:seats.length,totals,
    paired:paired(seats,'auto','old',true),ordering:paired(seats,'auto','even',true)}
}
export function run(verify=false){
  const prev=get(archive,'through-9'),{model}=freeze(),allocator=state()
  eq(plan,get(archive,'plan'))
  const request={revision,split:'search',parent:digest(prev),
    protocol:'Fixed per-map sum of 2x seat actions. Same order per seat. No terminal for unfinished attempts. Chronological map credit.'}
  save(root,'plan',request,verify)
  let market,chain=digest(plan),link=digest(request)
  const records=[]
  for(const {tag,group:section,seal,pairs} of history(9)){
    const page=get(archive,tag),test=['grid','series'].includes(section)
    eq([page.chain,page.seal],[chain,seal]);chain=digest(page)
    const refs=test?get(archive,'rows-'+tag):[]
    if(test)eq(page.rows,digest(refs))
    let offset=0
    const batch=[]
    for(const [terrain,map] of Map.groupBy(pairs,t=>t.terrain)){
      const o=map.map(t=>base(model,t.view))
      market??=init(o[0].vector.base.length)
      const inputs=map.map(({view,seat,results},s)=>{
        const {incumbent}=view,b=results[incumbent]
        return {seat,incumbent,b,ranking:rank(market,o[s],b.win)}
      })
      const key=group(map[0].view.c),selected=policy(allocator,key)
      const runs={}
      for(const name of modes)runs[name]=pool(inputs,name,(k,a,left)=>complete(map[k].results[a],left))
      if(test){
        const old=inputs.map(({incumbent,b,ranking},s)=>{
          const q=simulate(incumbent,b,seen=>ranking.find(t=>!seen[t.arm]).arm,a=>map[s].results[a])
          const r=refs[offset+s]
          eq([r.terrain,r.seat,r.search.old],[terrain,s,q])
          return q
        })
        batch.push({terrain,inputs,old,runs,selected,key})
      }
      offset+=map.length
      feedback(allocator,key,runs)
    }
    // Old policy weights are frozen across a whole page as in the reference.
    for(const {view,results} of pairs){
      const o=base(model,view)
      for(const [k,y] of Object.entries(results))if(k!==view.incumbent)teach(market,o,k,results[view.incumbent],y,.12)
    }
    if(test)save(root,'rows-'+tag,batch,verify)
    const z={tag,link,source:chain,model:digest(allocator),rows:digest(batch)}
    save(root,tag,z,verify)
    link=digest(z);records.push(...batch)
  }
  eq(chain,prev.chain)
  const all=assess(records)
  eq([all.totals.old.hit,all.totals.old.cap,all.totals.old.spent],
    [prev.old.search.old.hit,prev.old.search.old.cap,prev.old.search.old.spent])
  const result={link,model:digest(allocator),all,players:[2,3,4].map(n=>assess(records.filter(t=>t.inputs.length===n)))}
  save(root,'weights',allocator,verify)
  save(root,'summary',result,verify)
  console.log(root,JSON.stringify(all))
}
if(import.meta.main)run(process.argv[2]==='--verify')
