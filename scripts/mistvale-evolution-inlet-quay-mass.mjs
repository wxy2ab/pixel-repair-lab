// Postmortem on the training and calibration blocks only. No stream reader.
// If the paired classifier cannot split by strategy, reversing each pair
// cancels every public state residual. It cannot learn even a first tree.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
import {readData} from './mistvale-evolution-inlet-harbor-pair-study.mjs'
import {guard} from './mistvale-evolution-inlet-harbor-pair-seed.mjs'
import {family} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {boost} from './mistvale-evolution-inlet-harbor-pair-forest.mjs'
import {examples,config,calibrate} from './mistvale-evolution-inlet-quay-learn.mjs'
import {forecast} from './mistvale-evolution-inlet-quay-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-quay-mass.mjs')])
const initial=join(home,'..','inlet-quay','25dc0c8e4091a194a909d2cf76bce2771e750d4129fd7292ba0629b99d7932d2')
const root=join(home,'..','inlet-quay-mass',revision)
const simple=({i,seat,terrain,c,x,m,results})=>({i,seat,terrain,c,x,m,results})
const eq=assert.deepEqual

export function inspect(arms,rows){
  // Mirrors the eligibility condition in harbor-pair-forest, before
  // column sampling. Compare both possible cuts of the signed arm code.
  const minimum=Math.max(3,Math.min(16,Math.sqrt(rows.length)*.44))
  const cuts=arms.flatMap((_,i)=>[-1,0].map(cut=>{
    let left=0,right=0
    for(const {x,w} of rows){
      if(x[i]<=cut)left+=w
      else right+=w
    }
    return Math.min(left,right)
  }))
  return {minimum,largestMinority:Math.max(...cuts),eligible:cuts.filter(v=>v>=minimum).length}
}

export function run(verify){
  const prior=parameters(),ticket=get(initial,'ticket'),model=get(initial,'model'),plan=get(initial,'plan')
  const data=readData(184,204).map(simple),cal=readData(205,210).map(simple)
  guard(data,cal)
  eq([digest(data),digest(cal),digest(prior),digest(model),digest(plan),config],
    [plan.fitHash,plan.calHash,plan.shoal,ticket.model,ticket.plan,plan.config])
  const evaluate=()=>calibrate(cal.map(({i,c,x,m,results})=>({i,pred:forecast(model,prior,c,x,m),results})))
  const before=evaluate(),audit={}
  eq(before,ticket.tuning)
  for(const [key,rs] of Map.groupBy(data,t=>family(t.c))){
    const group=model.groups[key],trees=group.direction.trees.length
    if(trees){audit[key]={trees,changed:false};continue}
    const {arms,direction}=examples(rs,model.names)
    eq(arms,group.arms)
    const start=inspect(arms,direction)
    eq(start.eligible,0)
    // Express mass in per-arm units. Multiplying the ridge prior by the
    // same amount preserves every fixed-leaf prediction and split order.
    // Only the hard minimum leaf mass becomes less restrictive.
    const scale=arms.length
    for(const row of direction)row.w*=scale
    const after=inspect(arms,direction)
    group.direction=boost(direction,{...config,prior:config.prior*scale})
    const learned=group.direction.trees.length
    assert.ok(after.eligible>0&&learned>0)
    audit[key]={trees,changed:true,scale,start,after,learned}
  }
  const revised=evaluate()
  const summary={revision,source:digest(ticket),model:digest(model),train:plan.train,cal:plan.cal,
    scope:'Exploratory calibration only. Does not open historical batches or select a release.',
    audit,before,revised}
  save(root,'model',model,verify)
  save(root,'summary',summary,verify)
  console.log(root,JSON.stringify({audit,raw:revised.table.find(t=>t.rule.risk===0&&t.rule.margin===0),
    best:revised.table[0]}))
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  run(process.argv.includes('--verify'))
}
