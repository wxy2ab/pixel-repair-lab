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
import {load} from './mistvale-evolution-inlet-outlook-data.mjs'
import {root as fit} from './mistvale-evolution-inlet-outlook-fit.mjs'
import {advice} from './mistvale-evolution-inlet-outlook-signal.mjs'
import {tactics} from './mistvale-evolution-inlet-outlook-policy.mjs'
import {react} from './mistvale-evolution-inlet-outlook-guard.mjs'

const revision=version([...sources('mistvale-evolution-inlet-outlook-play.mjs')])
export const root=join(home,'outlook-play',revision)
export function deployment(){
  const data=load(),model=get(fit,'model'),ticket=get(fit,'ticket'),original=get(fit,'plan')
  assert.deepEqual([digest(model),digest(original),original.split,original.source],
    [ticket.model,ticket.plan,'search',data.seal])
  return {data,model,ticket}
}
export function jobs(maps,model){
  return maps.flatMap(t=>t.base.map((_,seat)=>{
    const q=t.points.find(p=>p.seat===seat&&advice(model,p.x).alert)
    const trip=q?{offset:q.offset,round:q.round,x:q.x}:null
    return {i:t.i,index:t.index,seat,terrain:t.terrain,trip}
  }))
}
export function play(M,mask,model,map,ref,job,arm,dir,key,verify){
  const {i,seat,trip}=job,base=ref.one.data
  assert.equal(map.i,i)
  const driver=react(model,arm),call=(check,replay)=>runOne(M,mask,map,seat,arm,dir,key,driver,check,replay)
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
export function summarize(rows,arms=tactics){
  const counts={}
  for(const arm of arms){
    const n=(f)=>rows.filter(({base,results,trip})=>f(base,results[arm]?.y??base,trip)).length
    counts[arm]={seats:rows.length,warnings:n((b,y,t)=>t),changes:n((b,y)=>b.hash!==y.hash),
      base:n(b=>b.win),wins:n((b,y)=>y.win),gained:n((b,y)=>!b.win&&y.win),lost:n((b,y)=>b.win&&!y.win),
      improved:n((b,y)=>b.win&&improves(b,y)),baseTimeout:n(b=>b.timeout),timeouts:n((b,y)=>y.timeout)}
  }
  return counts
}
export function run(verify){
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const {data,model,ticket}=deployment(),maps=data.block(201,210)
    const tasks=jobs(maps,model),source=stages(201,210)
    assert.equal(tasks.length,80)
    const plan={revision,split:'search',usage:'retrospective',ticket:digest(ticket),tasks,arms:tactics}
    const key=digest(plan)
    console.log(root)
    save(root,'plan',plan,verify)
    let chain=key
    const rows=[]
    for(const job of tasks){
      const {i,index,seat,trip}=job
      const stage=source.find(t=>t.index===index),map=stage.plan.maps.find(t=>t.i===i)
      const j=stage.rows.findIndex(t=>t.i===i&&t.seat===seat)
      const base=stage.rows[j].results.base,name='seat-'+i+'-'+seat
      assert.deepEqual([job.terrain,base],[map.terrain,maps.find(t=>t.i===i).base[seat]])
      const dir=join(root,i+'-'+seat),results={}
      const closed=existsSync(join(root,name+'.json'))
      // Zero-intervention cases are pathwise identical by construction.
      // Replay the very first silent seat as a negative control as well.
      const control=!trip&&rows.every(t=>t.trip)
      if(trip||control){
        const ref=artifact(stage,j,'base')
        assert.equal(ref.link,stage.rows[j].links.base)
        for(const arm of tactics){
          const row=closed&&!verify?get(dir,arm):play(M,mask,model,map,ref,job,arm,dir,key,verify)
          if(control)assert.deepEqual(row.y,base)
          results[arm]=row
          if(!closed)console.log(i,seat,arm,base.win,row.y.win,row.y.rounds,row.novel)
        }
      }
      const row={i,index,seat,trip,control,base,results}
      const page={chain,key,row}
      save(root,name,page,closed||verify)
      chain=digest(page)
      rows.push(row)
    }
    const summary={key,chain,cal:summarize(rows.filter(t=>t.index<=204)),check:summarize(rows.filter(t=>t.index>204))}
    save(root,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
