// Hold the board, seat, opponent and random streams fixed. Switch only the
// earliest changed assist, then release control to the policy again.
import assert from 'node:assert/strict'
import {M} from './mistvale-v1312-runtime.mjs'
import {schedule,battle} from './arena-mistvale-v1312.mjs'
import {panel,json,write} from './mistvale-v1312-data.mjs'
import {panel as prior} from './mistvale-v1311-data.mjs'

const original=M.v1312Turn
function run(key,job,mode){
  const changes=[]
  M.v1312Turn=(view,model)=>original(view,{...model,assist(rows){
    const a=M.v1311Pick(rows),b=M.v1312Pick(rows,model.weights)
    const first=changes.length===0
    if(a!==b){
      const select=i=>i<0?null:rows[i].cast
      const plan=rows[b]??rows[a],x=plan.x
      changes.push({round:view.round,prior:select(a),current:select(b),attack:plan.attack,
        gain:x.gain,net:x.net,missHeal:x.missHeal??0,alternative:x.altAttack})
    }
    if(mode==='undo')return first?a:b
    if(mode==='only')return first?b:a
    return b
  }})
  try{
    const r=battle(job,key,'final'),{rounds,winner,reason,hp,lordHP}=r.result
    return {changes,commands:r.actionsSHA256,rounds,winner,reason,hp,lordHP}
  }finally{M.v1312Turn=original}
}
function check(t){
  const key='old-'+t.league,find=list=>list.find(r=>r.config.seed===t.seed&&r.seat===t.seat)
  const job=find(schedule(key)),ref=find(panel(key+'/final')),prev=find(prior(t.league+'/final'))
  const base=run(key,job,'full')
  assert.equal(base.commands,ref.actionsSHA256)
  assert.ok(base.changes.length)
  const undo=run(key,job,'undo'),only=run(key,job,'only')
  for(const alt of [undo,only])assert.deepEqual(alt.changes[0],base.changes[0])
  const same=undo.commands===prev.actionsSHA256
  return {seed:t.seed,seat:t.seat,base,undo,only,undoMatchesPrevious:same}
}
if(import.meta.main){
  const result=json('timeout').games.filter(t=>t.all.end.status==='majority').map(check)
  assert.equal(result.length,2)
  write('contrast',result)
  for(const r of result)console.log(r.seed,r.base.changes[0].round,r.base.reason,r.undo.reason,r.only.reason,r.undoMatchesPrevious)
}
