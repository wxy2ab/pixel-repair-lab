// Recreate only public observations up to (but not including) the first
// changed order. Ground truth is loaded independently after inference.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {packed,compress,version,root} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'

const area=join(root,'training/mistvale/evolution')
export const home=join(area,'beacon-area')
export const train=Object.freeze([12,8,9]),test=Object.freeze([10,11,13])
const fore='151abefb3d6f5de0a12798279b05ad63079aae51fb8729ad69d5935e769c9f9a'
const data='95aabe2c0dbc14dd362e9e0b256c528db5ee06cd0a2338c49a9e118ca26f2c53'
const forest='b60f4026e3afd0367567acbef15529d9a2fe6ffc29d0f4563970db2b8d980191'
const get=(d,name)=>read(join(d,name+'.json'))
export const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',
  ...['runtime','jobs','known-forts','routing-boards','rendezvous-sight','maneuver-intent','rendezvous-zones',
    'beacon-forecast','beacon-data'].map(k=>'mistvale-evolution-'+k+'.mjs')])

export function permission(index,seal){
  if(train.includes(index))return
  assert.ok(test.includes(index)&&/^[a-f0-9]{64}$/.test(seal??''),'Held batch requires sealed predictor')
  const dir=join(home,'fit',seal),plan=get(dir,'plan'),model=get(dir,'model')
  assert.equal(plan.source,revision)
  assert.equal(digest([plan,model]),seal)
  assert.equal(get(dir,'seal').key,seal)
  assert.deepEqual(plan.train,train)
  assert.deepEqual(plan.test,test)
}
function snapshot(M,proof,record,decision,model){
  const {config,seat,terrain}=proof.row,{data:base,log}=record
  const {offset,round}=decision
  assert.equal(proof.row.split,'search')
  assert.ok(config.seed>0&&config.seed<0x80000000)
  assert.deepEqual(base.trace[offset],[seat,round,decision.prior])
  const game=open(config),frames=[]
  const view=()=>{const v=game.view();v.config.seed=0;return sighting(M,v)}
  try{
    assert.equal(game.s.rng=game.s.rng>>>0,base.combat)
    assert.equal(digest(M.mapOf(game.view()).tiles),terrain)
    let start=true
    for(let j=0;j<=offset;j++){
      const [actor,r,a]=base.trace[j]
      assert.equal(actor,game.side)
      assert.equal(r,game.s.round)
      if(start&&actor===seat){
        frames.push(view())
        if(frames.length>3)frames.shift()
      }
      if(j===offset)break
      game.act(a)
      start=a.kind==='end'||game.side!==actor
    }
    assert.equal(frames.at(-1).round,round)
    const teams=intentions(model,frames)
    assert.deepEqual(teams,log.find(t=>t.round===round).teams)
    const frame=view()
    assert.equal(frame.players,config.sides)
    return {frame,frames,teams}
  }finally{game.dispose()}
}
export function inputs(index,{seal,verify=false}={}){
  permission(index,seal)
  const raw=trainingBoards(index,{worker:true})
  const dir=join(area,'beacon','data',data,String(index)),plan=get(dir,'plan'),receipt=get(dir,'seal')
  assert.equal(plan.index,index)
  assert.equal(plan.revision,data)
  assert.equal(receipt.plan,digest(plan))
  const lineage=get(join(area,'compass','games',plan.base),'plan')
  assert.equal(digest(lineage),plan.base)
  assert.equal(lineage.index,index)
  assert.deepEqual(plan.maps,lineage.maps)
  const parent=join(area,'council','games',lineage.source),control=get(parent,'plan')
  assert.equal(digest(control),lineage.source)
  assert.equal(control.split,'search')
  assert.deepEqual(control.sources[0].tasks,raw.tasks)
  const model=join(area,'maneuver-intent',forest),weights=get(model,'model')
  assert.equal(digest([get(model,'plan'),weights]),plan.intent)
  assert.equal(control.model,plan.intent)
  const source={revision,index,receipt,design:raw.hash,model:plan.intent}
  const key=digest(source),file=join(home,'public',key+'.json.gz')
  if(!verify&&!existsSync(file)){
    const original=get(dir,'rows')
    assert.equal(digest(original),receipt.hash)
    const M=runtime(),undo=installKnownForts(M)
    try{
      const rows=[]
      for(const [j,t] of original.entries()){
        if(!t.decision)continue
        const {i,seat,players,terrain,decision}=t,task=raw.tasks[j],proof=raw.load(task)
        assert.deepEqual(task,{i,players,seat})
        assert.equal(terrain,proof.row.terrain)
        const record=packed(join(parent,'games',i+'-'+seat+'.json.gz'))
        const id=digest([lineage.source,task])
        assert.equal(record.link,digest([id,proof,record.data,record.log]))
        assert.equal(record.data.hash,t.base.hash)
        const x=snapshot(M,proof,record,decision,weights.x)
        rows.push({i,seat,terrain,x})
      }
      compress(file,{key,rows,hash:digest(rows)})
    }finally{undo()}
  }
  const {key:id,rows,hash}=packed(file)
  assert.equal(id,key)
  assert.equal(hash,digest(rows))
  assert.equal(rows.length,receipt.active)
  return {index,rows,source,key,hash,maps:plan.maps}
}
export function labels(db,seal){
  const {index,source}=db
  permission(index,seal)
  const dir=join(area,'beacon','forecast',fore,String(index))
  const plan=get(dir,'plan'),summary=get(dir,'summary'),rows=get(dir,'rows')
  assert.equal(plan.revision,fore)
  assert.equal(plan.index,index)
  assert.equal(plan.horizon,4)
  assert.equal(plan.radius,4)
  assert.deepEqual(plan.seal,source.receipt)
  assert.equal(digest(plan),summary.key)
  assert.equal(digest(rows),summary.hash)
  const identity=({i,seat,terrain})=>[i,seat,terrain]
  assert.deepEqual(rows.map(identity),db.rows.map(identity))
  return {rows,hash:summary.hash,key:summary.key}
}
if(import.meta.main)for(const index of train){
  const db=inputs(index)
  console.log(index,db.key,db.rows.length,labels(db).hash)
}
