// The training sample depth and the secondary panel are fixed here. Do not
// use this panel a second time to evaluate a later depth or a runner-up.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {simulation,extendedBatch} from './mistvale-evolution-workers.mjs'
import {verifyGame} from './mistvale-evolution-compass-river-check.mjs'
import {assess} from './mistvale-evolution-crossfire-river-cycle.mjs'
import {compare} from './mistvale-evolution-concert-repair-trial.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,panel,inspect} from './mistvale-evolution-truce-fit-source.mjs'
import {acquire,blueprint,pool,file} from './mistvale-evolution-truce-fit-active.mjs'
const revision=version([import.meta.url,...['truce-fit-active','truce-fit-source','crossfire-river-cycle',
  'concert-repair-trial','compass-river-check','workers','jobs'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function decision(score,active){
  if(active<6||score.changed<4)return 'expand-independent-training-coverage'
  if(score.net<0||score.extraTimeouts>0||score.slow)return 'retire-and-refill'
  if(!score.net||score.gate.scoreDelta<=0)return 'obtain-more-training-labels'
  return 'independent-training-replication'
}
export function outcome(t,trigger,game){
  const {row,job,sides,stage,id,seed}=t
  const base=row.root
  assert.equal(!!trigger,!!game)
  const candidate=game?verifyGame(game,job,row.terrain):base
  const first=game?compare(row.trace,game.trace,trigger,job.seat):null
  assert.equal(!!first,base.hash!==candidate.hash)
  return {id,seed,stage,sides,seat:job.seat,terrain:row.terrain,base,candidate,trigger,first,
    control:t.receipt,proof:game?digest(game):null}
}
export async function forward({threads=2,verify=false,progress=()=>{}}={}){
  assert.ok([1,2].includes(threads))
  const fit=await acquire({waves:2,verify:true,threads})
  assert.equal(fit.selection.k,2)
  const model=fit.selection.model,{design}=blueprint()
  const replay=fit.labels.filter(t=>t.reused)
  const protocol={revision,engine:simulation(),fit:fit.key,waves:2,selected:fit.previous,model,
    scope:'35,36; champion; sides 2,3,4; local indices [5,9)',replay:digest(replay),trainingOnly:true,promotion:false}
  const key=digest(protocol),folder=join(home,'forward',key)
  const done=verify||existsSync(join(folder,'summary.json'))
  const release=done?()=>{}:lock(folder)
  try{
    // Freeze the policy before loading any held-out training trajectory.
    write(folder,'selection',protocol,done)
    const training=panel('fit',design.proposals)
    const controls=panel('holdout',[model])
    assert.equal(controls.length,24)
    const seeds=new Set(),terrain=new Set()
    for(const c of [...training,...controls]){
      assert.ok(!seeds.has(c.seed)&&!terrain.has(c.row.terrain))
      seeds.add(c.seed);terrain.add(c.row.terrain)
    }
    const menu=controls.map(t=>inspect(t,[model]))
    write(folder,'controls',menu,done)
    const todo=[]
    for(const label of replay){
      const c=training.find(t=>t.id===label.id),weights=design.proposals.find(t=>t.id===label.candidate).weights
      todo.push({type:'play',job:c.job,weights,file:file(folder,c.id,label.candidate)})
    }
    const active=menu.filter(t=>t.candidates[model.id].trigger)
    for(const t of active){
      const {job}=controls.find(c=>c.id===t.id)
      todo.push({type:'play',job,weights:model.weights,file:file(folder,t.id,model.id)})
    }
    const games=await extendedBatch({tasks:todo,pool,source:key,threads,verify:done,progress})
    let cursor=0
    // Independently re-run every recovered label from an actual fresh game.
    const repeated=replay.map(label=>{
      const t=training.find(c=>c.id===label.id)
      const r=outcome(t,label.trigger,games[cursor++])
      assert.deepEqual(r.candidate,label.outcome)
      return {...r,model:label.candidate}
    })
    const rows=menu.map((t,i)=>{
      const {trigger,known}=t.candidates[model.id]
      const r=outcome(controls[i],trigger,trigger?games[cursor++]:null)
      if(known)assert.deepEqual(known,r.candidate)
      return r
    })
    assert.equal(cursor,todo.length)
    const by=fn=>Object.fromEntries([...Map.groupBy(rows,fn)].map(([k,g])=>[k,assess(g)]))
    const stats=assess(rows)
    const summary={key,selected:fit.previous,model:model.pair,rows:digest(rows),origin:digest(menu),
      replayHash:digest(repeated),repeated:repeated.length,active:active.length,stats,
      stages:by(t=>t.stage),sides:by(t=>t.sides),next:decision(stats,active.length),trainingOnly:true,promotion:false}
    write(folder,'checked',repeated,done);write(folder,'results',rows,done);write(folder,'summary',summary,done)
    return {folder,summary}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},threads:{type:'string'},resume:{type:'boolean'}}})
  const threads=Number(v.threads??2)
  assert.ok(!(v.resume&&v.verify))
  if(v.resume)await acquire({waves:2,threads,progress:(k,i,n)=>console.error('wave',k,i+'/'+n)})
  const {folder,summary:s}=await forward({threads,verify:v.verify,progress:(i,n)=>console.error(i+'/'+n)})
  console.log(folder,s.model,s.repeated,s.active,s.stats,s.next)
}
