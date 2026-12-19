// Recombine economic openings and response windows on a still unwon seat.
// Read prior results only when scheduling a complete pair of new runs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {source} from './mistvale-evolution-inlet-ground-patience-play.mjs'
import {counter} from './mistvale-evolution-inlet-ground-patience-counter.mjs'
import {openTown} from './mistvale-evolution-inlet-ground-policy.mjs'
import {commit} from './mistvale-evolution-inlet-outlook-guard.mjs'
import {build,readSnapshot} from './mistvale-evolution-inlet-ground-ledger-index.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ground-patience-loop.mjs')])
export const root=join(home,'patience-loop',revision)
const anchor='d591e0bf136ede3aef27f91f5dd9f538ce6f0dc76914e244b97f79ddd73b4038'
const eq=assert.deepEqual

export function pairs(){
  const all=[]
  for(const start of [5,3,6,4])for(const kind of ['picket','sortie','release'])
    for(const radius of [2,0,4])for(const timing of [0,2,-1]){
      const until=(kind==='picket'?10:8)+timing
      all.push(['guild','line'].map(program=>({start,kind,radius,until,program})))
    }
  return all
}
// Timing, posture and actual command diversity receive credit jointly.
// Outlasting a rival helps schedule an experiment, never earns a win.
export function strength(row){
  if(!row.newPath)return -.45
  if(row.y.win)return 2
  return .16*row.outlasted+.27*(1-Math.min(1,row.enemyHP/1000))-.12*Number(row.y.timeout)
}
export function next(history){
  const done=new Set(history.map(t=>digest(t.q)))
  function score(q){
    const relevant=history.filter(t=>t.q.program===q.program)
    let credit=0,mass=0
    for(const t of relevant){
      const r=t.q
      const w=Number(q.start===r.start)+Number(q.kind===r.kind)+
        .6*Number(q.radius===r.radius)+.7*Number(q.until===r.until)
      mass+=w;credit+=w*strength(t)
    }
    return credit/(3+mass)+1.1/Math.sqrt(1+mass)
  }
  return pairs().filter(q=>q.every(t=>!done.has(digest(t))))
    .map(q=>({q,value:score(q[0])+score(q[1])})).sort((a,b)=>b.value-a.value)[0].q
}
function play(q){
  return (M,ctx,base,record)=>commit(M,ctx,base,record,(M,c,ai,log)=>{
    const line=counter(q)(M,c,ai,log),buy=openTown(q.program,'cover')(M,c,line,log)
    return v=>v.round>=q.start&&v.round<=7?buy(v):line(v)
  })
}
export function run(limit,mode){
  assert.ok(Number.isSafeInteger(limit)&&limit>=1&&limit<=32&&['--run','--verify'].includes(mode))
  const verify=mode==='--verify'
  const {records}=readSnapshot(anchor)
  const r=records.find(t=>t.i===432575),{map,seat}=r,old=source(r.i)
  eq([map,seat,r.frontier],[old.plan.map,old.plan.seat,[]])
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const spec={revision,anchor,split:'search',map,seat,opponent:old.plan.opponent}
    save(root,'plan',spec,verify)
    const history=[],seen=new Set(r.traces.map(t=>t.hash))
    let chain=digest(spec)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    for(let b=1;b<=limit;b++){
      if(!verify&&existsSync(join(root,'STOP')))return
      const arms=next(history),plan={...old.plan,arms,revision,anchor,chain,b}
      const key=digest(plan),out=join(old.out,'..',key),rows=[],local=new Set(plan.hashes)
      save(out,'plan',plan,verify)
      for(const [j,q] of arms.entries()){
        const arm='patience-'+j,driver=play(q)
        const call=(check,again)=>runOne(M,mask,map,seat,arm,out,key,driver,check,again)
        const {one,receipt,link}=call(verify,verify),{data,orders,observations}=one
        eq([data.combat,data.repairs,receipt.repairs],[plan.combat,[],0])
        verifyTrace(data)
        for(const o of orders[seat])eq(data.trace[o.offset],[seat,o.round,o.action])
        const y=terminal(data,seat),diff=difference(data.trace,old.base.trace)
        if(diff){eq(diff.now[0],seat);assert.ok(diff.now[1]>=q.start)}
        if(y.win&&!verify)eq(call(true,true).link,link)
        const {outAt,hp,winner}=data.result
        const row={arm,q,y,link,novel:!local.has(y.hash),diff,outAt,winner,
          newPath:!seen.has(y.hash),orders:orders[seat].length,recomputed:y.win,
          purchases:orders[seat].filter(t=>['hireHero','recruit'].includes(t.action.kind)).length,
          switchAt:observations.find(t=>t.value.stage==='decision'&&t.value.decision!=='gather')?.value??null,
          reservations:observations.filter(t=>t.value.stage==='reservation').length,
          outlasted:outAt.filter((n,k)=>k!==seat&&n!=null&&n<(outAt[seat]??Infinity)).length,
          enemyHP:hp.reduce((a,h,k)=>a+(k===seat?0:h),0)}
        save(out,arm,row,verify)
        local.add(y.hash);seen.add(y.hash);history.push(row);rows.push(row)
        save(out,'sealed-'+rows.length,{key,rows},verify)
      }
      const report={chain,key,b,labels:rows.map(t=>({q:t.q,y:t.y,newPath:t.newPath,purchases:t.purchases,
        reward:strength(t)})),wins:history.filter(t=>t.newPath&&t.y.win).length}
      save(root,'pair-'+b,report,verify)
      chain=digest(report)
      console.log(JSON.stringify(report))
      const finished=report.wins>=2||b===limit
      if(!verify&&(finished||b%4===0||rows.some(t=>t.y.win)))console.log('snapshot',build().key)
      if(finished){save(root,'through-'+b,{chain,b,wins:report.wins},verify);break}
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]),process.argv[3])
