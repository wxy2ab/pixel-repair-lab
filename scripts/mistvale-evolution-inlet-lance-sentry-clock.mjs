// Fixed training cut, transferred without recalibration. The public launch
// estimate is a feature, not an assumption that the opponent obeys it.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {constants,setPriority} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {source} from './mistvale-evolution-inlet-lance-control.mjs'
import {root as panel} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {root as alarm,assess} from './mistvale-evolution-inlet-lance-sentry-alarm.mjs'
import {launch} from './mistvale-evolution-inlet-lance-sentry-threats.mjs'
import {fit,predict} from './mistvale-evolution-inlet-lance-sentry-alert.mjs'

export const revision=version([...sources('mistvale-evolution-inlet-lance-sentry-clock.mjs')].sort())
export const root=join(home,'lance-sentry-clock',revision)
const eq=assert.deepEqual
export function withClock(x,round,seat,config,guard,direct,burst){
  // In a duel, seat 0 still faces the opponent in the same round.
  // The opponent of seat 1 next acts in the following round.
  const delta=round+seat-launch(config),due=+(delta===0),low=+(guard<2)
  const near=+(direct>0),possible=+(burst>0)
  return [...x,+(delta<0),+(delta===-1),due,+(delta===1),+(delta>1),
    due*low,due*seat,due*near,due*possible,due*seat*low,+(delta>0)*low]
}
export function run(verify){
  const unlock=verify?()=>{}:lock(root)
  try{
    console.log(root)
    const write=(k,x)=>save(root,k,x,verify)
    const input=createHash('sha256').update(readFileSync(join(alarm,'observations.json'))).digest('hex')
    eq(input,'90a7b14d012c64fcbbe6aec00391c62afbf2efaa0ad69fef59942abf6375b5cd')
    const data=get(alarm,'observations'),ref=get(alarm,'summary'),base=get(alarm,'model')
    const maps=get(panel,'plan').maps.concat(get(alarm,'plan').probeIDs.map(i=>source(i-468000).m))
    const settings=new Map(maps.map(m=>[m.i,m.config]))
    eq([get(alarm,'plan').split,get(panel,'plan').split,settings.size,digest(base)],['search','search',106,ref.policy])
    eq(assess(data.test,base),ref.probe)
    const plan={revision,input,split:'search',settings:digest([...settings]),fit:84,probe:22,previous:digest(ref)}
    write('plan',plan)
    const expand=t=>({...t,x:withClock(t.x,t.r,t.k,settings.get(t.i),t.guard,t.direct,t.burst)})
    const train=data.train.map(expand),w=fit(train),n=ref.fit.direct.alerts
    const rates=train.map(t=>predict(w,t.x)).sort((a,b)=>b-a)
    const model={w,cut:(rates[n-1]+rates[n])/2}
    write('model',model)
    const test=data.test.map(expand)
    const report={policy:digest(model),plan:digest(plan),fit:assess(train,model),
      probe:assess(test,model),second:assess(test.filter(t=>t.k===1),model)}
    write('summary',report)
    console.log(JSON.stringify(report.probe))
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  run(process.argv[2]==='--verify')
}
