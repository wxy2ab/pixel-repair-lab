// Learn from observed retries only after the three complete warm panels.
// The incumbent plays the primary game for BOTH retry selectors; each
// selector sees its own first replay before it can rank the second.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frozen} from './mistvale-evolution-entry-fit.mjs'
import {dir as home,panel} from './mistvale-evolution-mandate-data.mjs'
import {initial,advance} from './mistvale-evolution-mandate-league.mjs'
import {warm,train,assess,promotes} from './mistvale-evolution-mandate-feedback.mjs'

const revision=version([import.meta.url,...['mandate-feedback','mandate-league','mandate-data',
  'mandate-learn','mandate-policy','rendezvous-learn','rendezvous-zones','joint-compare','entry-fit']
  .map(n=>'mistvale-evolution-'+n+'.mjs')])
export const dir=join(home,'rehearse',revision)

export function compare(rows,incumbent,challenger){
  const a=assess(rows,incumbent.gate,incumbent.ranker)
  const b=assess(rows,incumbent.gate,challenger.ranker)
  const c=assess(rows,challenger.gate,incumbent.ranker)
  const fixed=incumbent.ranker?assess(rows,incumbent.gate,null):a
  assert.deepEqual(a.decisions.map(t=>t[0]),b.decisions.map(t=>t[0]))
  const search=promotes(a.result,b.result)
  const live=c.result.wins>a.result.wins&&c.result.timeouts<=a.result.timeouts
  const selected={gate:live?challenger.gate:incumbent.gate,ranker:search?challenger.ranker:incumbent.ranker}
  // Feed only the deployed policy and its predeclared incumbent retries
  // back into training. Selection cannot retroactively cherry-pick labels.
  const feedback={search:a.search,policy:a.policy}
  const decisions={old:a.decisions,trial:b.decisions,live:c.decisions.map(t=>t[0]),fixed:fixed.decisions}
  const result={old:a.result,trial:b.result,fixed:fixed.result,challenger:[c.result.wins,c.result.timeouts],
    live,search,labels:[a.policy.length,a.search.length]}
  return {result,selected,feedback,decisions}
}
export function rehearse({through=3,prepare=false,verify=false}={}){
  assert.ok(Number.isSafeInteger(through)&&through>=3&&through<16384)
  const original=frozen()
  let incumbent={gate:initial(original.gate).gate,ranker:null},stale={live:0,search:0},parent=original.key
  const sources=[],maps=new Set()
  function next(i){
    const {rows,summary}=panel(i)
    for(const t of new Set(rows.map(r=>r.key))){
      assert.ok(!maps.has(t))
      maps.add(t)
    }
    sources.push(summary.hash)
    return rows
  }
  const data=warm([0,1,2].flatMap(next))
  assert.deepEqual([...maps].sort(),original.plan.maps)
  for(let k=3;k<=through;k++){
    const folder=join(dir,'stage-'+k)
    const trial=train(data,stale)
    const plan={revision,k,parent,training:sources.slice(),maps:maps.size,stale,
      labels:[data.policy.length,data.search.length],incumbent:digest(incumbent),candidate:digest(trial)}
    const locked=verify||existsSync(join(folder,'plan.json'))
    write(folder,'candidate',trial,locked)
    write(folder,'plan',plan,locked)
    if(prepare&&k===through){console.log(JSON.stringify({prepared:k,model:plan.candidate}));return}
    const {result,selected,feedback,decisions}=compare(next(k),incumbent,trial)
    stale=advance(stale,result)
    const summary={plan:digest(plan),source:sources.at(-1),decisions:digest(decisions),
      selected:digest(selected),feedback:digest(feedback),result,stale}
    const sealed=verify||existsSync(join(folder,'summary.json'))
    write(folder,'decisions',decisions,sealed)
    write(folder,'feedback',feedback,sealed)
    write(folder,'selected',selected,sealed)
    write(folder,'summary',summary,sealed)
    parent=digest(summary)
    console.log(JSON.stringify({k,parent,result}))
    data.policy.push(...feedback.policy)
    data.search.push(...feedback.search)
    incumbent=selected
  }
  return {parent,incumbent,stale}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},prepare:{type:'boolean'},verify:{type:'boolean'}}})
  rehearse({...v,through:Number(v.through??3)})
}
