// Two open four-way SEARCH seats. Compare timed release, short local
// interception followed by restraint, and a sudden grouped assault.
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
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'

const eq=assert.deepEqual
const targets=[432557,432575]
export function menu(i){
  const radius=i===432575?0:3
  return [
    {kind:'release',start:5,until:7,radius},
    {kind:'picket',start:5,until:10,radius},
    {kind:'sortie',start:5,until:8,radius},
    {kind:'release',start:4,until:6,radius:2},
    {kind:'picket',start:6,until:12,radius:2},
    {kind:'sortie',start:6,until:9,radius:0},
    {kind:'release',start:5,until:9,radius:4},
    {kind:'picket',start:4,until:11,radius:1}
  ]
}
export function scout(P,v,b){
  if(b.foes.length!==1)return
  const t=b.foes[0].u
  if(t.type==='leader'||P.distance(b.lord,t)>8)return
  const score=e=>25*e.kill+e.dealt-.3*e.taken-9*e.loss-.6*e.p.cost-2*P.distance(e.p,b.lord)
  const best=liveEdges(P,v,b,t).filter(e=>P.distance(e.p,b.lord)<=5)
    .sort((a,b)=>score(b)-score(a))[0]
  if(!best)return
  if(!best.p.hold)return P.v11Orders.move(b.s.units.find(u=>u.id===best.id),best.p)
  if(P.preview(b.s,best.id,t.id,best.attack))
    return {kind:'attack',id:best.id,target:t.id,attack:best.attack}
}
export function counter(q){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),defend=hold({until:q.until,radius:q.radius})(M,ctx,base)
    const attack=wings(M,ctx,base,{start:q.until,fire:q.until,axis:0,size:6,wind:true})
    let active=false
    return live=>{
      if(active||live.round<q.start)return base(live)
      const b=situation(P,live)
      if(!b)return base(live)
      const x=inspect(P,b)
      const decision=x.round>=q.until?q.kind==='sortie'?'sortie':'release':x.threats>=3?'intercept':'gather'
      active=decision!=='gather'
      record({stage:'decision',decision,x})
      if(active)return decision==='sortie'?attack(live):base(live)
      if(q.kind!=='picket')return defend(live)
      let turn,count=0
      return {next(v=live){
        if(!turn&&count++<5){
          const here=situation(P,v),a=here&&scout(P,v,here)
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
  const plan={...old.plan,arms,revision:version([...sources('mistvale-evolution-inlet-ground-patience-counter.mjs')])}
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
      const arm='patience-'+n,driver=(...args)=>commit(...args,counter(q))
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
