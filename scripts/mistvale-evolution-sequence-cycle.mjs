// Three disjoint stores: original training trajectories, precommitted
// player and optimizer decisions, and measured branches. No evaluation
// data can be added to this training loop.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home,book as source} from './mistvale-evolution-sequence-source.mjs'
import {book,run as trials,setup} from './mistvale-evolution-sequence-games.mjs'
import {book as early} from './mistvale-evolution-crossfire-games.mjs'
import {book as late} from './mistvale-evolution-crossfire-late.mjs'
import {features,select,order,learn,portable} from './mistvale-evolution-sequence-learn.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const revision=version([import.meta.url,...['sequence-learn','sequence-source','sequence-games','sequence-plan',
  'sequence-driver','campaign-stats','crossfire-games','crossfire-late','pivot-learn'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const label=t=>[t.terrain,t.i,t.seat,t.players,t.index]
export function prepare(n,model,previous){
  const db=source(n),a=early(n),b=late(n),sim=setup(n)
  const plan={revision,n,previous,model:digest(model),games:sim.key,
    original:db.summary.hash,hunt:a.summary.hash,wait:b.summary.hash}
  const key=digest(plan),dir=join(home,'cycle',key)
  const choices=db.rows.map((t,j)=>{
    const first=a.rows[j],saved=b.rows[j]
    for(const o of [first,saved]){
      assert.deepEqual(label(t),label(o))
      assert.deepEqual(o.results.base,t.source)
    }
    const p=t.point?.proposal,x=features(p,t.team,t.players)
    const available={team:!!t.team,solo:!!t.team,hunt:!!first.trials.hunt,wait:!!saved.trials.cover,pass:!!first.trials.pass}
    return {i:t.i,seat:t.seat,available,x,choice:select(model,p,t.team,t.players),
      order:order(model,x,available,t.source.win)}
  })
  return {db,a,b,sim,choices,plan,key,dir}
}
export function finish(o,model,games){
  const {db,a,b,choices,key}=o
  const rows=games.rows.map((t,j)=>{
    const {i,seat,index,terrain,players}=t
    assert.deepEqual(label(t),label(db.rows[j]))
    assert.deepEqual(t.results.base,db.rows[j].source)
    assert.deepEqual(t.team,db.rows[j].team)
    const r={...t.results,hunt:a.rows[j].results.hunt,pass:a.rows[j].results.pass,wait:b.rows[j].results.cover}
    const results={...r,learned:r[choices[j].choice]}
    return {i,seat,index,terrain,players,...choices[j],results}
  })
  const next=learn(model,rows),player=portable(next)
  const play=report(rows,['base','hunt','wait','solo','team','learned'])
  const result={key,hash:digest(rows),trials:games.summary.hash,model:digest(next),player:digest(player),play}
  return {rows,next,player,result}
}
export function advance(n,model,previous,verify=false){
  const o=prepare(n,model,previous),{dir,choices,key,sim}=o
  if(!existsSync(join(dir,'commit.json'))&&n!==33)
    assert.ok(!existsSync(join(sim.dir,'plan.json')),'Unannounced trials')
  write(dir,'plan',o.plan,verify)
  write(dir,'before',model,verify)
  write(dir,'choices',choices,verify)
  write(dir,'commit',{key,hash:digest(choices)},verify)
  return o
}
export function history(end){
  const list=[]
  let model={},prev=null
  for(let n=33;n<=end;n++){
    const o=advance(n,model,prev,true)
    const z=finish(o,model,book(n))
    for(const [k,v] of Object.entries({rows:z.rows,after:z.next,player:z.player,summary:z.result}))write(o.dir,k,v,true)
    list.push({...z,dir:o.dir,n,key:o.key})
    model=z.next
    prev=digest(z.result)
  }
  return list
}
export async function cycle(end,workers,verify=false){
  assert.ok(Number.isInteger(end)&&end>=33&&end<=42)
  assert.ok(Number.isInteger(workers)&&workers>=1)
  const release=verify?()=>{}:lock(join(home,'cycle'))
  const seen=new Set()
  let model={},prev=null
  try{
    for(let n=33;n<=end;n++){
      const o=advance(n,model,prev,verify)
      for(const t of new Set(o.db.rows.map(t=>t.terrain))){
        assert.ok(!seen.has(t))
        seen.add(t)
      }
      const ready=existsSync(join(o.sim.dir,'summary.json'))
      console.log(JSON.stringify({n,before:o.key,ready,weights:digest(model),order:digest(o.choices)}))
      if(!ready){
        assert.ok(!verify&&n!==33)
        await trials(n,false,workers)
      }
      const games=book(n),z=finish(o,model,games)
      const {rows,next,player,result}=z
      for(const [k,v] of Object.entries({rows,after:next,player,summary:result}))write(o.dir,k,v,verify)
      model=next
      prev=digest(result)
      console.log(JSON.stringify({n,after:prev,wins:Object.fromEntries(Object.entries(result.play.all.arms).map(([k,v])=>[k,v.wins]))}))
    }
  }finally{release()}
}
if(import.meta.main)await cycle(Number(process.argv[2]),Number(process.env.SEQ_WORKERS||3),process.argv.includes('--verify'))
