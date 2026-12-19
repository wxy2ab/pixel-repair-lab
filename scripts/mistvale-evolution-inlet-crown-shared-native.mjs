// Native check of every newly improved seat and the branches sharing
// those maps. Select cases from the sealed SEARCH report, never DEV.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {context} from './mistvale-evolution-inlet-ford-native.mjs'
import {prepareMany} from './mistvale-evolution-inlet-crown-shared-fork.mjs'
import {root as shared,charges,search} from './mistvale-evolution-inlet-crown-shared.mjs'

const revision=version([...sources('mistvale-evolution-inlet-crown-shared-native.mjs')])
export const root=join(home,'crown-shared-native',revision)
const eq=assert.deepEqual
export function setup(){
  const rows=get(shared,'rows'),summary=get(shared,'summary')
  eq(summary.rows,digest(rows))
  const added=rows.filter(t=>t.old.best.length<t.shared.best.length)
  const maps=Array.from(new Set(added.map(t=>t.i)))
  const order=maps.filter(i=>added.some(t=>t.i===i&&!t.b.win))
  const cases=[maps[0],...order,...maps].filter((i,j,all)=>all.indexOf(i)===j)
  const plan={revision,split:'search',source:digest(summary),cases,coverage:'Every map with an additional improvement. Full prefix and all budgeted suffixes including unfinished attempts.'}
  return {rows,plan}
}
export function replay(M,mask,tasks){
  const pay=charges(tasks),points=tasks.filter(t=>t.order.length)
  const {map,base,link}=context(tasks[0].i,0)
  eq([link,map.terrain],[tasks[0].base,tasks[0].terrain])
  const session=prepareMany(M,mask,map,points)
  try{
    const {prefix}=session
    eq(prefix,base.trace.slice(0,Math.max(...points.map(t=>t.offset))))
    const cost={prefix:prefix.length,suffix:0},receipts=[]
    for(const t of tasks){
      const branches=[]
      const run=(arm,n)=>{
        const {trace,paid,result}=session.run(t.seat,arm,n)
        eq(paid,trace.length)
        const full=prefix.slice(0,t.offset).concat(trace)
        const y=result?terminal({result,trace:full,hash:traceHash(full)},t.seat):null
        branches.push({arm,n,paid,trace,...(y?{result,y}:{})})
        cost.suffix+=paid
        return y?{paid,y}:{paid}
      }
      const call=search(t,pay.get(t.seat),run)
      eq(call,t.shared)
      receipts.push({seat:t.seat,call,branches})
    }
    eq(cost.prefix+cost.suffix,tasks.reduce((s,t)=>s+t.shared.spent,0))
    return {i:map.i,prefix,cost,receipts}
  }finally{session.close()}
}
// Check the archived branches only after the complete map search.
export function audit(data,tasks){
  const {i,prefix,cost,receipts}=data
  let suffix=0
  const gains=[]
  for(const [j,t] of tasks.entries()){
    const source=context(i,t.seat),r=receipts[j]
    eq([t.i,t.base,t.seat,t.b,t.shared],[i,source.link,r.seat,terminal(source.base,r.seat),r.call])
    eq(prefix,source.base.trace.slice(0,prefix.length))
    eq(r.branches.length,r.call.log.length)
    for(const [k,{arm,n,paid,trace,y,result}] of r.branches.entries()){
      const ref=source.check(arm)
      eq([arm,paid],[r.call.log[k].a,r.call.log[k].paid])
      eq(paid,Math.min(n,ref.trace.length-t.offset))
      eq(prefix.slice(0,t.offset),ref.trace.slice(0,t.offset))
      eq(trace,ref.trace.slice(t.offset,t.offset+paid))
      suffix+=paid
      if(t.offset+paid===ref.trace.length){
        eq([result,y],[ref.result,terminal(ref,t.seat)])
        if(t.shared.best.includes(arm)&&!t.old.best.includes(arm))gains.push({i,seat:t.seat,arm,before:t.b,after:y})
      }else eq([paid,y,result],[n,undefined,undefined])
    }
  }
  eq(cost,{prefix:Math.max(...tasks.map(t=>t.offset??0)),suffix})
  return {i,hash:digest(data),seats:tasks.length,branches:receipts.reduce((s,t)=>s+t.branches.length,0),cost,gains}
}
export function run(mode,last){
  const {rows,plan}=setup()
  const verify=mode==='verify'||mode==='audit'
  assert.ok(verify||mode==='run')
  last??=plan.cases.length
  assert.ok(Number.isInteger(last)&&last>0&&last<=plan.cases.length)
  let undo,mask,M
  const unlock=verify?()=>{}:lock(root)
  try{
    console.log(root)
    save(root,'plan',plan,verify)
    const tests=[]
    for(const i of plan.cases.slice(0,last)){
      if(!verify&&existsSync(join(root,'STOP')))return
      const group=rows.filter(t=>t.i===i),name='map-'+i,closed=existsSync(join(root,name+'.json'))
      if(mode==='verify'||!closed){
        assert.notEqual(mode,'audit')
        if(!M){M=native();undo=installKnownForts(M);mask=protectedView(M)}
        const data=replay(M,mask,group)
        audit(data,group)
        save(root,name,data,closed||verify)
      }
      const stamp=audit(get(root,name),group)
      save(root,'verified-'+i,stamp,verify)
      tests.push(stamp)
      console.log(JSON.stringify(stamp))
    }
    if(last===plan.cases.length)save(root,'summary',{plan:digest(plan),tests},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(process.argv[2]?.replace(/^--/,'')??'run',process.argv[3]?+process.argv[3]:undefined)
