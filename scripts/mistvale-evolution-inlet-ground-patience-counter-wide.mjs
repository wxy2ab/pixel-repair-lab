// Transfer a successful radius-three opening to its sibling, and vary
// the local response without the early global release on three contacts.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {source as prior} from './mistvale-evolution-inlet-ground-patience-play.mjs'
import {inspect} from './mistvale-evolution-inlet-ground-trio-policy.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {commit} from './mistvale-evolution-inlet-outlook-guard.mjs'

import {hold} from './mistvale-evolution-inlet-ground-hold.mjs'
import {liveEdges} from './mistvale-evolution-inlet-ground-relay-policy.mjs'

const eq=assert.deepEqual
const targets=[432575]
import {counter,scout} from './mistvale-evolution-inlet-ground-patience-counter.mjs'
export function menu(){
  const q={kind:'picket',start:5,until:10,radius:3}
  return [
    q,
    {...q,kind:'delay',until:14},
    {...q,kind:'battery',until:14},
    {...q,kind:'delay'},
    {...q,kind:'battery',until:12},
    {...q,kind:'battery',until:14,radius:0}
  ]
}
// Only visible opponents close to the castle qualify. Keep the bulk of
// the army near the lord, even when more than two attackers are present.
function near(P,v,b){
  const rows=[]
  for(const {u:t} of b.foes){
    if(P.distance(t,b.lord)>8)continue
    for(const e of liveEdges(P,v,b,t)){
      const gap=P.distance(e.p,b.lord)
      if(gap>5)continue
      const score=28*e.kill+e.dealt-.45*e.taken-16*e.loss-1.5*gap-.2*e.p.cost+3*Number(e.p.hold)
      if(score>0)rows.push({e,t,score})
    }
  }
  const best=rows.sort((a,b)=>b.score-a.score)[0]
  if(!best)return
  const {e,t}=best
  if(!e.p.hold)return P.v11Orders.move(b.s.units.find(u=>u.id===e.id),e.p)
  if(P.preview(b.s,e.id,t.id,e.attack))return {kind:'attack',id:e.id,target:t.id,attack:e.attack}
}
export function wide(q){
  if(q.kind==='picket')return counter(q)
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),defend=hold({until:q.until,radius:q.radius})(M,ctx,base)
    return live=>{
      if(live.round<q.start||live.round>q.until)return base(live)
      const b=situation(P,live)
      if(!b)return base(live)
      const x=inspect(P,b),decision=x.round>=q.until?'release':'gather'
      record({stage:'decision',decision,x})
      if(decision==='release')return base(live)
      let turn,count=0
      return {next(v=live){
        if(!turn&&count++<16){
          const here=situation(P,v)
          const a=here&&(q.kind==='delay'?scout(P,v,here):near(P,v,here))
          if(a){
            ctx.notify({stage:'picket',round:v.round,action:a,decision})
            record({stage:'screen',round:v.round})
            return a
          }
        }
        turn??=defend(v)
        return turn.next(v)
      }}
    }
  }
}
export function source(i){
  const old=prior(i),arms=menu(i)
  const plan={...old.plan,arms,revision:version([...sources('mistvale-evolution-inlet-ground-patience-counter-wide.mjs')])}
  return {plan,base:old.base,out:join(old.out,'..',digest(plan))}
}
export function run(mode,limit,i){
  const {plan,out,base}=source(i),key=digest(plan),{map,seat,arms}=plan,verify=mode==='--verify'
  assert.ok(['--run','--verify'].includes(mode)&&Number.isInteger(limit)&&limit>=1&&limit<=arms.length)
  save(out,'plan',plan,verify)
  console.log(out)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),seen=new Set(plan.hashes),rows=[]
  try{
    for(const [n,q] of arms.slice(0,limit).entries()){
      const arm='patience-'+n,driver=(...args)=>commit(...args,wide(q))
      const play=(check,again)=>runOne(M,mask,map,seat,arm,out,key,driver,check,again)
      const {one,link,receipt}=play(verify,verify),{data,orders}=one
      eq([data.combat,data.repairs,receipt.repairs],[base.combat,[],0])
      verifyTrace(data)
      for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
      const y=terminal(data,seat),diff=difference(data.trace,base.trace),novel=!seen.has(y.hash)
      if(diff)eq(diff.now[0],seat)
      if(y.win&&!verify)eq(play(true,true).link,link)
      const row={arm,q,y,link,novel,diff,outAt:data.result.outAt,winner:data.result.winner,
        orders:orders[seat].length,screen:one.observations.filter(t=>t.value.stage==='screen').map(t=>t.value.round),
        paid:orders[seat].filter(e=>e.stage==='command/reserve'&&e.action.kind==='recruit').length,
        switchAt:one.observations.find(t=>t.value.decision&&t.value.decision!=='gather')?.value??null,
        reservations:one.observations.filter(t=>t.value.stage==='reservation').length,
        recomputed:y.win}
      save(out,arm,row,verify)
      rows.push(row)
      seen.add(y.hash)
      save(out,'sealed-'+rows.length,{key,rows},verify)
      console.log(JSON.stringify({i,arm,y,novel,out:row.outAt,paid:row.paid,screen:row.screen,trigger:row.switchAt?.decision,r:row.switchAt?.x.round,blocked:row.reservations}))
    }
    return rows
  }finally{mask.close();undo()}
}
if(import.meta.main){
  const [mode,n,id]=process.argv.slice(2)
  if(id)assert.ok(targets.includes(+id))
  for(const i of id?[+id]:targets)run(mode,+n,i)
}
