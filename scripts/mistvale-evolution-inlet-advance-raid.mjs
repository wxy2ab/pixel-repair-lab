// Escalate the actual early lord-loss failures from four matched purchase
// experiments. Keep the original start and opponents. Offline-only timing.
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
import {root as prior,queue} from './mistvale-evolution-inlet-advance-rescue.mjs'
import {shield} from './mistvale-evolution-inlet-advance-screen.mjs'
const revision=version([...sources('mistvale-evolution-inlet-advance-raid.mjs')])
export const root=join(home,'advance-raid',revision)
const eq=assert.deepEqual
export function menu(t){
  const last=t.points.at(-1).round
  return [3,1].flatMap(lead=>[false,true].map(mobile=>({mobile,start:Math.max(4,last-lead),
    arm:(mobile?'evade':'guard')+'-'+lead})))
}
export function backlog(){
  const {spec,targets}=queue()
  eq(spec,get(prior,'plan'))
  let chain=digest(spec)
  const tasks=[]
  for(const [j,t] of targets.entries()){
    if(t.group!=='raid')continue
    const d=join(prior,'case-'+(j+1)),ticket=get(d,'plan'),p=get(d,'done')
    eq([ticket.chain,p.chain,p.key,p.i,p.seat,p.stage,p.group,p.results.length],
      [chain,chain,digest(ticket),t.i,t.seat,1,'raid',4])
    assert.ok(p.results.every(r=>!r.y.win))
    chain=digest(p)
    tasks.push({...t,previous:p.results.map(r=>r.y.hash),menu:menu(t)})
  }
  eq(tasks.length,19)
  return {tasks,plan:{revision,split:'search',usage:'offline-only',engine:environment(),opponent,parent:chain,
    jobs:tasks.map(({i,seat,menu})=>({i,seat,menu}))}}
}
export function run(limit,mode){
  const verify=mode==='--verify'
  assert.ok(Number.isSafeInteger(limit)&&limit>0&&limit<=19&&['--run','--verify'].includes(mode))
  const {tasks,plan}=backlog(),key=digest(plan),release=verify?()=>{}:lock(root)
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
      for(const {arm,start,mobile} of menu){
        const play=(check,again)=>runOne(M,mask,map,seat,arm,dir,key,shield(start,mobile),check,again)
        const {one,link,receipt}=play(verify||done,verify),{data,orders,observations}=one
        eq([data.combat,data.repairs,receipt.repairs],[baseline.combat,[],0])
        verifyTrace(data)
        for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
        const diff=difference(data.trace,baseline.trace)
        if(diff){eq(diff.now[0],seat);assert.ok(diff.now[1]>=start)}
        const y=terminal(data,seat),novel=!seen.has(y.hash)
        if(y.win&&!verify&&!done)eq(play(true,true).link,link)
        results.push({arm,start,mobile,y,link,novel,diff,commands:orders[seat].length,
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
