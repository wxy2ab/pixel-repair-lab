// SEARCH only. Measure the same order before dispersing, at a paired
// firing position, and at the original greedily selected time.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {readLedger} from './mistvale-evolution-inlet-corridor-ledger.mjs'
import {opponent,runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {drive} from './mistvale-evolution-inlet-hex-rescue-reserve.mjs'
import {intercept,finish} from './mistvale-evolution-inlet-corridor-close.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {liveEdges} from './mistvale-evolution-inlet-ground-relay-policy.mjs'

const eq=assert.deepEqual,seat=1,i=432948
const revision=version([...sources('mistvale-evolution-inlet-tide-strike.mjs')])
export const root=join(home,'..','inlet-tide-strike',revision)
const source='97e3f473812332bc2d32f6de24f2932d05c3bfb88b42ff6833411b6e407761b7'
const stamp='8c73e82bcfc47a57ec5053609e3f69dd44c518eee9e2a482c06c7a063b00aa29'
const anchor='8cd328251f632d8463c4fba66c518b2d8cea54625028fd50eb79951e1b0e6801'
const arms=['pair','depart']
export function inputs(){
  const db=readLedger(),{map}=db.seat(i,seat),folder=join(home,'hex-wing',source)
  validate([map],'search')
  const p=get(folder,'plan'),seal=get(folder,'summary')
  eq([p.split,p.usage,p.revision,digest(seal)],['search','offline-only',source,stamp])
  assert.ok(seal.remaining.some(([j,k])=>j===i&&k===seat))
  const dir=join(folder,'pass-1',i+'-'+seat),ticket=get(dir,'plan'),done=get(dir,'done')
  eq([digest(done),ticket.i,ticket.seat,ticket.pass,ticket.q,digest(ticket),done.row.arm],
    [anchor,i,seat,1,done.row.q,done.key,'hold'])
  const ref=verified(dir,done.key,map,seat,'hold')
  eq([ref.link,terminal(ref.one.data,seat),ref.receipt.repairs],[done.row.link,done.row.y,0])
  const plan={split:'search',usage:'offline-only',revision,engine:environment(),opponent,source,stamp,
    anchor,ledger:db.key,map,seat,control:ref.link,q:ticket.q,arms}
  return {plan,dir,ref,sourceKey:done.key}
}

// The decision routine receives only the protected view. The reach test is
// an optimistic bound, not a promise that the refill or movement succeeds.
export function concert(P,v,arm){
  const b=situation(P,v),pool=b?.s.commands?.[0]
  if(!pool||pool.used||pool.points<P.commandTypes.charge.cost)return
  const t=b.foes.find(x=>x.u.type==='leader')?.u
  if(!t)return
  const depart=arm==='depart'
  if(depart&&!b.s.bag.tailwind)return
  const line=b.friends.filter(u=>{
    const r=P.stats(u)
    return !u.acted&&r.reach>1&&P.distance(u,t)<=u.mp+r.reach+(depart?r.mp:0)
  })
  if(line.length<2)return
  const direct=depart?[]:liveEdges(P,v,b,t)
  const crew=line.filter(u=>depart||direct.some(e=>e.id===u.id))
  if(crew.length<2)return
  const groups=crew.map(u=>({id:u.id,ids:P.recipients(v,u.id,'charge')
    .filter(a=>crew.some(c=>c.id===a.id)).map(a=>a.id)})).sort((a,b)=>b.ids.length-a.ids.length)
  const best=groups[0]
  if(best.ids.length>=2){
    const power=crew.filter(u=>best.ids.includes(u.id)).reduce((n,u)=>
      n+Math.max(...P.stats(u).attacks.map(w=>(w.damage+2)*w.strikes)),0)
    if(depart&&power<t.hp)return
    return {step:'surge',action:{kind:'order',order:'charge',id:best.id},ids:best.ids,hp:t.hp,power}
  }
  if(depart)return
  // Seek a legal firing tile adjoining another shooter. Recheck live
  // recipients after moving. A blocked move cannot release the order.
  const moves=direct.filter(e=>!e.p.hold&&crew.some(u=>u.id===e.id)&&
    crew.some(u=>u.id!==e.id&&P.distance(u,e.p)===1))
  const score=e=>e.dealt+45*e.kill-.08*e.taken-.5*e.loss
  const edge=moves.sort((a,b)=>score(b)-score(a))[0]
  if(edge)return {step:'assemble',action:P.v11Orders.move(crew.find(u=>u.id===edge.id),edge.p),hp:t.hp}
}
function driver(q,arm){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),troop=drive(q)(M,ctx,base,record)
    // Exact reproduction of hex-wing's hold control (no opening lane).
    const original=intercept(M,ctx,troop,record,(P,v,state)=>{
      if(q.cover&&v.round>=q.start&&v.round<=q.at+3)return finish(P,v,'roam',state)
    })
    return view=>{
      const play=original(view)
      if(arm==='hold'||view.round<q.start||view.round>q.at+3)return play
      let edits=0
      return {next(v=view){
        const e=edits<2&&concert(P,v,arm)
        if(!e)return play.next(v)
        edits++
        ctx.notify({stage:'concert',round:v.round,...e})
        return e.action
      }}
    }
  }
}

