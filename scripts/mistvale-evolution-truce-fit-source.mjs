// Train-only active sampling. No game verdict is ever passed to a controller.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {root,version,unpack} from './mistvale-evolution-jobs.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {checkRow} from './mistvale-evolution-quota-labels.mjs'
import {prepare} from './mistvale-evolution-compass-river-check.mjs'
import {mark,source} from './mistvale-evolution-concert-repair-trial.mjs'
import {encode,home as history} from './mistvale-evolution-concert-repair-fit.mjs'
import {resultReceipt,fillQueue,keyTrial} from './mistvale-evolution-concert-repair-next.mjs'
import {ledger} from './mistvale-evolution-bastion-river.mjs'
import {signature} from './mistvale-evolution-river-distinct.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {census} from './mistvale-evolution-river-refresh-scan.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
export const home=join(root,'training/mistvale/evolution/truce-fit')
export const revision=version([import.meta.url,...['concert-repair-trial','concert-repair-fit','concert-repair-next',
 'bastion-river','bastion-river-queue','river-distinct','river-refresh-scan','compass-river-check','quota-labels'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const anchor=join(history,'trials',keyTrial)
export const get=(dir,name)=>read(join(dir,name+'.json'))
export function eligibility(){
  const prior=ledger(36),{plan,rows}=source(),receipt=resultReceipt()
  assert.equal(prior.source,plan.source)
  const incumbent=signature(prior.champion)
  assert.equal(incumbent,receipt.incumbent)
  const candidate={...plan.original,stage:37}
  const fitHistory=Array.from({length:10},(_,i)=>{
    const stage=i+27,path=stagePath(river,stage),fit=get(path,'fit'),commit=get(path,'summary')
    assert.equal(commit.hashes.fit,digest(fit))
    assert.equal(commit.champion,0)
    assert.equal(commit.source,prior.source)
    return {stage,source:prior.source,incumbent,fit:signature(fit.model)}
  })
  const queue=fillQueue({prior,candidate,scores:plan.scores,fitHistory,receipts:[receipt]})
  const fresh=new Set(queue.queue.options.filter(t=>t.action==='new').map(t=>t.key))
  const proposals=plan.scores.alternatives.filter(t=>t.eligible).flatMap(t=>{
    const weights=encode(t.pair,37),id=signature(weights)
    return fresh.has(id)?[{pair:t.pair,weights,id}]:[]
  })
  assert.ok(proposals.length>=2)
  assert.deepEqual(proposals[0].weights,queue.model)
  return {prior,receipt,proposals,queue,rows}
}
export function split(slots,group){
  assert.ok(['fit','holdout'].includes(group))
  return [2,3,4].flatMap(n=>{
    const jobs=slots.filter(t=>t.rival==='champion'&&t.config.sides===n).toSorted((a,b)=>a.i-b.i)
    assert.ok(jobs.length>=9)
    return group==='fit'?jobs.slice(0,5):jobs.slice(5,9)
  }).toSorted((a,b)=>a.i-b.i)
}
export function panel(group,proposals){
  const controls=[],seeds=new Set(),terrain=new Set()
  const {rows}=source()
  for(const r of rows){seeds.add(r.seed);terrain.add(r.terrain)}
  const previous=get(anchor,'design'),games=get(anchor,'games'),menu=get(anchor,'triggers')
  assert.equal(digest(previous),keyTrial)
  const sig=get(anchor,'summary')
  assert.equal(digest(games),sig.games);assert.equal(digest(menu),sig.menu)
  if(group==='holdout')for(const row of games){seeds.add(row.seed);terrain.add(row.terrain)}
  for(const stage of [35,36]){
    const db=prepare({stage})
    assert.equal(db.plan.engine,simulation())
    assert.deepEqual(db.pool.champion,{schema:1,stage:0,heads:{}})
    const jobs=split(db.plan.slots.map(t=>t.job),group)
    if(group==='fit')assert.deepEqual(jobs,previous.panels.find(p=>p.stage===stage).assigned.map(x=>x.job))
    for(const job of jobs){
      const key=digest([db.plan.search,'search',job,undefined,db.plan.budget])
      const row=unpack({key,job,file:db.searchFile(job.i)})
      checkRow(row,job,db.plan.budget)
      const {seed,sides}=job.config
      assert.ok(!seeds.has(seed)&&!terrain.has(row.terrain))
      seeds.add(seed);terrain.add(row.terrain)
      const {probe,...slot}=job
      const id=stage+'-'+job.i
      if(group==='fit'){
        const old=games.find(t=>t.stage===stage&&t.i===job.i)
        assert.deepEqual(old.outcomes.base,row.root)
        assert.equal(old.terrain,row.terrain)
      }
      controls.push({id,key,stage,job:slot,sides,seed,receipt:digest(row),row,
        old:group==='fit'?menu.find(t=>t.stage===stage&&t.i===job.i):null})
    }
  }
  return controls
}
export function exact(row,node,trigger){
  if(!trigger)return null
  let answer=null
  for(const path of [row,row.probe].filter(Boolean))for(const t of path.trials){
    if(t.kind!=='strategy'||t.parent!==-1||t.offset!==trigger.offset||t.prefix!==trigger.prefix||
      t.choice!==trigger.choice||t.round!==trigger.round)continue
    assert.equal(t.naturalIndex,0)
    assert.deepEqual(t.a.x,node.options[trigger.choice].x)
    assert.deepEqual(t.b.x,node.options[0].x)
    assert.equal(t.b.name,trigger.from);assert.equal(t.a.name,trigger.to)
    if(answer)assert.deepEqual(answer,t.after)
    else answer=t.after
  }
  return answer
}
export function inspect(control,proposals){
  const {row,id,receipt,stage,sides,old,seed}=control
  const nodes=census(row)
  if(old)assert.equal(digest(nodes),old.checksum)
  const candidates=Object.fromEntries(proposals.map(({id,weights})=>{
    const trigger=mark(nodes,weights)
    const node=trigger&&nodes.find(t=>t.offset===trigger.offset)
    return [id,{trigger,known:exact(row,node,trigger)}]
  }))
  return {id,stage,sides,seed,receipt,base:row.root,terrain:row.terrain,checksum:digest(nodes),candidates}
}
export function scan(verify=false){
  const {prior,receipt,proposals,queue}=eligibility()
  const plan={revision,engine:simulation(),prior:prior.tip,receipt,proposals,queue,trainingOnly:true,
    design:{stages:[35,36],sides:[2,3,4],rival:'champion',order:'i ascending',fit:[0,5],holdout:[5,9]}}
  const key=digest(plan),folder=join(home,'source',key)
  const done=verify||existsSync(join(folder,'summary.json')),release=done?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,done)
    const controls=panel('fit',proposals)
    const samples=controls.map(t=>{
      const row=inspect(t,proposals)
      write(join(folder,'scan'),t.id,row,done)
      return row
    })
    const summary={key,hash:digest(samples),rows:samples.length}
    write(folder,'samples',samples,done);write(folder,'summary',summary,done)
    return {folder,plan,samples,summary}
  }finally{release()}
}
if(import.meta.main){
  const {plan,samples,summary}=scan(process.argv.includes('--verify'))
  console.log(summary)
  for(const {pair,id} of plan.proposals)console.log(pair,[2,3,4].map(n=>[true,false].map(win=>{
    const g=samples.filter(t=>t.sides===n&&t.base.win===win&&t.candidates[id].trigger)
    return g.length+'/'+g.filter(t=>t.candidates[id].known).length
  })))
}
