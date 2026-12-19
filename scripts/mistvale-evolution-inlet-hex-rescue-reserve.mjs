// Second, independently pinned batch. Preserve initial V13.12 deployment
// until the staging turn, and delay the first refill to keep the army together.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {root as old,inputs,report} from './mistvale-evolution-inlet-hex-rescue.mjs'
import {offensive} from './mistvale-evolution-inlet-hex-rescue-policy.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'

const eq=assert.deepEqual,revision=version([...sources('mistvale-evolution-inlet-hex-rescue-reserve.mjs')])
export const root=join(home,'hex-rescue',revision)
export const anchor='b8be19beb3aacb99d6e618b8d2cc8b493e3fcd214252f937066bac6eb381c3c0'
export function start(){
  const {db,plan:p}=inputs()
  eq(p,get(old,'plan'))
  eq(digest(p),'e4500f9b293bcb91941901c1bdcd46e287fbc1c99c292ca6817b3c90ba2d627d')
  const jobs=p.jobs.map(t=>({...t,history:[]}))
  let chain=digest(p)
  for(const pass of [1,2]){
    for(const t of jobs){
      const {i,seat}=t,d=join(old,'pass-'+pass,i+'-'+seat),q=get(d,'plan'),page=get(d,'done')
      eq([q.chain,q.pass,q.i,q.seat,q.prior,page.key,page.row.y.win],
        [chain,pass,i,seat,digest(t.history),digest(q),false])
      t.history.push(page.row);chain=digest(page)
    }
    const stamp=get(old,'round-'+pass)
    eq(stamp,report(p,jobs,chain))
    chain=digest(stamp)
  }
  eq(chain,anchor)
  const plan={...p,revision,anchor,usage:'offline-only-delayed'}
  return {db,plan,jobs}
}
export function choose(b,h){
  const at=Math.min(10,Math.max(6,b.rounds-1)),initial=at-Math.min(3,at-3)
  const q={name:'gather',at,start:initial,width:9,fastHit:true,flank:0}
  if(h.length===2)return q
  const a=h[2],breach=a.hits>=2||a.foe<=38
  const options=[
    {...q,name:'delay',start:at-1,flank:1,fastHit:false,hire:'magic'},
    {...q,name:'swing',start:initial-1,at:at-1,flank:-2,hire:'fast'},
    {...q,name:'sally',start:at-2,flank:-1,fastHit:false,ward:true},
    {...q,name:'surge',start:initial,flank:2,at:at-1,charge:true},
    {...q,name:'nova',start:at-2,flank:2,at:at-1,hire:'fast',charge:true}
  ]
  const order=breach?[3,0,4,2,1]:a.y.rounds<=at+1?[1,2,4,0,3]:[0,4,2,1,3]
  return options[order[h.length-3]]
}
export function drive(q){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M))
    return view=>{
      if(view.round>q.at+3)return base(view)
      let driver,n=0,held=false,boost=false
      const state={moved:new Set(),refills:0,drafted:false}
      return {next(v=view){
        if(!driver&&n++<90){
          const b=situation(P,v)
          if(b){
            const {s,lord}=b,pool=s.commands[0]
            const emit=(step,action)=>{
              ctx.notify({stage:'assembly',round:s.round,step,action})
              return action
            }
            if(q.hire&&v.round<=2&&!state.drafted){
              const ready=offensive(P,v,b,{...q,start:99,recruit:q.hire},state)
              if(ready?.step==='recruit')return emit(ready.step,ready.action)
            }
            if(v.round>=q.start){
              if(!held){
                const a=P.v11Orders.craft(s,'tailwind')
                if(a?.op==='craft')return emit('stock',a)
                held=true
              }
              if(q.ward&&!pool.used&&pool.points>=P.commandTypes.ward.cost&&
                v.round>=q.at-1&&P.recipients(v,lord.id,'ward').some(t=>t.id===lord.id))
                return emit('shield',{kind:'order',id:lord.id,order:'ward'})
              if(q.charge&&!boost&&!pool.used&&pool.points>=P.commandTypes.charge.cost&&s.round===q.at){
                boost=true
                const crew=b.friends.filter(t=>!t.acted)
                const picks=crew.map(u=>({id:u.id,n:P.recipients(v,u.id,'charge').length})).sort((a,b)=>b.n-a.n)
                if(picks[0]?.n>=2)return emit('rally',{kind:'order',id:picks[0].id,order:'charge'})
              }
              const e=offensive(P,v,b,q,state)
              if(e)return emit(e.step,e.action)
              record({stage:'release',round:v.round,refills:state.refills,stock:s.bag.tailwind??0})
            }
          }
        }
        driver??=base(v)
        return driver.next(v)
      }}
    }
  }
}
function play(M,mask,map,seat,d,key,q,ref,verify,first){
  const raw=rollout(M,mask,map,seat,q.name,d,key,drive(q),ref,null,verify)
  const {one,receipt}=verified(d,key,map,seat,q.name)
  if(first&&!verify)eq(rollout(M,mask,map,seat,q.name,d,key,drive(q),ref,null,true),raw)
  eq([one.data.combat,receipt.hash,receipt.repairs,receipt.n],[ref.one.data.combat,raw.y.hash,0,raw.y.actions])
  const orders=one.orders[seat],count=k=>orders.filter(e=>e.step===k).length
  return {...raw,q,foe:one.data.result.lordHP[1-seat],hits:count('hit'),refills:count('tailwind'),
    confirmed:raw.y.win}
}
export function run(limit,mode){
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=6&&['--first','--run','--verify'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {db,plan,jobs}=start(),M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    save(root,'plan',plan,verify)
    let chain=digest(plan)
    console.log(root)
    for(let pass=1;pass<=limit;pass++){
      for(const job of jobs){
        const {i,seat,history}=job
        if(history.some(t=>t.y.win))continue
        const r=db.seat(i,seat),q=choose(r.traces[0],history)
        const d=join(root,'pass-'+pass,i+'-'+seat),closed=existsSync(join(d,'done.json'))
        if(verify)assert.ok(closed,'Attempt not sealed')
        if(!closed&&existsSync(join(root,'STOP')))return
        const ticket={chain,i,seat,pass,prior:digest(history),base:job.base,q},key=digest(ticket)
        save(d,'plan',ticket,verify||closed)
        const ref={one:db.trace(i,seat,job.base)}
        const raw=closed&&!verify?get(d,'done').row:play(M,mask,r.map,seat,d,key,q,ref,verify,job===jobs[0]&&pass===1)
        const duplicate=[...r.traces,...history.map(t=>t.y)].some(t=>t.hash===raw.y.hash)
        const row={...raw,duplicate}
        const {link,one}=verified(d,key,r.map,seat,q.name)
        eq([row.arm,row.q,link,row.y.hash,row.confirmed,row.y.win],
          [q.name,q,row.link,one.data.hash,row.y.win,one.data.result.winner===seat])
        const page={key,row}
        save(d,'done',page,verify||closed)
        history.push(row);chain=digest(page)
        if(!closed||mode==='--first')console.log(JSON.stringify({i,seat,pass,arm:q.name,y:row.y,foe:row.foe,hits:row.hits,refills:row.refills,duplicate}))
        if(mode==='--first')return
      }
      const s=report(plan,jobs,chain)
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

