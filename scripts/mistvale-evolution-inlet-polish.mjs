// Replay an archived victory under its original opening and opponent. Only
// the designated turns change. Every trial, even a defeat, has a receipt.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runOne,opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {root as grid,actor} from './mistvale-evolution-inlet-grid.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {improves,amend} from './mistvale-evolution-inlet-revisit-rank.mjs'
import {schedule,suggest,update} from './mistvale-evolution-inlet-polish-rank.mjs'
import {options,revised} from './mistvale-evolution-inlet-polish-play.mjs'

const revision=version([...sources('mistvale-evolution-inlet-polish.mjs')])
export const root=join(home,'polish',revision)
export function stages(first,last){
  const inputs=[]
  for(let index=first;index<=last;index++){
    const stamp=get(grid,'batch-'+index),dir=join(grid,String(index),stamp.grid)
    const plan=get(dir,'plan'),rows=get(dir,'rows')
    assert.deepEqual([digest(plan),digest(rows),plan.index,plan.config.split,plan.config.engine,plan.config.opponent],
      [stamp.grid,stamp.hash,index,'search',environment(),opponent])
    assert.deepEqual(rows.map(t=>[t.i,t.seat,t.group]),plan.tasks.map(t=>[t.i,t.seat,t.group]))
    inputs.push({index,stamp,plan,rows,dir,grid:stamp.grid})
  }
  validate(inputs.flatMap(t=>t.plan.maps),'search')
  return inputs
}
function study(M,mask,source,job,model,folder,key,state,verify){
  const {arm,i,seat,group,j}=job,map=source.plan.maps.find(t=>t.i===i)
  const build=actor(group,arm,source.plan.config)
  const {attempts,hits}=state
  const current=hits.at(-1)
  let item=current?verified(folder,key,map,seat,current.label):artifact(source,j,arm)
  let best=current?.after??job.y,edits=current?.edits??[],points
  assert.deepEqual([item.link,terminal(item.one.data,seat),best.win],[current?.link??job.link,best,true])
  const start=attempts.length
  let remaining=3
  while(remaining-->0){
    const data=item.one.data
    points??=options(M,mask,map,seat,data,edits)
    const a=suggest(model,group,best,points,attempts)
    if(!a){state.done=true;break}
    const label='v'+(attempts.length+1),next=amend(edits,{round:a.point.round,method:a.method})
    const fork=revised(build,next)
    const test=runOne(M,mask,map,seat,label,folder,key,fork,verify,verify)
    const out=test.one.data,offset=a.point.offset
    assert.equal(out.combat,data.combat)
    assert.deepEqual(out.trace.slice(0,offset),data.trace.slice(0,offset))
    assert.deepEqual(out.trace[offset],[seat,a.point.round,a.action])
    for(const t of test.one.orders[seat])assert.deepEqual(out.trace[t.offset],[seat,t.round,t.action])
    const after=terminal(out,seat),accepted=improves(best,after)
    assert.notEqual(after.hash,best.hash)
    const row={label,from:item.link,link:test.link,...a,before:best,after,edits:next,accepted,prior:digest(model)}
    write(folder,label,row,verify)
    console.log(JSON.stringify({i,seat,arm,label,round:a.point.round,method:a.method,accepted,
      win:after.win,rounds:after.rounds,losses:after.losses}))
    attempts.push(row)
    update(model,group,row)
    if(accepted){
      // The winner must also reproduce from the opening without the
      // historical observer, including the opponents' entire trajectory.
      if(!verify)runOne(M,mask,map,seat,label,folder,key,fork,true,true)
      item=test
      hits.push(row)
      edits=next
      points=null
      best=after
      remaining=Math.max(remaining,2)
    }
  }
  return attempts.slice(start)
}
export function run(budget,mode){
  assert.ok(['run','verify','plan'].includes(mode)&&Number.isSafeInteger(budget)&&budget>0)
  const verify=mode==='verify',inputs=stages(184,197),{jobs,seats}=schedule(inputs)
  const spec={revision,split:'search',inputs:inputs.map(t=>t.stamp),jobs,seats}
  const key=digest(spec)
  write(root,'plan',spec,verify)
  console.log(JSON.stringify({revision,key,seats,jobs:jobs.length,mode}))
  if(mode==='plan')return
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),release=verify?()=>{}:lock(root)
  try{
    const model={},states=jobs.map(()=>({hits:[],attempts:[],done:false}))
    let chain=key,seen=0,changed=0,multiple=0,tries=0,accepted=0,losses=0,rounds=0
    for(let epoch=1;states.some(t=>!t.done);epoch++){
      for(const [id,job] of jobs.entries()){
        const state=states[id]
        if(state.done)continue
        const name='visit-'+(++seen),folder=join(root,'g'+id)
        const closed=existsSync(join(root,name+'.json'))
        if(verify&&!closed)throw Error('No sealed '+name)
        const before=state.hits.length
        let tests
        if(closed&&!verify){
          const t=get(root,name)
          assert.deepEqual([t.id,t.chain,t.epoch],[id,chain,epoch])
          state.done=t.done
          tests=t.labels.map(label=>get(folder,label))
          for(const row of tests){
            assert.equal(row.prior,digest(model))
            state.attempts.push(row)
            if(row.accepted)state.hits.push(row)
            update(model,job.group,row)
          }
        }else tests=study(M,mask,inputs[job.index-184],job,model,folder,key,state,verify)
        if(!before&&state.hits.length)changed++
        if(before<2&&state.hits.length>=2)multiple++
        for(const t of tests)if(t.accepted){
          losses+=t.before.losses-t.after.losses
          rounds+=t.before.rounds-t.after.rounds
          accepted++
        }
        tries+=tests.length
        const report={id,epoch,chain,labels:tests.map(t=>t.label),hash:digest(tests),done:state.done,
          model,totals:{seen,tries,accepted,changed,multiple,losses,rounds}}
        write(root,name,report,verify||closed)
        chain=digest(report)
        if(!closed||verify)console.log(JSON.stringify({id,epoch,...report.totals}))
        if(seen>=budget)return
      }
    }
    write(root,'summary',{chain,seen,tries,accepted,changed,multiple,losses,rounds,model},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??Number.MAX_SAFE_INTEGER),process.argv[3]?.replace(/^--/,'')??'run')
