// SEARCH ablations only. Select one previously failed escort trajectory.
// Preserve stock purchases, then change the allocation of surge and prism.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {opponent,validate,runOne} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {root as rally} from './mistvale-evolution-inlet-hex-rescue-reserve.mjs'
import {root as prior,inputs as earlier} from './mistvale-evolution-inlet-tide-strike-early.mjs'
import {root as scout,loadZone} from './mistvale-evolution-inlet-tide-scout.mjs'
import {driver} from './mistvale-evolution-inlet-tide-march.mjs'
import {reach,variants} from './mistvale-evolution-inlet-tide-reach-policy.mjs'

const i=433032,seat=0,anchor='4cc16920d6a69b70409184bd223da4dc63dabe4367ec298b03b5a3556ff34f20'
const snapshot='fb93006b8a2e64fbacc88659778ab17cf9fdd4c2ae2a3e180d8181af0f6ccd87'
const revision=version([...sources('mistvale-evolution-inlet-tide-reach.mjs')])
const eq=assert.deepEqual
export const root=join(home,'..','inlet-tide-reach',revision)
export function inputs(){
  const {queue,plan:p}=earlier(),{map,keep,choices:[parent]}=queue.find(t=>t.i===i&&t.seat===seat)
  validate([map],'search')
  const model=loadZone(),end=get(scout,'summary'),prev=get(prior,'summary'),source=get(scout,'plan')
  eq([keep,digest(end),prev.key,source.split,source.source,source.model],
    [false,snapshot,digest(p),'search',digest(prev),digest(model)])
  assert.ok(end.remaining.some(([j,k])=>j===i&&k===seat))
  const old=verified(join(rally,'pass-'+parent.pass,i+'-'+seat),parent.key,map,seat,parent.arm)
  eq([old.link,old.receipt.repairs,terminal(old.one.data,seat)],[parent.link,0,parent.y])
  const dir=join(scout,'pass-6',i+'-'+seat),ticket=get(dir,'plan'),page=get(dir,'done')
  eq([ticket.i,ticket.seat,ticket.arm,ticket.parent,ticket.pass,digest(page)],
    [i,seat,'escort',old.link,6,anchor])
  const key=digest(ticket),ref=verified(dir,key,map,seat,'escort')
  eq([page.link,page.y,ref.receipt.repairs],[ref.link,terminal(ref.one.data,seat),0])
  const plan={revision,engine:environment(),opponent,split:'search',usage:'offline-only',
    map,seat,model:digest(model),snapshot,anchor,parent:old.link,source:ref.link,q:parent.q,variants}
  return {plan,dir,key,ref,old,model}
}

function candidate(model,q,mode){
  return (M,ctx,base,record)=>{
    const escort=driver(model,q,'escort')(M,ctx,base,record)
    return view=>{
      const turn=escort(view)
      let stock=false,adjust=false
      return {next(v=view){
        if(stock){
          const e=reach(M,v,mode)
          if(e){
            ctx.notify({stage:'reach',round:v.round,...e})
            adjust=true
            return e.action
          }
          stock=false
        }
        const a=turn.next(v)
        // No stale target or predicted damage is used here. Keep the
        // original course except immediately after provisioning.
        if(!adjust&&a.kind==='economy'&&a.op==='craft'&&a.type==='tailwind')stock=true
        return a
      }}
    }
  }
}

// Private outcomes are inspected only after a completed rollout. The
// policy above receives the current protected view and no audit records.
export function audit(M,map,one){
  const g=open(map.config),{data}=one
  const orders=[],hits=[],health=[],deaths=[]
  try{
    eq([digest(M.mapOf(g.view()).tiles),g.s.rng>>>0,traceHash(data.trace),data.repairs],
      [map.terrain,data.combat,data.hash,[]])
    const enemy=g.s.units.find(u=>u.side===1&&u.type==='leader').id
    const getUnit=id=>g.s.units.find(t=>t.id===id)
    const hp=()=>getUnit(enemy)?.hp??0
    for(const [offset,[k,round,a]] of data.trace.entries()){
      eq([g.side,g.s.round],[k,round])
      const before=hp(),u=getUnit(a.id)
      const shot=k===seat&&a.kind==='attack'&&a.target===enemy
      if(k===seat&&a.kind==='order'&&a.order==='charge')
        orders.push({offset,round,id:a.id,ids:M.recipients(g.view(),a.id,a.order).map(t=>t.id)})
      const details=shot&&{offset,round,id:a.id,cell:[u.x,u.y],type:u.type,gear:u.gear??null,order:u.order??null}
      const events=g.act(a)
      assert.ok(events)
      for(const e of events)if(e.kind==='death')deaths.push([offset,round,e.id])
      if(before!==hp())health.push([offset,round,a.kind,before,hp()])
      if(shot){
        const fire=events.filter(e=>e.kind==='strike'&&e.target===enemy)
        hits.push({...details,before,after:hp(),damage:fire.map(e=>e.damage),chance:fire.map(e=>e.chance)})
      }
    }
    eq(g.result(),data.result)
    return {orders,hits,health,deaths,result:data.result}
  }finally{g.dispose()}
}
export function run(verify){
  const {plan,dir,key,ref,old,model}=inputs(),{map,q}=plan
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    console.log(root)
    save(root,'plan',plan,verify)
    eq(runOne(M,mask,map,seat,'escort',dir,key,driver(model,q,'escort'),true,true).link,ref.link)
    const controls={delay:audit(M,map,old.one),escort:audit(M,map,ref.one)}
    save(root,'controls',controls,verify)
    const rows=[],k=digest(plan)
    for(const arm of variants){
      const raw=rollout(M,mask,map,seat,arm,root,k,candidate(model,q,arm),ref,null,verify)
      const {one,link,receipt}=verified(root,k,map,seat,arm)
      eq([receipt.hash,receipt.repairs,receipt.n,link],[raw.y.hash,0,raw.y.actions,raw.link])
      const edits=one.orders[seat].filter(t=>t.stage==='command/reach')
      if(raw.diff)eq(raw.diff.offset,edits[0].offset)
      const row={...raw,edits,audit:audit(M,map,one),confirmed:!!(raw.diff&&raw.y.win)}
      save(root,arm,row,verify)
      rows.push(row)
      console.log(JSON.stringify({arm,y:row.y,diff:row.diff,edits:edits.map(t=>t.step),hits:row.audit.hits}))
    }
    const gains=rows.filter(t=>t.confirmed).map(r=>[i,seat,r.arm,r.link])
    const summary={key:k,controls:digest(controls),rows:rows.map(digest),variants,gains,
      changed:rows.filter(t=>t.diff).length,distinct:new Set(rows.map(t=>t.y.hash)).size,
      additionalSeats:+!!gains.length}
    save(root,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv[2]==='--verify')
}
