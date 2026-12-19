// Revisit the same capped failure set, first switching only the
// execution of a formation, then changing timing or approach lane.
// All round numbers are chosen offline. The turn policy only sees a view.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {rollout,previous} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {readLedger} from './mistvale-evolution-inlet-corridor-ledger.mjs'
import {root as closing} from './mistvale-evolution-inlet-corridor-pilot.mjs'
import {root as staging} from './mistvale-evolution-inlet-corridor-deploy.mjs'
import {march} from './mistvale-evolution-inlet-corridor-march.mjs'
import {once} from './mistvale-evolution-inlet-advance-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-corridor-wave.mjs')])
export const root=join(home,'corridor-wave',revision)
const eq=assert.deepEqual
export function prefix(db,dir,n){
  const p=get(dir,'plan')
  eq([p.split,p.engine,p.opponent],['search',environment(),opponent])
  let chain=digest(p)
  const rows=[]
  for(let j=0;j<n;j++){
    const d=join(dir,'seat-'+(j+1)),ticket=get(d,'plan'),page=get(d,'done'),{row}=page
    const {i,seat,base}=row
    const original=db.seat(i,seat).traces[0]
    eq([ticket.j,ticket.chain,ticket.i,ticket.seat,page.key,p.jobs[j],base.hash,row.solved],
      [j,chain,i,seat,digest(ticket),[i,seat],original.hash,false])
    // The new ledger also records both armies at the end of a game.
    for(const k of Object.keys(base))eq(base[k],original[k])
    rows.push(row);chain=digest(page)
  }
  return {chain,rows,modes:p.modes}
}
export function remaining(db){
  const earlier=[prefix(db,closing,24),prefix(db,staging,23)]
  const jobs=[],earned=[]
  for(const [i,seat] of db.summary.unresolved){
    const outcomes=earlier.flatMap(p=>{
      const r=p.rows.find(t=>t.i===i&&t.seat===seat)
      assert.ok(r)
      return p.modes.map(k=>r[k])
    })
    const gains=outcomes.filter(a=>a.y.win)
    if(gains.length)earned.push({i,seat,wins:gains.map(t=>t.arm)})
    else jobs.push([i,seat])
  }
  eq(jobs.length+earned.length,db.summary.unresolved.length)
  return {jobs,earned,chain:earlier.map(t=>t.chain)}
}
export function choose(base,prior){
  const latest=Math.max(6,Math.min(9,base.rounds-1))
  const urgent=prior.some(t=>t.shots>0||t.foeHp<32)
  const first=latest-Number(latest>6)
  const lane=urgent?'scouts':'column'
  const menu=[
    ['column',first,'together'],['scouts',latest,'together'],
    [lane,first,'sprint'],['east',latest,'together'],['west',first,'sprint'],
    ['column',latest,'sprint'],['scouts',6,'together'],['west',6,'together'],
    ['east',7,'sprint'],['column',8,'together']
  ]
  for(const [approach,at,mode] of menu){
    if(!prior.some(t=>t.q.approach===approach&&t.q.at===at&&t.q.mode===mode))return {approach,at,mode}
  }
}
export function launch(heads,q){
  return (M,ctx,base,record)=>{
    const stage=march(q.approach)(M,ctx,base,record)
    const push=once(heads,q.mode)(M,ctx,base,record)
    return v=>v.round<q.at?stage(v):push(v)
  }
}
export function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=8&&['--run','--verify'].includes(mode))
  const verify=mode==='--verify',release=lock(root)
  let mask,undo
  try{
    const M=native(),db=readLedger(),source=remaining(db),heads=previous()
    undo=installKnownForts(M);mask=protectedView(M)
    const plan={revision,engine:environment(),opponent,split:'search',usage:'offline-only',ledger:db.key,source,heads:digest(heads)}
    save(root,'plan',plan,verify)
    const queue=source.jobs.map(([i,seat])=>({i,seat,history:[]}))
    let chain=digest(plan)
    console.log(root,JSON.stringify(source.jobs))
    for(let pass=1;pass<=limit;pass++){
      for(const job of queue){
        const {i,seat,history}=job
        if(history.some(t=>t.y.win))continue
        const {map,traces}=db.seat(i,seat),base=traces[0],q=choose(base,history)
        if(!q)continue
        const d=join(root,'pass-'+pass,i+'-'+seat),arm=q.approach+'-'+q.at+'-'+q.mode
        const ticket={pass,i,seat,q,chain,previous:digest(history)},key=digest(ticket)
        const closed=existsSync(join(d,'done.json'))
        if(!closed&&existsSync(join(root,'STOP'))&&!verify)return
        save(d,'plan',ticket,closed||verify)
        const ref={one:db.trace(i,seat,base.hash)}
        const t=rollout(M,mask,map,seat,arm,d,key,launch(heads,q),ref,null,verify,closed)
        const {one}=verified(d,key,map,seat,arm)
        const a=one.data.trace,foeHp=one.data.result.lordHP[1-seat]
        const shots=one.orders[seat].filter(e=>e.step==='hit').length
        const row={...t,q,shots,foeHp,duplicate:[...traces,...history.map(t=>t.y)].some(z=>z.hash===t.y.hash)}
        if(t.diff)eq(a.slice(0,t.diff.offset),ref.one.data.trace.slice(0,t.diff.offset))
        const page={key,row}
        save(d,'done',page,verify||closed)
        history.push(row);chain=digest(page)
        if(!closed)console.log(JSON.stringify({pass,i,seat,arm,foeHp,shots,win:t.y.win}))
      }
      const report={pass,chain,solved:queue.filter(t=>t.history.some(k=>k.y.win)).map(t=>[t.i,t.seat]),
        tries:queue.reduce((s,t)=>s+t.history.length,0),queue}
      save(root,'round-'+pass,report,verify)
      chain=digest(report)
      console.log(JSON.stringify({pass,chain,solved:report.solved}))
    }
    if(limit===8)save(root,'summary',{chain,queue},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]??8),process.argv[3]??'--run')
