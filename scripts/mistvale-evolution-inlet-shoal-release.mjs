// Reproducible export of a public, single-decision model. No search
// results for the deployment maps can enter the fit or calibration.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,stage,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {parameters as parent} from './mistvale-evolution-inlet-grid-web.mjs'
import {readModel} from './mistvale-evolution-inlet-purse-frozen.mjs'
import {root as archive,panel} from './mistvale-evolution-inlet-shoal-fit.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {opening,live} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {purse,pick,town} from './mistvale-evolution-inlet-shoal-player.mjs'
import {totals} from './mistvale-evolution-inlet-shoal-learn.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
const revision=version([...sources('mistvale-evolution-inlet-shoal-release.mjs')])
export const root=join(home,'shoal-release',revision)
const eq=assert.deepEqual
export function guard(train,arms){
  const data=train.filter(t=>t.c.slots).map(t=>({v:opening(t.c,'local'),w:3/t.c.n,t}))
  const rates=ridge(data,125,({t})=>{
    const b=t.results.base
    return arms.flatMap(k=>[+t.results[k].win-(+b.win),+t.results[k].timeout-(+b.timeout)])
  })
  return {arms,rates}
}
export function calibrate(weights,cal){
  const rs=cal.filter(t=>t.c.slots),rules=[{mode:'purse'},{mode:'base'}]
  for(const mode of ['veto','compete'])for(const cost of [.5,1.5])
    for(const limit of [.015,.04,.08])for(const bonus of [0,.04])rules.push({mode,cost,limit,bonus})
  const candidates=rules.map(rule=>{
    let wins=0,timeouts=0,lost=0
    for(const t of rs){
      const y=t.results[town(weights,t.c,rule)]
      wins+=+y.win;timeouts+=+y.timeout;lost+=+(t.results.base.win&&!y.win)
    }
    return {rule,wins,timeouts,lost}
  })
  const [previous,base]=candidates
  const limit=Math.min(previous.timeouts,base.timeouts+Math.floor(rs.length*.01))
  const ok=candidates.filter(t=>t.timeouts<=limit)
  ok.sort((a,b)=>b.wins-a.wins||a.lost-b.lost||a.timeouts-b.timeouts)
  return {chosen:ok[0],limit,candidates}
}
export function deploy(model,rule,train,cal){
  const {kind}=rule
  const groups={}
  for(const [name,{arms,live}] of Object.entries(model.groups))
    if(name!=='town')groups[name]={arms,live:{[kind]:live[kind]}}
  const weights={groups,live:rule,purse:readModel(),town:guard(train,model.groups.town.arms)}
  const tuning=calibrate(weights,cal)
  weights.rule=tuning.chosen.rule
  return {weights,tuning}
}
export function parameters(){
  const plan=get(root,'plan'),weights=get(root,'weights'),stamp=get(root,'stamp')
  eq([plan.revision,stamp.plan,stamp.weights],[revision,digest(plan),digest(weights)])
  return weights
}
export function run(verify){
  const p=get(archive,'ticket'),m=get(archive,'model'),f=get(archive,'plan')
  const train=panel(184,200),cal=panel(201,204)
  eq([p.model,p.plan,p.train,p.cal],[digest(m),digest(f),digest(train),digest(cal)])
  const {player,selector}=parent(),prior=stage(200)
  const history=get(join(grid,'200',prior.stamp.grid),'plan')
  eq(prior.stamp.grid,digest(history))
  for(const v of Object.values(history.config.player.policy)){delete v.scores;delete v.evidence}
  eq([history.config.player,history.config.model],[player,selector])
  const plan={revision,fit:digest(p),split:'search',tuning:[201,204],training:[184,200],
    routes:'open uses live, town maximizes wins within the calibration timeout guard',promotion:false}
  const {weights,tuning}=deploy(m,p.chosen.live,train,cal)
  Object.assign(weights,{player,selector})
  save(root,'plan',plan,verify);save(root,'tuning',tuning,verify);save(root,'weights',weights,verify)
  save(root,'stamp',{plan:digest(plan),weights:digest(weights),tuning:digest(tuning)},verify)
  eq(parameters(),weights)
  const test=panel(205,210).map(({i,seat,c,group,results})=>({i,seat,c,group,results,calls:{},
    routes:{base:'base',purse:purse(weights,c),raw:live(m.groups,c,p.chosen.live),shoal:pick(weights,c)}}))
  const stats={stamp:digest(get(root,'stamp')),all:totals(test),limited:totals(test.filter(t=>t.c.slots)),
    vsBase:compare(test,'shoal','base'),vsPurse:compare(test,'shoal','purse')}
  save(root,'summary',stats,verify)
  console.log(root,digest(weights),JSON.stringify({cal:tuning.chosen,ref:tuning.candidates.slice(0,2),all:stats.all.live,limited:stats.limited.live}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