// Post hoc receipts only. Neither the actual events nor future locations
// are passed to the decision routine.
export function audit(M,map,one){
  const {data}=one,g=open(map.config)
  const charges=[],hits=[],changes=[],casualties=[]
  try{
    eq([data.terrain,data.combat,data.repairs,traceHash(data.trace)],
      [map.terrain,g.s.rng>>>0,[],data.hash])
    eq(digest(M.mapOf(g.view()).tiles),map.terrain)
    const lord=g.s.units.find(u=>u.type==='leader'&&u.side===1-seat).id
    const hp=id=>g.s.units.find(u=>u.id===id)?.hp??0
    for(const [offset,[k,round,a]] of data.trace.entries()){
      eq([g.side,g.s.round],[k,round])
      const before=hp(lord)
      if(k===seat&&a.order==='charge'){
        const v=g.view()
        charges.push({round,offset,id:a.id,ids:M.recipients(v,a.id,'charge').map(u=>u.id),hp:before})
      }
      const attack=k===seat&&a.kind==='attack'&&a.target===lord
      const pos=attack&&g.s.units.find(u=>u.id===a.id)
      const events=g.act(a)
      assert.ok(events)
      for(const e of events)if(e.kind==='strike'&&e.hp<=0)
        casualties.push([round,offset,e.id,e.target])
      if(before!==hp(lord))changes.push([round,offset,a.op??a.kind,before,hp(lord)])
      if(attack){
        const fire=events.filter(e=>e.kind==='strike'&&e.target===lord)
        hits.push({round,offset,id:a.id,cell:[pos.x,pos.y],before,after:hp(lord),
          damage:fire.map(t=>t.damage),chance:fire.map(t=>t.chance)})
      }
    }
    eq(g.result(),data.result)
    return {charges,hits,changes,casualties,result:data.result}
  }finally{g.dispose()}
}

export function run(verify){
  const {plan,dir,ref,sourceKey}=inputs(),{map,q}=plan
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    console.log(root)
    save(root,'plan',plan,verify)
    // No archive writes in the source directory, even if a file is missing.
    eq(runOne(M,mask,map,seat,'hold',dir,sourceKey,driver(q,'hold'),true,true).link,ref.link)
    const control=audit(M,map,ref.one)
    save(root,'control',control,verify)
    console.log(JSON.stringify({control}))
    const rows=[],key=digest(plan)
    for(const arm of arms){
      const raw=rollout(M,mask,map,seat,arm,root,key,driver(q,arm),ref,null,verify)
      const {one,receipt,link}=verified(root,key,map,seat,arm)
      eq([receipt.hash,receipt.n,receipt.repairs,link],[raw.y.hash,raw.y.actions,0,raw.link])
      const edits=one.orders[seat].filter(e=>e.stage==='command/concert')
      const auditRow=audit(M,map,one)
      const row={...raw,edits,audit:auditRow,confirmed:!!(raw.diff&&raw.y.win)}
      save(root,arm,row,verify)
      console.log(JSON.stringify(row))
      rows.push(row)
    }
    const gains=rows.filter(r=>r.confirmed)
    const summary={key,control:digest(control),rows:rows.map(digest),arms,
      distinct:new Set(rows.map(r=>r.y.hash)).size,gains:gains.map(r=>r.arm),additionalSeats:+!!gains.length}
    save(root,'summary',summary,verify)
    console.log(JSON.stringify(summary))
    return summary
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  assert.ok(['--verify','--run'].includes(process.argv[2]))
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv[2]==='--verify')
}
