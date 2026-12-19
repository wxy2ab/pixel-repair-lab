// Recompute every changed launch using the protected live controller,
// including the losses. Link the actual game back to its paired result.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources,native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {root as grid,alive,actor} from './mistvale-evolution-inlet-grid.mjs'
import {root as learner,panel} from './mistvale-evolution-inlet-horizon.mjs'
import {path,liveDriver} from './mistvale-evolution-inlet-grid-player.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
const revision=version([...sources('mistvale-evolution-inlet-horizon-live.mjs')])
export const root=join(home,'launch',revision)
export function checkBatch(index,M,mask,verify){
  const name='batch-'+index,record=get(learner,name),s=panel(index)
  const {models,tests,meta}=record
  assert.deepEqual([meta.seal,meta.stamp,meta.film,meta.hash,meta.index],[s.seal,s.stamp,s.film,digest(models),index])
  const dir=join(grid,String(index),s.stamp.grid),plan=get(dir,'plan')
  assert.equal(digest(plan),s.stamp.grid)
  const jobs=[]
  for(const [j,t] of s.rows.entries()){
    const a=path(models.launch,t.group,t.windows)
    assert.deepEqual([tests[j].i,tests[j].seat,tests[j].picks.grid,tests[j].picks.launch],[t.i,t.seat,t.former,a])
    if(t.former!==a)jobs.push({j,a})
  }
  const spec={revision,index,meta,jobs},key=digest(spec),out=join(root,String(index),key)
  const closed=existsSync(join(root,name+'.json'))
  write(out,'plan',spec,verify||closed)
  const rows=closed&&!verify?get(out,'rows'):jobs.map(({j,a})=>{
    const t=s.rows[j],{i,seat,group,windows}=t,map=plan.maps.find(m=>m.i===i)
    const drive=(P,ctx,base,emit)=>liveDriver(P,ctx,base,emit,group,models.launch,k=>actor(group,k,plan.config))
    const {one,link}=runOne(M,mask,map,seat,'launch',out,key,drive,verify,false)
    const target=artifact({dir,plan,grid:s.stamp.grid},j,a)
    assert.equal(target.link,t.links[a])
    assert.deepEqual(one.data.trace,target.one.data.trace)
    assert.deepEqual(terminal(one.data,seat),t.results[a])
    const steps=one.observations.filter(q=>q.value.stage==='routing')
    for(const {offset,value:{window,x}} of steps)assert.deepEqual([offset,x],[windows[window].offset,windows[window].x])
    assert.ok(steps.length)
    return {i,seat,a,link,expected:target.link,actions:one.data.trace.length}
  })
  assert.equal(rows.length,jobs.length)
  const stats={index,key,games:rows.length,actions:rows.reduce((s,t)=>s+t.actions,0),hash:digest(rows)}
  write(out,'rows',rows,verify||closed)
  write(root,name,stats,verify||closed)
  return stats
}
if(import.meta.main){
  const index=Number(process.argv[2]??210),mode=process.argv[3]?.replace(/^--/,'')??'run'
  assert.ok(Number.isInteger(index)&&index>=187&&index<=210&&['run','follow','verify'].includes(mode))
  const verify=mode==='verify'
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),done=verify?()=>{}:lock(root)
  try{
    console.log(JSON.stringify({revision,index,mode}))
    for(let i=187;i<=index;i++){
      const file=join(learner,'batch-'+i+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(learner))await wait(20000)
      if(!existsSync(file)&&mode==='follow')break
      console.log(JSON.stringify(checkBatch(i,M,mask,verify)))
    }
  }finally{mask.close();undo();done()}
}
