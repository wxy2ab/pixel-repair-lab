// Mix the two independently tried changes on stubborn losses. Both
// start dates are selected using the same seat's earlier trials only.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {root as raid,backlog} from './mistvale-evolution-inlet-advance-raid.mjs'
import {root as rescue} from './mistvale-evolution-inlet-advance-rescue.mjs'
import {shield} from './mistvale-evolution-inlet-advance-screen.mjs'
import {driver} from './mistvale-evolution-inlet-advance-procure.mjs'

const revision=version([...sources('mistvale-evolution-inlet-advance-adapt.mjs')])
export const root=join(home,'advance-adapt',revision)
const eq=assert.deepEqual
export function cross(purchases,formations){
  if([...purchases,...formations].some(t=>t.y.win))return []
  // Survival time distinguishes a delayed collapse from a direct kill.
  // Leave both strategic options alive within each dimension.
  const rank=(a,b)=>b.y.rounds-a.y.rounds||a.y.losses-b.y.losses||a.arm.localeCompare(b.arm,'en')
  const best=(rows,match)=>rows.filter(match).sort(rank)[0]
  return ['line','guild'].flatMap(kind=>{
    const supply=best(purchases,t=>t.arm.startsWith(kind+'-')).arm
    return [false,true].map(mobile=>{
      const guard=best(formations,t=>t.mobile===mobile)
      return {supply,mobile,start:guard.start,arm:supply+'-'+guard.arm}
    })
  })
}
export function combine({supply,mobile,start}){
  return (M,ctx,base,record)=>{
    const defend=shield(start,mobile)(M,ctx,base,record)
    return driver(supply)(M,ctx,defend,record)
  }
}
export function prepare(){
  const {tasks,plan}=backlog(),key=digest(plan),targets=[]
  let chain=key
  for(const [j,t] of tasks.entries()){
    const earlier=get(join(rescue,'case-'+(j+1)),'done')
    const p=get(join(raid,'case-'+(j+1)),'done')
    eq([p.chain,p.key,p.i,p.seat],[chain,key,t.i,t.seat])
    chain=digest(p)
    const menu=cross(earlier.results,p.results)
    if(menu.length)targets.push({...t,menu,previous:t.previous.concat(p.results.map(a=>a.y.hash))})
  }
  eq([chain,get(raid,'summary').chain,targets.length],
    ['8fbdc90fe2492b6edaec0b7e1d2065dae4c471d6d0ac9e61e4e400a8dcbf84dd',chain,16])
  return {tasks:targets,plan:{revision,split:'search',usage:'offline-only',engine:environment(),opponent,parent:chain,
    jobs:targets.map(({i,seat,menu})=>({i,seat,menu}))}}
}
export function run(limit,mode){
  const verify=mode==='--verify'
  assert.ok(Number.isSafeInteger(limit)&&limit>0&&limit<=16&&['--run','--verify'].includes(mode))
  const {tasks,plan}=prepare(),key=digest(plan),release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    save(root,'plan',plan,verify)
    console.log(root,plan.parent)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const totals={seats:0,attempts:0,distinct:0,wins:0,rescued:0,byArm:{}}
    let chain=key
    for(let j=0;j<limit;j++){
      const t=tasks[j],{i,map,seat,known,previous,menu}=t,dir=join(root,'case-'+(j+1))
      const done=existsSync(join(dir,'done.json'))
      if(!verify&&!done&&existsSync(join(root,'STOP')))return
      const ref=verified(t.dir,t.key,map,null,'base'),baseline=ref.one.data
      eq(terminal(baseline,seat),t.base)
      const seen=new Set(known.concat(previous)),results=[]
      for(const {arm,start,mobile,supply} of menu){
        const play=(check,again)=>runOne(M,mask,map,seat,arm,dir,key,combine({supply,mobile,start}),check,again)
        const {one,link,receipt}=play(verify||done,verify),{data,orders,observations}=one
        eq([data.combat,data.repairs,receipt.repairs],[baseline.combat,[],0])
        verifyTrace(data)
        for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
        const diff=difference(data.trace,baseline.trace)
        if(diff){eq(diff.now[0],seat);assert.ok(diff.now[1]>=Math.min(start,Number(supply.slice(-1))))}
        const y=terminal(data,seat),novel=!seen.has(y.hash)
        if(y.win&&!verify&&!done)eq(play(true,true).link,link)
        const commands=orders[seat].map(({stage,round,offset,action})=>({stage,round,offset,action}))
        results.push({arm,start,mobile,supply,y,link,novel,diff,commands,
          formations:observations.filter(e=>e.value.stage==='formation')})
        seen.add(y.hash);totals.attempts++;totals.distinct+=+novel
        totals.wins+=+(y.win&&novel)
        totals.byArm[arm]=(totals.byArm[arm]??0)+Number(y.win)
      }
      totals.seats++;totals.rescued+=+results.some(t=>t.y.win)
      const page={key,chain,i,seat,results,totals}
      save(dir,'done',page,verify||done)
      chain=digest(page)
      if(!done||verify)console.log(JSON.stringify({i,seat,totals}))
    }
    if(limit===tasks.length)save(root,'summary',{key,chain,totals},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]),process.argv[3])
