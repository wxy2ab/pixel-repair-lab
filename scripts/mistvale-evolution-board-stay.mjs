// Repeat the pass experiment, now reserving the chosen post through the
// end of this turn. Only this player's policy gets a private view with
// no further movement budget for that unit. The board and combat are real.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {source} from './mistvale-evolution-fork-source.mjs'
import {rollout,validate,terminal} from './mistvale-evolution-fork-play.mjs'
import {plan} from './mistvale-evolution-board-pass.mjs'
import {open} from './mistvale-v138-ffa.mjs'

const files=['mistvale-evolution-board-pass.mjs','mistvale-evolution-fork-source.mjs','mistvale-evolution-fork-play.mjs']
const dir=join(root,'training/mistvale/evolution/board/stay',version([import.meta.url,...files]))

export function reserve(M,seat,round,post){
  function turn(v,model){
    if(v.seat!==seat||v.round!==round||!v.units.some(u=>!u.side&&u.id===post.id&&!M.distance(u,post)))
      return M.v1313Turn(v,model)
    let done=false
    const view=live=>({...live,units:live.units.map(u=>u.id===post.id?
      {...u,mp:0,acted:done||u.acted}:u)})
    let driver=M.v1313Turn(view(v),model)
    return {...driver,next(live=v){
      let action=driver.next(view(live))
      // The public path overlay can still offer a legal continuation after
      // a promotion. Discard its dependent attack and replan all other units.
      if(action?.kind==='move'&&action.id===post.id){
        done=true
        driver=M.v1313Turn(view(live),model)
        action=driver.next(view(live))
        assert.ok(action?.kind!=='move'||action.id!==post.id,'The replanned order abandons the post')
      }
      return action
    }}
  }
  return Object.assign(Object.create(M),{v1313Turn:turn})
}
function finish(M,record,point,arm,data){
  const {config,seat}=record.proof.row,post=point.options[arm][0]
  const game=open(config)
  try{
    game.s.rng=game.s.rng>>>0
    for(const [i,[k,r,a]] of data.trace.entries()){
      assert.equal(k,game.side)
      assert.equal(r,game.s.round)
      if(i>point.offset&&k===seat&&r===point.round&&a.kind==='end'){
        const u=game.view().units.find(t=>t.id===post.id)
        return !u?'absent':M.distance(u,post)?'moved':'present'
      }
      game.act(a)
      if(i>point.offset&&(game.side!==seat||game.s.phase!=='playing'))break
    }
    return 'interrupted'
  }finally{game.dispose()}
}
export function testPost(M,db,task,verify){
  const record=db.load(task),{base}=record,point=plan(M,record)
  assert.ok(point,'Expected a paired approach on this map')
  const row={source:db.key,task,point,original:terminal(base,task.seat)}
  const restore=installKnownForts(M)
  try{
    for(const arm of ['side','hold']){
      const id=digest([db.key,base.hash,point,arm]),file=join(dir,id+'.json.gz')
      const driver=reserve(M,task.seat,point.round,point.options[arm][0])
      if(verify)assert.ok(existsSync(file))
      if(!existsSync(file)){
        const data=rollout(driver,record,point,arm)
        compress(file,{id,data,hash:digest(data)})
      }
      const {id:key,hash,data}=packed(file)
      assert.equal(key,id)
      assert.equal(hash,digest(data))
      if(verify)assert.equal(hash,digest(rollout(driver,record,point,arm)))
      row[arm]={id,...validate(base,task.seat,point,arm,data),end:finish(M,record,point,arm,data)}
    }
    write(dir,'7-'+task.i,row,verify)
    return row
  }finally{restore()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{ids:{type:'string'},verify:{type:'boolean'}}})
  const ids=(v.ids??'4,47,53,56,99,119').split(',').map(Number),M=runtime(),db=source()
  assert.ok(new Set(ids).size===ids.length&&ids.every(i=>db.tasks[i]?.i===i))
  for(const i of ids){
    const row=testPost(M,db,db.tasks[i],v.verify)
    console.log(JSON.stringify({i,arms:[row.side,row.hold].map(t=>[t.end,t.win,t.rounds,t.losses])}))
  }
}
