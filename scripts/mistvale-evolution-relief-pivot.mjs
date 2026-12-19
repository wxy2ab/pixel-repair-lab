// When a local shot occurs before the column is ready, release the
// column and let the role planner handle contact. All decisions precede
// the first order of the turn. Compare on search data only.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {setup,load} from './mistvale-evolution-relief-axis-check.mjs'
import {publicAxis} from './mistvale-evolution-relief-public.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
const revision=version([import.meta.url,...['relief-axis-check','relief-public','relief-mask',
  'relief-axis','relief-muster','maneuver-stage'].map(k=>'mistvale-evolution-'+k+'.mjs')])

export const premature=t=>!!(t.contact&&t.order?.launch&&!t.order.ready)
export function switchPlan(start,defend,log){
  let pivoted=false
  return live=>{
    if(pivoted)return defend(live)
    const n=log.length
    const driver=start(live)
    if(!log.slice(n).some(premature))return driver
    log.push({round:live.round,pivot:true})
    pivoted=true
    return defend(live)
  }
}
export function pivot(M,team,model,log=[]){
  return switchPlan(publicAxis(M,team,model,'flank',log),
    staged(masked(M),team,model,'both',log),log)
}
function play(M,source,model){
  const log=[],repairs=[]
  const data=match(M,source.proof,ctx=>{
    const team=parent(ctx,source.env.config.policy)
    return checked(M,team,pivot(M,team,model,log),t=>repairs.push(t))
  })
  return {data,log,repairs}
}
export function run(verify=false){
  const db=setup()
  const plan={revision,source:db.key,arm:'flank',panel:db.jobs.map(t=>t.id),condition:'local contact and column not ready'}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/relief/pivot',key)
  const M=runtime(),undo=installKnownForts(M),rows=[]
  try{
    write(dir,'plan',plan,verify)
    for(const {id,job} of db.jobs){
      const {game:old,report}=load(db,id,'flank'),base=report.score
      const order=old.log.find(premature)
      if(!order){rows.push({id,base,candidate:base});continue}
      const src=db.getSource(job),{proof,env}=src
      assert.equal(proof.row.split,'search')
      const file=join(dir,id.replace('/','-')+'.json.gz'),request=digest([key,proof,env.config.policy])
      if(!existsSync(file)){
        assert.ok(!verify)
        const game=play(M,src,db.model)
        compress(file,{game,request,link:digest([request,game])})
      }
      const object=packed(file),{game,link}=object
      assert.equal(object.request,request)
      assert.equal(link,digest([request,game]))
      const {round}=order,seat=job.seat
      assert.equal(game.log.find(t=>t.pivot)?.round,round)
      const prefix=g=>g.data.trace.slice(0,g.data.trace.findIndex(([k,r])=>k===seat&&r===round))
      assert.equal(game.data.terrain,job.terrain)
      assert.equal(game.data.combat,old.data.combat)
      assert.deepEqual(prefix(game),prefix(old))
      const candidate=terminal(game.data,seat)
      if(candidate.win||verify)assert.deepEqual(play(M,src,db.model),game)
      rows.push({id,round,base,candidate,link})
      console.log(id,round,base.win,candidate.win)
    }
    const active=rows.filter(t=>t.link)
    const summary={key,hash:digest(rows),n:rows.length,eligible:active.length,
      changed:active.filter(t=>t.candidate.hash!==t.base.hash).length,
      base:rows.filter(t=>t.base.win).length,candidate:rows.filter(t=>t.candidate.win).length,
      gained:active.filter(t=>t.candidate.win&&!t.base.win).map(t=>t.id),
      lost:active.filter(t=>!t.candidate.win&&t.base.win).map(t=>t.id)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
