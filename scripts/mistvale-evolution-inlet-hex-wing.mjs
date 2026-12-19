// A failed attack can lack contact, concentration of fire, or enough
// time. Select a new staging and attack schedule after each full replay.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {intercept,finish} from './mistvale-evolution-inlet-corridor-close.mjs'
import {step} from './mistvale-evolution-inlet-corridor-march.mjs'
import {root as prior,start,drive} from './mistvale-evolution-inlet-hex-rescue-reserve.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-hex-wing.mjs')])
export const root=join(home,'hex-wing',revision)
const snapshot='83cf0ed194910a1a04c9b4995239fe11772fcaadaedca082522bb0983d487a7d'
export function choose(past,history){
  const first=past[0].q
  const ranked=[...past,...history].sort((a,b)=>a.foe-b.foe||b.hits-a.hits||a.y.losses-b.y.losses)
  const best=ranked[0],close=best.foe<=32,contact=ranked.some(t=>t.hits>0)
  const reason=close?'finish':contact?'support':'distance'
  const choices={
    finish:['hold','reverse','charge','late','west','east','screen','reinforce'],
    support:['screen','reinforce','charge','hold','late','west','east','reverse'],
    distance:['west','east','late','reinforce','screen','charge','reverse','hold']
  }
  const used=new Set(history.map(t=>t.arm))
  const name=choices[reason].find(a=>!used.has(a))
  assert.ok(name)
  const at=first.at,fastHit=!best.q.fastHit
  const options={
    hold:{fastHit,width:5,cover:true},
    reverse:{fastHit,flank:-1,width:7,ward:true},
    charge:{charge:true,hire:'magic',fastHit:false,start:at-2,flank:1},
    late:{at:at+2,start:at,fastHit:false,column:0,cover:true},
    west:{column:-1,flank:-2,width:6,charge:true},
    east:{column:1,flank:2,width:6,hire:'fast'},
    screen:{column:0,cover:true,ward:true,start:at-1,hire:'magic'},
    reinforce:{start:at-2,at:at+1,column:best.q.flank>0?-1:1,charge:true,cover:true}
  }
  return {...first,...options[name],reason,name}
}
function controller(q){
  return (M,ctx,base,record)=>{
    const troop=drive(q)(M,ctx,base,record)
    return intercept(M,ctx,troop,record,(P,v,state)=>{
      if(v.round<q.start&&Number.isInteger(q.column)){
        return step(P,v,state,{start:1,until:q.start-1,size:5,stop:7,lane:q.column})
      }
      if(q.cover&&v.round>=q.start&&v.round<=q.at+3)return finish(P,v,'roam',state)
    })
  }
}
function inputs(){
  const current=get(join(home,'hex-status'),snapshot),{db,plan,jobs}=start()
  eq([digest(current),get(prior,'plan')],[snapshot,plan])
  let chain=digest(plan)
  for(let pass=1;pass<=6;pass++){
    for(const job of jobs){
      const {i,seat,history}=job
      if(history.some(r=>r.y.win))continue
      const d=join(prior,'pass-'+pass,i+'-'+seat),ticket=get(d,'plan'),p=get(d,'done')
      eq([ticket.chain,ticket.prior,p.key],[chain,digest(history),digest(ticket)])
      history.push(p.row);chain=digest(p)
    }
    const end=get(prior,'round-'+pass)
    eq(end.chain,chain)
    chain=digest(end)
  }
  eq(chain,current.chain)
  const queue=jobs.filter(j=>!j.history.some(t=>t.y.win)).map(({i,seat,base,history})=>
    ({i,seat,base,past:history.slice(2),history:[],known:history.map(r=>r.y.hash)}))
  eq(queue.map(t=>[t.i,t.seat]),current.remaining)
  return {db,current,queue}
}
export function run(limit,verify){
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=8)
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {db,current,queue}=inputs(),M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const plan={revision,snapshot,split:'search',usage:'offline-only',jobs:current.remaining}
    console.log(root)
    save(root,'plan',plan,verify)
    let chain=digest(plan)
    for(let pass=1;pass<=limit;pass++){
      for(const job of queue){
        const {i,seat,base,past,history,known}=job
        if(history.some(t=>t.y.win))continue
        const q=choose(past,history),r=db.seat(i,seat),ref={one:db.trace(i,seat,base)}
        const d=join(root,'pass-'+pass,i+'-'+seat),closed=existsSync(join(d,'done.json'))
        if(!verify&&existsSync(join(root,'STOP')))return
        const ticket={chain,i,seat,base,q,pass,prior:digest(history)},key=digest(ticket)
        save(d,'plan',ticket,verify||closed)
        const raw=rollout(M,mask,r.map,seat,q.name,d,key,controller(q),ref,null,verify,closed)
        const {one,receipt,link}=verified(d,key,r.map,seat,q.name)
        eq([receipt.hash,receipt.n,receipt.repairs,link],[raw.y.hash,raw.y.actions,0,raw.link])
        const count=step=>one.orders[seat].filter(e=>e.step===step).length
        const duplicate=known.includes(raw.y.hash)||r.traces.some(t=>t.hash===raw.y.hash)
        const row={...raw,q,hits:count('hit'),foe:one.data.result.lordHP[1-seat],
          staged:count('stage'),refills:count('tailwind'),duplicate}
        const page={key,row}
        save(d,'done',page,verify||closed);history.push(row);known.push(raw.y.hash)
        chain=digest(page)
      }
      const wins=queue.filter(t=>t.history.at(-1)?.y.win)
      const rows=queue.flatMap(t=>t.history),remaining=queue.filter(t=>!wins.includes(t)).map(t=>[t.i,t.seat])
      const end={chain,tries:rows.length,duplicates:rows.filter(t=>t.duplicate).length,remaining,
        solved:current.solved+wins.length,gains:wins.map(t=>[t.i,t.seat,t.history.at(-1)])}
      save(root,'round-'+pass,end,verify);chain=digest(end)
      console.log(JSON.stringify({pass,tries:rows.length,solved:end.solved,remaining}))
      if(!remaining.length||pass===8){save(root,'summary',end,verify);break}
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  assert.ok(['--verify','--run'].includes(process.argv[3]))
  run(Number(process.argv[2]),process.argv[3]==='--verify')
}
