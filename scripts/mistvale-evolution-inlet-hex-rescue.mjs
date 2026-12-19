// Offline search only. The schedule depends on prior complete SEARCH results,
// while the live controller sees a single policy and the masked public state.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {readLedger} from './mistvale-evolution-inlet-corridor-ledger.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {drive} from './mistvale-evolution-inlet-hex-rescue-policy.mjs'

const eq=assert.deepEqual
export const source='9c7095533dcbefd89963765de99051991af521217ac877b1649711231592b3a5'
const ledger='30dc92afc92912b54043ec1d891303a7e0f23e5c876f7fff19a0b1a9fc271837'
const revision=version([...sources('mistvale-evolution-inlet-hex-rescue.mjs')])
export const root=join(home,'hex-rescue',revision)
export function inputs(){
  const db=readLedger(ledger),state=get(join(home,'corridor-status'),source)
  eq([digest(state),state.source,state.split,state.solved,state.n],[source,db.key,'search',87,96])
  const jobs=state.remaining.map(([i,seat])=>{
    const r=db.seat(i,seat)
    eq([r.solved,r.map.players,r.map.config.victory,r.map.config.mode],[false,2,'leaders','war'])
    const a=r.attempts[0],b=r.traces[0]
    eq([a.arm,a.hash,b.win],['base',b.hash,false])
    return {i,seat,base:b.hash,link:a.link,terrain:r.map.terrain}
  })
  eq(new Set(jobs.map(t=>t.terrain)).size,9)
  return {db,plan:{split:'search',usage:'offline-only',opponent,engine:environment(),revision,source,ledger,jobs}}
}
export function schedule(b,history){
  const at=Math.max(5,Math.min(9,b.rounds-1))
  const first={name:'wind',at,start:1,width:8,store:3,recruit:'fast',shelter:false,march:false,fastHit:false,flank:0}
  if(!history.length)return first
  const nearest=history.slice().sort((a,b)=>a.foe-b.foe||b.y.rounds-a.y.rounds)[0]
  const sooner=Math.max(4,at-1),later=Math.min(at+1,10)
  const choices=[
    {...first,name:'volley',start:2,recruit:'magic',fastHit:true,flank:1,width:5},
    {...first,name:'riders',at:sooner,march:true,flank:-1,width:6,recruit:null},
    {...first,name:'citadel',at:later,shelter:true,store:2,start:2,width:4},
    {...first,name:'flank',at:sooner,start:2,fastHit:true,flank:-2,width:7,recruit:'magic'},
    {...first,name:'reserve',at:later,store:4,start:3,flank:2,width:9,recruit:null},
    {...first,name:'castle',at,store:1,start:4,shelter:true,fastHit:true,recruit:'magic',flank:1}
  ]
  const used=new Set(history.map(t=>t.arm))
  const preference=nearest.hits>=2||nearest.foe<35?['volley','flank','riders']:
    nearest.y.rounds<=8&&!nearest.hits?['riders','citadel','flank','castle']:['citadel','reserve','volley']
  return [...preference,...choices.map(q=>q.name)].filter(n=>!used.has(n)).map(n=>choices.find(q=>q.name===n))[0]
}
function attempt(M,mask,r,db,job,history,key,d,q,verify){
  const {map,i,seat}=r,arm=q.name
  const origin=db.trace(i,seat,job.base)
  const call=(v,again)=>runOne(M,mask,map,seat,arm,d,key,drive(q),v,again)
  const {one,link,receipt}=call(verify,verify),{data}=one,orders=one.orders[seat]
  const y=terminal(data,seat),diff=difference(data.trace,origin.data.trace)
  eq([data.terrain,data.combat,data.repairs,receipt.hash,receipt.n,receipt.repairs],
    [job.terrain,origin.data.combat,[],y.hash,data.trace.length,0])
  if(diff)eq(diff.now[0],seat)
  for(const e of orders)eq(data.trace[e.offset],[seat,e.round,e.action])
  if(!verify&&(y.win||!history.length&&i===432936))eq(call(true,true).link,link)
  const foe=data.result.lordHP[1-seat],hits=orders.filter(t=>t.step==='hit').length
  const duplicate=r.traces.some(t=>t.hash===y.hash)||history.some(t=>t.y.hash===y.hash)
  return {arm,q,link,y,diff,foe,hits,orders:orders.length,duplicate,
    refills:orders.filter(t=>t.step==='tailwind').length,confirmed:y.win}
}
export function report(plan,queue,chain){
  const rows=queue.flatMap(t=>t.history),won=queue.filter(t=>t.history.some(y=>y.y.win))
  return {plan:digest(plan),chain,tries:rows.length,duplicate:rows.filter(t=>t.duplicate).length,
    solved:87+won.length,gains:won.map(({i,seat,history})=>({i,seat,...history.at(-1)})),
    remaining:queue.filter(t=>!won.includes(t)).map(t=>[t.i,t.seat])}
}
export function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=7&&['--first','--run','--verify'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {db,plan}=inputs(),M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    save(root,'plan',plan,verify)
    console.log(root)
    const queue=plan.jobs.map(job=>({...job,history:[]}))
    let chain=digest(plan)
    for(let pass=1;pass<=limit;pass++){
      for(const job of queue){
        const {i,seat,history}=job
        if(history.some(t=>t.y.win))continue
        const r=db.seat(i,seat),q=schedule(r.traces[0],history)
        const d=join(root,'pass-'+pass,i+'-'+seat),closed=existsSync(join(d,'done.json'))
        if(verify)assert.ok(closed,'Attempt not sealed')
        if(!closed&&existsSync(join(root,'STOP')))return
        const ticket={chain,i,seat,pass,prior:digest(history),base:job.base,q},key=digest(ticket)
        save(d,'plan',ticket,verify||closed)
        const row=closed&&!verify?get(d,'done').row:attempt(M,mask,r,db,job,history,key,d,q,verify)
        eq([row.q,row.arm,row.confirmed,row.y.win],[q,q.name,row.y.win,row.y.winner===seat])
        const page={key,row}
        save(d,'done',page,verify||closed)
        history.push(row);chain=digest(page)
        if(!closed||mode==='--first')console.log(JSON.stringify({i,seat,pass,...row}))
        if(mode==='--first')return
      }
      const s=report(plan,queue,chain)
      save(root,'round-'+pass,s,verify)
      chain=digest(s)
      console.log(JSON.stringify({pass,tries:s.tries,solved:s.solved,remaining:s.remaining}))
      if(!s.remaining.length)break
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(Number(process.argv[2]??1),process.argv[3]??'--first')
}

