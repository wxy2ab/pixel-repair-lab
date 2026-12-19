// Keep the same first attempt. Re-rank only the remaining alternatives,
// after observing that first attempt. Selected heads are identified by
// the immutable rehearsal plan they came from. No development data.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {value} from './mistvale-evolution-rendezvous-zones.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'
import {panel} from './mistvale-evolution-mandate-data.mjs'
import {sequence} from './mistvale-evolution-mandate-policy.mjs'
import {offers,prefix} from './mistvale-evolution-mandate-feedback.mjs'
import {dir as home} from './mistvale-evolution-mandate-rehearse.mjs'
import {frozen} from './mistvale-evolution-entry-fit.mjs'
import {initial} from './mistvale-evolution-mandate-league.mjs'

const revision=version([import.meta.url,...['mandate-rehearse','mandate-feedback','mandate-data',
  'mandate-policy','rendezvous-zones','joint-compare'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export const dir=join(home,'second',revision)
export function follow(r,gate,ranker){
  const arm=sequence(gate,r.events),events=prefix(r,arm)
  const history=[{arm,game:r.games[arm]}]
  const first=offers(events,history)[0]
  if(first)history.push({arm:first.arm,game:r.games[first.arm]})
  const remaining=offers(events,history)
  if(remaining.length){
    const score=t=>ranker?value(ranker[t.arm],t.x)[0]:0
    const choice=remaining.reduce((a,b)=>score(b)>score(a)?b:a)
    history.push({arm:choice.arm,game:r.games[choice.arm]})
  }
  const base=history[0].game
  const after=first?preferred(base,history[1].game):base
  const best=history[2]?preferred(after,history[2].game):after
  return {picks:history.map(t=>t.arm),base,after,best,remaining:remaining.map(t=>t.arm)}
}
export function measure(rows,gate,ranker){
  const played=rows.map(r=>follow(r,gate,ranker))
  const count=f=>played.filter(f).length
  const picks=played.map(t=>t.picks)
  // Access the upper bound only after all choices have been committed.
  const report={base:count(t=>t.base.win),first:count(t=>t.after.win),second:count(t=>t.best.win),
    improved:count(t=>t.base.win&&t.best!==t.base),cost:[1,2].map(i=>count(t=>t.picks.length>i)),
    canRank:count(t=>t.remaining.length>1&&!t.after.win),
    possible:count((t,i)=>t.after.win||t.remaining.some(arm=>rows[i].games[arm].win)),
    unconstrained:count((_,i)=>rows[i].games.some(g=>g.win))}
  return {report,picks}
}
function readStage(k,name){return read(join(home,'stage-'+k,name+'.json'))}
function candidate(k){
  const plan=readStage(k,'plan'),model=readStage(k,'candidate')
  assert.equal(k,plan.k)
  assert.equal(plan.candidate,digest(model))
  return {ranker:model.ranker,plan}
}
export function second({through=4,prepare=false,verify=false}={}){
  assert.ok(Number.isSafeInteger(through)&&through>=3&&through<16384)
  const {gate}=frozen()
  let current=initial(gate).gate,incumbent=null,parent=null
  for(let k=3;k<=through;k++){
    const folder=join(dir,'stage-'+k)
    const {ranker,plan:source}=candidate(k)
    const plan={revision,k,parent,incumbent,source:digest(source),gate:digest(current)}
    const locked=verify||existsSync(join(folder,'plan.json'))
    write(folder,'plan',plan,locked)
    if(prepare&&k===through){console.log(JSON.stringify({prepared:k,key:digest(plan)}));return}
    const {rows,summary}=panel(k)
    const fixed=measure(rows,current,null)
    const old=incumbent?measure(rows,current,candidate(incumbent).ranker):fixed
    const trial=measure(rows,current,ranker)
    for(const a of [old,trial]){
      assert.deepEqual(a.picks.map(t=>t.slice(0,2)),fixed.picks.map(t=>t.slice(0,2)))
      assert.deepEqual(a.report.cost,fixed.report.cost)
    }
    const promote=trial.report.second>old.report.second&&trial.report.improved>=old.report.improved
    if(promote)incumbent=k
    const decisions={fixed:fixed.picks,old:old.picks,trial:trial.picks}
    const report={plan:digest(plan),data:summary.hash,decisions:digest(decisions),
      fixed:fixed.report,old:old.report,trial:trial.report,promote,incumbent}
    const sealed=verify||existsSync(join(folder,'summary.json'))
    write(folder,'decisions',decisions,sealed)
    write(folder,'summary',report,sealed)
    const prior=readStage(k,'summary'),selected=readStage(k,'selected')
    assert.equal(prior.plan,digest(source))
    assert.equal(prior.source,summary.hash)
    assert.equal(prior.selected,digest(selected))
    current=selected.gate
    parent=digest(report)
    console.log(JSON.stringify({k,parent,fixed:fixed.report,trial:trial.report,promote,incumbent}))
  }
  return {parent,incumbent}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},prepare:{type:'boolean'},verify:{type:'boolean'}}})
  second({...v,through:Number(v.through??4)})
}
