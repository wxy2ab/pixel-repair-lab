// Offline allocation on the live stream of matched, complete trials.
// Only the first step per seat has a shared parent independent of the
// choices evaluated here. Never extrapolate to an unobserved child.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {constants,setPriority} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {root as input,total} from './mistvale-evolution-inlet-ladder-climb.mjs'
import {get,save,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {value} from './mistvale-evolution-inlet-selfplay-policy.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-rung-budget.mjs')].sort())
export const root=join(home,'rung-budget',revision)
export const pilot=24
const methods=['ranked','fixed','adaptive']
const blank=()=>({first:0,hit:0,orders:0,started:0,complete:0,partial:0,rounds:0,losses:0})
const initial=()=>({maps:0,seats:0,parents:0,eligible:0,distinct:0,cap:0,selectedEarly:0,
  ranked:blank(),fixed:blank(),adaptive:blank()})
export function allocate(trials,b,index){
  const report=blank(),sequence=[index,...trials.map((_,i)=>i).filter(i=>i!==index)]
  let remaining=2*b.actions
  for(const i of sequence){
    if(!remaining)break
    const t=trials[i],cost=t.y.actions
    assert.ok(Number.isSafeInteger(cost)&&cost>0)
    report.started++
    report.orders+=Math.min(cost,remaining)
    if(cost>remaining){report.partial++;break}
    remaining-=cost
    report.complete++
    if(!improves(b,t.y))continue
    report.hit=1;report.first=+(report.started===1)
    report.rounds=b.rounds-t.y.rounds;report.losses=b.losses-t.y.losses
    return {report,link:t.link}
  }
  return {report,link:null}
}
export function decision(weights,m,b,options){
  // The projection deliberately excludes terminal results, receipts and
  // the new branch length. Both permutations use the same remaining order.
  const fixed=options.findIndex(t=>t.fixed),ranked=options.findIndex(t=>t.ranked)
  assert.ok(fixed>=0&&ranked===0)
  const a=options[fixed],z=options[ranked]
  const v=[1,+(m.players===2),+(m.players===4),+(m.config.mode==='city'),
    +(m.config.victory==='leaders'),Math.min(2,b.losses/50),b.rounds/50,
    (z.edit.round-a.edit.round)/b.rounds,+(a.edit.k===z.edit.k),+(a.edit.k==='protect'),
    Math.max(-2,Math.min(2,z.score-a.score))]
  assert.ok(v.every(Number.isFinite))
  const predicted=value(weights,v)
  return {fixed,ranked,adaptive:predicted>=0?fixed:ranked,v,predicted}
}
export function compare(row,m,weights){
  if(!row.start||!row.steps[0].trials.length)return null
  const {trials}=row.steps[0],b=row.start.y
  eq(row.steps[0].y,b)
  const options=trials.map(({fixed,ranked,score,edit})=>({fixed,ranked,score,edit}))
  const q=decision(weights,m,b,options)
  const arms=Object.fromEntries(methods.map(k=>[k,allocate(trials,b,q[k])]))
  // Reward a strict improvement first. If both orders achieve one, prefer
  // more savings and earlier termination at the identical instruction cap.
  const rate=t=>t.hit+.1*(t.rounds/b.rounds+t.losses/Math.max(1,b.losses))-.05*t.orders/(2*b.actions)
  const label=q.fixed===q.ranked?null:{v:q.v,w:3/m.players,delta:rate(arms.fixed.report)-rate(arms.ranked.report)}
  return {seat:row.seat,link:row.start.link,cap:2*b.actions,q,arms,label}
}
export function train(history){
  return history.length?ridge(history,16,t=>[t.delta])[0]:null
}
function update(s,rows,picks){
  s.maps++
  s.seats+=rows.length
  s.parents+=rows.filter(r=>r.start).length
  for(const t of picks){
    s.eligible++;s.cap+=t.cap
    if(t.label){s.distinct++;s.selectedEarly+=+(t.q.adaptive===t.q.fixed)}
    for(const k of methods)for(const field in s[k])s[k][field]+=t.arms[k].report[field]
  }
}
export async function run(mode,n){
  const base=get(input,'plan'),verify=mode==='verify'
  eq(base.split,'search')
  assert.ok(['run','verify','follow'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=base.limit)
  const plan={revision,pilot,source:digest(base),split:base.split,limit:base.limit,
    protocol:'SEARCH. One root per eligible seat, identical archived pool and 2x parent action cap. Stop at the first strict improvement.'}
  const unlock=verify?()=>{}:lock(root)
  try{
    save(root,'plan',plan,verify)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let prev=plan.source,chain=digest(plan)
    const history=[],full=initial(),later=initial()
    for(let j=0;j<n;j++){
      if(stop())return
      while(!existsSync(join(input,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Missing SEARCH commit '+j)
        if(stop())return
        await wait(30000)
      }
      const seal=get(input,'closed-'+j),dir=join(input,'map-'+j)
      const t=get(dir,'ticket'),rows=get(dir,'rows'),{m}=t
      eq([seal.j,seal.chain,t.chain,seal.ticket,seal.rows,seal.delta],
        [j,prev,prev,digest(t),digest(rows),total(rows)])
      eq(rows.map(r=>[r.i,r.seat]),m.seats.map(s=>[m.i,s]))
      assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
      const policy=train(history),source=digest(seal)
      const picks=rows.map(r=>compare(r,m,policy)).filter(Boolean)
      for(const r of rows){
        if(!r.start)continue
        for(const a of r.steps[0].trials){
          const q=verified(dir,seal.ticket,m,r.seat,a.arm)
          eq([q.link,q.receipt.repairs,terminal(q.one.data,r.seat)],[a.link,0,a.y])
        }
      }
      const closed=existsSync(join(root,'closed-'+j+'.json'))
      const before=digest(history)
      update(full,rows,picks)
      if(j>=pilot)update(later,rows,picks)
      history.push(...picks.flatMap(t=>t.label?[t.label]:[]))
      if(history.length>2048)history.splice(0,history.length-2048)
      const result={j,chain,source,before,policy,picks,student:train(history),full,later}
      save(root,'closed-'+j,result,verify||closed)
      prev=source;chain=digest(result)
      if(!verify)console.log(j,full.eligible,full.distinct,full.adaptive.hit,later.eligible)
    }
    console.log(JSON.stringify({root,full,later}))
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?36000:1)))
}
