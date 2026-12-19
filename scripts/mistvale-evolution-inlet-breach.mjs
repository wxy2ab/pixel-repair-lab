// Two distinct populations. A scheduled, complete map teaches the live
// player. A paid loss teaches only the retry ranking. All actions run on
// protected views; every new receipt is validated by the native engine.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {opponent,runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {actor,root as grid,alive} from './mistvale-evolution-inlet-grid.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {root as films} from './mistvale-evolution-inlet-film.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {branches,pivot} from './mistvale-evolution-inlet-breach-policy.mjs'
import {fit,summarize} from './mistvale-evolution-inlet-breach-fit.mjs'

const revision=version([...sources('mistvale-evolution-inlet-breach.mjs')])
export const root=join(home,'breach',revision)
export function scheduled(maps,index){
  const g=(index%2?'leaders':'eliminate')+'/limited/'+(2+index%3)
  const m=maps.filter(t=>domain(t.config)===g).sort((a,b)=>a.i-b.i)[0]
  validate([m],'search')
  return m.seats.map(seat=>({i:m.i,seat,kind:'panel',arm:'guild'}))
}
function stage(index){
  const name='batch-'+index,stamp=get(grid,name),film=get(films,name)
  const dir=join(grid,String(index),stamp.grid),plan=get(dir,'plan')
  assert.deepEqual([digest(plan),plan.index,plan.config.engine,plan.config.split,plan.config.opponent],
    [stamp.grid,index,environment(),'search',opponent])
  const panel=scheduled(plan.maps,index)
  const rows=get(dir,'rows')
  assert.deepEqual([digest(rows),film.index,film.stamp,digest(film.rows)],[stamp.hash,index,stamp,film.hash])
  const tasks=[]
  for(const [j,t] of rows.entries()){
    if(t.i===panel[0].i||!t.group.includes('/limited/')||Object.values(t.results).some(y=>y.win))continue
    const f=film.rows[j]
    assert.deepEqual([f.i,f.seat],[t.i,t.seat])
    const arm=Object.keys(t.results).find(k=>t.results[k].timeout&&!f.arms[k].fallen)
    if(arm){tasks.push({i:t.i,seat:t.seat,arm,kind:'rescue'});break}
  }
  tasks.push(...panel)
  return {index,grid:stamp.grid,dir,stamp,plan,rows,tasks,film:film.hash}
}
function execute(M,mask,input,task,dir,key,model,verify){
  const {index,plan,rows}=input,{i,seat,arm}=task
  const j=rows.findIndex(t=>t.i===i&&t.seat===seat)
  const {group,results,links,combat}=rows[j],map=plan.maps.find(m=>m.i===i)
  const reference=artifact(input,j,arm),old=reference.one.data
  assert.deepEqual([reference.link,terminal(old,seat),old.combat],[links[arm],results[arm],combat])
  const result={old:results[arm]},files={old:links[arm]}
  const open=actor(group,arm,plan.config),{first,second}=model.search
  const trials=task.kind==='rescue'?[...new Set([first,second,...branches])]:branches
  let point
  for(const k of trials){
    const driver=(P,ctx,base,record)=>pivot(P,ctx,open(P,ctx,base,record),record,k)
    const {one,link}=runOne(M,mask,map,seat,k,dir,key,driver,verify,false)
    assert.deepEqual([one.data.repairs,one.data.combat],[[],combat])
    const marks=one.observations.filter(q=>q.value.stage==='openingFire')
    assert.ok(marks.length<=1)
    const event=marks[0],x=event?.value.x??null,offset=event?.offset??null
    if(event){
      assert.equal(event.value.mode,k)
      assert.deepEqual(one.data.trace.slice(0,offset),old.trace.slice(0,offset))
      assert.deepEqual(old.trace[offset].slice(0,2),[seat,x.round])
    }else assert.deepEqual(one.data.trace,old.trace)
    if(!point)point={x,offset}
    assert.deepEqual(point,{x,offset})
    for(const a of one.orders[seat])assert.deepEqual(one.data.trace[a.offset],[seat,a.round,a.action])
    result[k]=terminal(one.data,seat)
    files[k]=link
  }
  return {index,...task,group,known:Object.values(results).some(y=>y.win),...point,
    model:model.player,first,second,result,files}
}
export async function run(through,mode){
  assert.ok(Number.isInteger(through)&&through>=194&&through<=210&&['run','follow','verify'].includes(mode))
  const verify=mode==='verify',release=verify?()=>{}:lock(root)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    let chain=revision
    const history=[]
    console.log(JSON.stringify({revision,mode,through}))
    for(let index=194;index<=through+1;index++){
      const model=fit(history,index),name='batch-'+index
      const spec={revision,chain,index,split:'search',model},key=digest(spec),dir=join(root,String(index),key)
      write(dir,'plan',spec,verify)
      if(index>through)break
      for(const source of [grid,films]){
        const file=join(source,name+'.json')
        while(mode==='follow'&&!existsSync(file)&&alive(source))await wait(20000)
        if(mode==='follow'&&!existsSync(file))return
      }
      const input=stage(index),{tasks,film,stamp}=input,closed=existsSync(join(root,name+'.json'))
      const request={key,tasks,film,stamp},id=digest(request),out=join(dir,id)
      write(out,'plan',request,verify||closed)
      let rows
      if(closed&&!verify)rows=get(out,'rows')
      else rows=tasks.map(t=>{
        const r=execute(M,mask,input,t,out,id,model,verify)
        write(out,'case-'+t.i+'-'+t.seat,r,verify)
        console.log(JSON.stringify({index,i:r.i,seat:r.seat,kind:r.kind,wins:Object.keys(r.result).filter(k=>r.result[k].win)}))
        return r
      })
      assert.deepEqual(rows.map(({i,seat,kind,arm})=>({i,seat,arm,kind})),tasks)
      history.push(...rows)
      const report={key,index,id,hash:digest(rows),batch:summarize(rows),total:summarize(history)}
      write(out,'rows',rows,verify||closed)
      write(root,name,report,verify||closed)
      chain=digest(report)
      console.log(JSON.stringify(report))
    }
  }finally{mask.close();undo();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
