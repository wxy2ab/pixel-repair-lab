// Choose between two real recoveries of a completed timing-policy loss:
// replay with its tactical intervention removed, or change the early
// recruit and re-evaluate all subsequent tactical opportunities. The
// comparison only uses public offers and that loss's own statistics.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'
import {value} from './mistvale-evolution-rendezvous-zones.mjs'
import {panel} from './mistvale-evolution-mandate-data.mjs'
import {samples} from './mistvale-evolution-vanguard-data.mjs'
import {corrected,dir as home} from './mistvale-evolution-vanguard-balance.mjs'
import {delta} from './mistvale-evolution-mandate-learn.mjs'

const revision=version([import.meta.url,...['vanguard-data','vanguard-balance','mandate-data','mandate-learn',
  'rendezvous-learn','rendezvous-zones'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'search',revision)
export function features({loss,offer,timing}){
  assert.ok(!loss.win&&offer&&timing)
  return [...offer.x,offer.offset/Math.max(1,loss.actions),timing.round,+(timing.choice===2),
    timing.round-offer.round,loss.rounds,+loss.timeout,loss.losses,loss.actions/Math.max(loss.rounds,1)]
}
export function rank(state,model){
  if(state.loss.win||(!state.offer&&!state.timing))return 0
  if(!state.timing)return 2
  if(!state.offer)return 1
  if(!model)return 2
  const gap=2*value(model.forest,features(state))[0]-1
  return gap>=model.margin?2:1
}
export function examples(index){
  const set=samples(index),source=panel(index)
  const rows=set.rows.map(t=>{
    const r=source.rows[t.j]
    assert.deepEqual([t.key,t.seat,t.control],[r.key,r.seat,r.games[t.before]])
    const e=r.events.find(t=>t.arms[0]===1)
    const turn=t.before===1?e.x[0]:t.before===2?r.later:null
    const timing=turn?{round:turn,choice:t.before}:null
    const state={offer:t.offer,timing,loss:t.control}
    if(!timing)assert.deepEqual(t.control,r.games[0])
    const results=[t.control,r.games[0],t.candidate]
    return {key:t.key,index,j:t.j,state,results}
  })
  return {rows,source:[set.summary.hash,source.summary.hash]}
}
export function dataset(rows){
  return rows.filter(t=>!t.state.loss.win&&t.state.timing&&t.state.offer)
    .map(t=>({key:t.key,x:features(t.state),y:delta(t.results[2],t.results[1])}))
}
export function summary(rows,model){
  const picks=rows.map(t=>rank(t.state,model))
  const stats={base:0,trials:0,both:0,solved:0,upper:0,picks:[0,0,0]}
  for(const [j,t] of rows.entries()){
    const k=picks[j]
    stats.picks[k]++
    stats.base+=+t.state.loss.win
    stats.trials+=+(k!==0)
    stats.both+=+(!t.state.loss.win&&!!t.state.timing&&!!t.state.offer)
    stats.solved+=+t.results[k].win
    stats.upper+=+t.results.some(g=>g.win)
  }
  return {stats,picks}
}
function build(rows,leaf){
  const items=dataset(rows)
  assert.ok(items.length)
  return fit(items,{trees:48,leaf,depth:5,draws:32,seed:9025+leaf})
}
export function train(verify=false){
  const live=corrected(),groups=[0,1,2],blocks=groups.map(examples),rows=blocks.flatMap(b=>b.rows)
  assert.deepEqual([...new Set(rows.map(t=>t.key))].sort(),live.plan.maps)
  const grid=[]
  for(const leaf of [8,18,35]){
    const folds=groups.map(k=>{
      const train=rows.filter(t=>t.index!==k),test=rows.filter(t=>t.index===k)
      const used=new Set(train.map(t=>t.key))
      assert.ok(test.every(t=>!used.has(t.key)))
      return {test,forest:build(train,leaf)}
    })
    for(const margin of [-.08,-.025,0,.025,.08]){
      const scores=folds.map(({test,forest})=>summary(test,{forest,margin}).stats)
      const gain=scores.map((t,i)=>t.solved-summary(folds[i].test,null).stats.solved)
      grid.push({leaf,margin,gain,score:gain.reduce((a,b)=>a+b,0)+.5*Math.min(...gain)})
    }
  }
  grid.sort((a,b)=>b.score-a.score||b.leaf-a.leaf||Math.abs(a.margin)-Math.abs(b.margin))
  const {leaf,margin}=grid[0]
  const plan={revision,live:live.key,sources:blocks.map(t=>t.source),size:dataset(rows).length}
  const model={forest:build(rows,leaf),margin}
  const seal={plan:digest(plan),model:digest(model),grid:digest(grid)}
  const locked=verify||existsSync(join(dir,'seal.json'))
  for(const [k,v] of Object.entries({plan,model,grid,seal}))write(dir,k,v,locked)
  console.log(JSON.stringify({dir,key:digest(seal),size:plan.size,choice:grid[0]}))
  return selector()
}
export function selector(){
  const f=k=>read(join(dir,k+'.json'))
  const plan=f('plan'),seal=f('seal'),model=f('model')
  assert.equal(plan.revision,revision)
  assert.equal(plan.live,corrected().key)
  assert.deepEqual(seal,{plan:digest(plan),model:digest(model),grid:digest(f('grid'))})
  return {plan,key:digest(seal),model}
}
export function held(index,verify=false){
  assert.ok(index>=3)
  const block=examples(index),prior=selector(),maps=new Set(corrected().plan.maps)
  assert.ok(block.rows.every(r=>!maps.has(r.key)))
  const fixed=summary(block.rows,null),learned=summary(block.rows,prior.model)
  assert.equal(fixed.stats.trials,learned.stats.trials)
  const result={index,key:prior.key,source:block.source,fixed,learned}
  write(join(dir,'search-'+index),'summary',result,verify)
  console.log(JSON.stringify({index,fixed:fixed.stats,learned:learned.stats}))
  return result
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},held:{type:'string'}}})
  if(v.held)for(const index of v.held.split(',').map(Number))held(index,v.verify)
  else train(v.verify)
}
