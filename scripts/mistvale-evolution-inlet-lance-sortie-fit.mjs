// Train only on the sealed Ferry panel. All seat choices are logged
// before either side contributes to the learner.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as panel} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {old,vector,decide} from './mistvale-evolution-inlet-lance-sortie-pick.mjs'
import {init,exportPolicy,teach,replay,score} from './mistvale-evolution-inlet-lance-sortie-train.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-sortie-fit.mjs')].sort())
export const root=join(home,'lance-sortie-fit',revision)
export function assess(state,proposal,results){
  const {x,arms}=proposal
  function read(a,left){
    const y=results[a]
    return y.actions>left?{cost:left}:{cost:y.actions,y}
  }
  const run=learn=>replay(state,x,results.base,arms,read,learn)
  return {...proposal,results,runs:{fixed:run(false),adaptive:run(true)}}
}
export function panelRows(verify){
  const plan=get(panel,'plan'),end=get(panel,'summary'),rows=get(panel,'rows')
  eq([digest(plan),digest(rows),end.count,plan.split,plan.maps.length],
     [end.key,end.rows,168,'search',84])
  const slots=plan.maps.map((m,j)=>{
    const pair=rows.slice(2*j,2*j+2),d=join(panel,String(m.i)),t=get(panel,'map-'+j)
    eq([t.rows,t.key,t.i,t.j],[digest(pair),end.key,m.i,j])
    eq([m.config.victory,m.players,m.seats],['leaders',2,[0,1]])
    assert.ok(m.config.seed>0&&m.config.seed<0x80000000&&m.config.townLimits?.actions)
    return pair.map(({i,seat,terrain,x,b,trials},k)=>{
      eq([i,terrain,seat],[m.i,m.terrain,k])
      const results={base:b}
      for(const a of old){
        const {seal,y}=trials[a]
        if(verify){
          const item=verified(d,end.key,m,k,a)
          eq([item.link,item.receipt.repairs,terminal(item.one.data,k)],[seal,0,y])
        }
        results[a]=y
      }
      return {i,seat,terrain,x:vector(scene(m.config,k),x[1]),results}
    })
  })
  return {stamp:digest(end),slots}
}
export function fit(verify=false){
  const unlock=verify?()=>{}:lock(root)
  try{
    const {stamp,slots}=panelRows(verify),state=init(),all=[]
    const plan={revision,split:'search',stamp,boards:slots.length,
      protocol:'Ferry training on public openings. Commit both seats. No opponent outcomes in the player.'}
    save(root,'plan',plan,verify)
    let chain=digest(plan)
    for(const [j,pair] of slots.entries()){
      const model=exportPolicy(state)
      const claims=pair.map(({i,seat,x})=>({i,seat,x,arms:old,plan:decide(model,x,old),compare:{arrow:'arrow',column:'column'}}))
      const t={chain,j,policy:digest(model),claims}
      save(root,'commit-'+j,t,verify)
      const rows=claims.map((q,k)=>assess(state,q,pair[k].results))
      teach(state,model,rows)
      all.push(...rows)
      const closed={chain,j,commit:digest(t),rows,after:digest(state)}
      save(root,'closed-'+j,closed,verify)
      chain=digest(closed)
    }
    const model=exportPolicy(state)
    const byRace=Object.fromEntries([...Map.groupBy(all,t=>t.x.race)].map(([race,seats])=>[race,score(seats)]))
    const summary={chain,total:score(all),byRace,pick:model.pick,model:digest(model),state:digest(state)}
    save(root,'state',state,verify)
    save(root,'model',model,verify)
    save(root,'summary',summary,verify)
    console.log(root,summary.pick,JSON.stringify(summary.total))
  }finally{unlock()}
}
export function warm(){
  const p=get(root,'plan'),q=get(root,'summary'),state=get(root,'state'),model=get(root,'model')
  const prior=get(panel,'plan'),summary=get(panel,'summary')
  eq([p.revision,p.split,p.stamp,summary.key,digest(state),digest(model),digest(get(root,'closed-83'))],
    [revision,'search',digest(summary),digest(prior),q.state,q.model,q.chain])
  eq(exportPolicy(state),model)
  const seen=new Set(prior.maps.map(m=>m.terrain))
  eq(seen.size,84)
  return {state,model,stamp:digest(q),seen}
}
if(import.meta.main){
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  fit(process.argv[2]==='--verify')
}
