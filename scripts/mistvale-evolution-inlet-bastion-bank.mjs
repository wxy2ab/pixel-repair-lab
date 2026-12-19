// Rebuild the exact incumbent first two choices and command totals
// before measuring deeper schedules on the same frozen observations.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {inputs} from './mistvale-evolution-inlet-bastion-economic.mjs'
import {tasks,learn,measure} from './mistvale-evolution-inlet-bastion-budget.mjs'
import {retry} from './mistvale-evolution-inlet-pivot-train.mjs'

const revision=digest(['bastion-budget','bastion-bank','bastion-economic','pivot-train','portfolio-budget','purse-fit'].map(k=>
  readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')))
export const root=join(home,'bastion-bank',revision)
export function incumbent(old){
  return t=>{
    const a=retry(old,t)
    return [a,a==='guild'?'caravan':'guild']
  }
}
export function equivalent(s,p){
  assert.deepEqual([s.n,s.cap,s.spent,s.started,s.finished,s.cut,s.gains[0],s.hits,s.duplicates,s.timeouts],
    [p.n,p.budget,p.spent,p.attempted,p.complete,p.truncated,p.one,p.two,p.repeats,p.timeouts])
}
export function compact(stats){
  return Object.fromEntries(tasks.map(k=>[k,Object.fromEntries(Object.entries(stats[k])
    .map(([m,s])=>[m,[s.hits,s.gains,s.started,s.finished,s.spent]]))]))
}
export function run(verify=false){
  const {train,cal,test,source}=inputs()
  const d=join(home,'portfolio-fit','d393052fa06da856713d8ff611c53110564ba1b2264d9f92fc08ca1517626226')
  const heads=get(d,'heads'),old=heads.old
  assert.equal(digest(heads),get(d,'ticket').heads)
  const models=learn(train),plan={revision,split:'search',usage:'retrospective',source,
    training:train.length,models:digest(models),old:digest(old)}
  save(root,'plan',plan,verify);save(root,'models',models,verify)
  console.log(root)
  const summary={plan:digest(plan)}
  for(const [name,rows] of [['calibration',cal],['replay',test]]){
    const reference=get(join(d,name),'report'),choices=get(join(d,name),'choices')
    assert.equal(reference.choices,digest(choices))
    const prior=incumbent(old)
    assert.deepEqual(rows.map(t=>[t.i,t.seat,...prior(t)]),choices.map(c=>[c.i,c.seat,c.plans.previous.a,c.plans.previous.b]))
    const {stats,events}=measure(models,rows,prior)
    for(const k of tasks)equivalent(stats[k].previous,reference.results[k].previous.equal)
    save(root,name,events,verify)
    summary[name]={stats,events:digest(events)}
    console.log(name,JSON.stringify({...compact(stats),live:stats.live}))
  }
  save(root,'summary',summary,verify)
  return summary
}
if(import.meta.main)run(process.argv.includes('--verify'))
