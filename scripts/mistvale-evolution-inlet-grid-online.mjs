// Verify that picking from a sealed complete panel agrees with taking the
// decisions online. The live driver never gets a trajectory, outcome or map ID.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as grids,alive,actor} from './mistvale-evolution-inlet-grid.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {liveDriver,path} from './mistvale-evolution-inlet-grid-player.mjs'
import {root as training} from './mistvale-evolution-inlet-grid-evolve.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'

const revision=version([...sources('mistvale-evolution-inlet-grid-online.mjs')])
const root=join(home,'online',revision)
export function sample(rows,index){
  const seen=new Set(),out=[]
  for(const [j,t] of rows.entries()){
    // Include every new execution, even if its outcome or hash coincides.
    // At cold start also replay one untouched seat of each rule family.
    if(t.candidate!==t.ray||index===184&&!seen.has(t.group))out.push(j)
    seen.add(t.group)
  }
  return out
}
export function checkStage(M,mask,index,verify){
  const seal=get(training,'batch-'+index)
  const folder=join(training,String(index),seal.key),meta=get(folder,'plan')
  const rows=get(folder,'rows'),s=get(folder,'summary'),heads=get(folder,'models'),v=get(folder,'positions')
  assert.deepEqual([seal.key,seal.chain,index,meta.heads,s.hash,s.positions,meta.split],
    [digest(meta),digest(s),meta.index,digest(heads),digest(rows),digest(v),'search'])
  const source=join(grids,String(index),meta.grid)
  const input=get(source,'plan'),matrix=get(source,'rows')
  assert.deepEqual([digest(input),digest(matrix),input.config.split],[meta.grid,meta.stamp.hash,'search'])
  const jobs=sample(rows,index)
  const plan={revision,seal,index,split:'search',jobs},key=digest(plan),dir=join(root,String(index),key)
  const closed=existsSync(join(root,'batch-'+index+'.json'))
  write(dir,'plan',plan,verify||closed)
  let checks=[]
  if(closed&&!verify)checks=get(dir,'rows')
  else for(const j of jobs){
    const {i,seat,candidate,group}=rows[j]
    const map=input.maps.find(m=>m.i===i),windows=v[j].windows
    assert.deepEqual([i,seat,candidate],[v[j].i,v[j].seat,path(heads.model,group,windows)])
    const driver=(P,ctx,base,record)=>liveDriver(P,ctx,base,record,group,heads.model,
      a=>actor(group,a,input.config))
    const {one,link}=runOne(M,mask,map,seat,'online',dir,key,driver,verify,false)
    const target=artifact({plan:input,dir:source,grid:meta.grid},j,candidate)
    assert.equal(target.link,matrix[j].links[candidate])
    assert.deepEqual(one.data.trace,target.one.data.trace)
    assert.deepEqual(terminal(one.data,seat),rows[j].results.candidate)
    const steps=one.observations.filter(t=>t.value.stage==='routing')
    for(const {offset,value:{window,x}} of steps)
      assert.deepEqual([offset,x],[windows[window].offset,windows[window].x])
    checks.push({i,seat,candidate,link,original:target.link,actions:one.data.trace.length,
      decisions:steps.map(t=>[t.value.window,t.value.arm])})
  }
  assert.equal(checks.length,jobs.length)
  const summary={index,key,hash:digest(checks),games:checks.length,actions:checks.reduce((n,t)=>n+t.actions,0)}
  write(dir,'rows',checks,verify||closed)
  write(root,'batch-'+index,summary,verify||closed)
  return summary
}
export async function audit(through,mode){
  const verify=mode==='verify'
  assert.ok(['run','verify','follow'].includes(mode)&&Number.isInteger(through)&&through>=184&&through<=210)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const done=verify?()=>{}:lock(root)
  try{
    console.log(JSON.stringify({revision,through,mode}))
    for(let index=184;index<=through;index++){
      const path=join(training,'batch-'+index+'.json')
      while(mode==='follow'&&!existsSync(path)&&alive(training))await wait(20000)
      if(!existsSync(path)&&mode==='follow')break
      console.log(JSON.stringify(checkStage(M,mask,index,verify)))
    }
  }finally{mask.close();undo();done()}
}
if(import.meta.main)await audit(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
