// Out-of-fold corrective actions. The frozen 205-210 release check is
// only a diagnostic once this file is used to start a new series.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {panel,root as archive} from './mistvale-evolution-inlet-shoal-fit.mjs'
import {fit,playback,totals} from './mistvale-evolution-inlet-shoal-learn.mjs'
import {search,live} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {parameters,deploy} from './mistvale-evolution-inlet-shoal-release.mjs'
import {lesson,train,exercise} from './mistvale-evolution-inlet-shoal-rank.mjs'
const revision=version([...sources('mistvale-evolution-inlet-shoal-lessons.mjs')])
export const root=join(home,'shoal-lessons',revision)
const eq=assert.deepEqual
export function seed(){
  const history=panel(184,200).concat(panel(205,210)),cal=panel(201,204)
  const keys=get(root,'lessons'),plan=get(root,'plan'),receipt=get(root,'summary')
  eq([revision,digest(keys),digest(history),digest(cal),digest(plan)],
    [plan.revision,receipt.lessons,plan.history,plan.cal,receipt.plan])
  for(const [j,t] of history.entries()){
    const k=keys[j]
    eq([t.i,t.seat],[k.i,k.seat])
    t.lesson=k.lesson
  }
  return {history,cal,rules:plan.rules,source:digest(receipt)}
}
export function run(verify){
  const prior=parameters(),p=get(archive,'ticket'),rules=p.chosen
  const first=panel(184,191),second=panel(192,200),cal=panel(201,204),last=panel(205,210)
  const historical=[...first,...second],history=[...historical,...last]
  const plan={revision,split:'search',history:digest(history),cal:digest(cal),teacher:digest(prior),rules,
    folds:[[184,191],[192,200],[205,210]],protocol:'opposite fold, opposite fold, then both early folds'}
  save(root,'plan',plan,verify)
  const keys=[]
  for(const [source,target] of [[second,first],[first,second],[historical,last]]){
    const model=fit(source)
    const weights=target===last?deploy(model,rules.live,source,cal).weights:null
    if(target===last)eq(digest(model),p.model)
    const seen=new Set([...source,...cal].map(t=>t.terrain))
    for(const t of target){
      assert.ok(!seen.has(t.terrain))
      const a=weights?pick(weights,t.c):live(model.groups,t.c,rules.live)
      const call=search(model,t.c,t.results.base,t.paths.base,rules.search,playback(t))
      const value=lesson(t,a,call.hit)
      keys.push({i:t.i,seat:t.seat,a,hit:call.hit,lesson:value})
      t.lesson=value
    }
  }
  const model=train(historical,cal,rules.live)
  const check=last.map(t=>exercise(model,t,prior,rules.search))
  const summary={plan:digest(plan),lessons:digest(keys),corrections:keys.filter(t=>t.lesson).length,
    diagnostic:totals(check),test:digest(check)}
  save(root,'lessons',keys,verify);save(root,'test',check,verify);save(root,'summary',summary,verify)
  eq(seed().history.length,history.length)
  console.log(root,JSON.stringify(summary))
}
if(import.meta.main)run(process.argv.includes('--verify'))
