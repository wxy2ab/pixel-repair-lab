import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {root as original,deployment,summarize} from './mistvale-evolution-inlet-outlook-play.mjs'
import {response,arms,rushes} from './mistvale-evolution-inlet-outlook-rush.mjs'
const revision=version([...sources('mistvale-evolution-inlet-outlook-trial.mjs')])
export const root=join(home,'outlook-trial',revision)
export function play(M,mask,model,map,ref,job,arm,dir,key,verify){
  const {i,seat,trip}=job,base=ref.one.data
  assert.equal(map.i,i)
  const driver=response(model,arm),call=(check,replay)=>runOne(M,mask,map,seat,arm,dir,key,driver,check,replay)
  const {one,link}=call(verify,false)
  const {data,observations,orders}=one
  const warnings=observations.filter(t=>t.value.stage==='warning')
  const w=warnings[0]
  assert.deepEqual(w?{offset:w.offset,round:w.value.round,x:w.value.x}:null,trip)
  assert.deepEqual([data.combat,data.repairs],[base.combat,[]])
  for(const e of orders[seat])assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
  const diff=difference(data.trace,base.trace)
  if(diff){
    assert.ok(trip&&diff.offset>=trip.offset)
    assert.equal(diff.now[0],seat)
  }
  const y=terminal(data,seat),novel=y.hash!==base.hash
  if(y.win&&novel)assert.equal(call(true,true).link,link)
  const commands=orders[seat].map(a=>a.step??a.stage)
  const reservations=observations.filter(e=>e.value.stage==='reservation')
  const row={arm,link,y,novel,diff,warnings:warnings.map(t=>t.value.round),commands,reservations}
  save(dir,arm,row,verify)
  return row
}

export function run(verify){
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const {model,ticket}=deployment(),prior=get(original,'plan'),summary=get(original,'summary')
    const source=stages(201,210)
    assert.deepEqual([summary.key,prior.split,prior.ticket],[digest(prior),'search',digest(ticket)])
    const plan={revision,split:'search',usage:'retrospective',source:digest(summary),arms}
    const key=digest(plan)
    console.log(root)
    save(root,'plan',plan,verify)
    let chain=key,previous=summary.key
    const rows=[]
    for(const job of prior.tasks){
      const {i,index,seat,trip}=job,name='seat-'+i+'-'+seat,page=get(original,name)
      assert.deepEqual([page.chain,page.key,page.row.trip],[previous,summary.key,trip])
      previous=digest(page)
      const {base,control}=page.row,results={...page.row.results}
      if(trip||control){
        const stage=source.find(t=>t.index===index),map=stage.plan.maps.find(t=>t.i===i)
        const j=stage.rows.findIndex(t=>t.i===i&&t.seat===seat),dir=join(root,i+'-'+seat)
        const ref=artifact(stage,j,'base')
        assert.equal(ref.link,stage.rows[j].links.base)
        const done=existsSync(join(root,name+'.json'))
        for(const arm of rushes){
          const row=done&&!verify?get(dir,arm):play(M,mask,model,map,ref,job,arm,dir,key,verify)
          if(control)assert.deepEqual(row.y,base)
          results[arm]=row
          if(!done)console.log(i,seat,arm,base.win,row.y.win,row.y.rounds,row.novel)
        }
      }
      const row={...page.row,results},step={chain,key,row}
      save(root,name,step,verify)
      chain=digest(step);rows.push(row)
    }
    assert.equal(previous,summary.chain)
    const out={key,chain,cal:summarize(rows.filter(t=>t.index<=204),arms),check:summarize(rows.filter(t=>t.index>204),arms)}
    save(root,'summary',out,verify)
    console.log(JSON.stringify(out))
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
