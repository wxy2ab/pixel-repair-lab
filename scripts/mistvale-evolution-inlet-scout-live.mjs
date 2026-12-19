// R4 decides whether to commit or to wait for another observation.
// The second decision is reached ONLY along the untouched V13.12 prefix.
import {survey} from './mistvale-evolution-inlet-scout-quote.mjs'
import {player as rush} from './mistvale-evolution-inlet-refuge-vanguard.mjs'
import {player as push} from './mistvale-evolution-inlet-refuge-counter.mjs'
import {player as shelter} from './mistvale-evolution-inlet-refuge-policy.mjs'
import {score,vector} from './mistvale-evolution-inlet-refuge-all-live.mjs'
export const early=['pair','marksman','repeat','v0','v1','v2']
export const late=['v3','v5','v4','keep','travel','escort']
export const names=[...early,...late]
export const factory=k=>k.startsWith('v')?rush(+k.slice(1)):early.includes(k)?push(k):shelter(k)
const clamp=x=>Math.min(2,Math.max(-2,x))
export function force(q){
  if(!q)return 0
  if(q.stalled&&!q.shots.length)return 0
  if(!q.shots.length)return -.4
  const [a,b]=q.shots
  const f=q.repeat??a
  const second=b&&!q.repeat&&b.target===a.target
  const contact=f.fraction+(second?(1-a.loss)*b.fraction:0)
  const loss=f.loss+(second?b.loss:0)
  return clamp(contact+.5*f.kill-.7*loss-.06*a.counter-.12*q.cost/Math.max(1,q.cash))
}
export function features(n,v,s){
  const values=Object.values(s.quotes)
  const damage=values.map(force)
  const stable=values.filter(q=>!q.stalled)
  const x=[1,+(n===2),+(n===3),+(n===4),+s.visible,+s.allFog,s.foes/(6*n),
    s.distance/24-1,s.funds/100-1,s.units/5-1,s.hp/50-1,+s.fort,s.cover/2,+s.patch,
    Math.max(0,2-s.gap),s.exposure/4,stable.length/3,Math.max(0,...damage),
    Math.max(0,...values.map(t=>t.shots.length/2)),+(s.round===5),
    ...[4,19,20,23,24,25,26,27,28,30].map(i=>v?.[i]??0),
    ...[0,1,2].map(i=>damage[i]??0)]
  if(!x.every(Number.isFinite))throw Error('Invalid public forecast')
  return x.map(t=>+clamp(t).toFixed(5))
}
export function prior(n,v,s){
  const a=s.quotes,duel=n===2,limited=!v?.[19],contact=Math.max(0,...Object.values(a).map(force))
  if(s.round===4){
    // Deployment competes with one full additional round of income.
    const spread=n>=3&&(s.allFog||s.distance>=27||limited)
    return {pair:spread?.115:.045,marksman:duel?.05:limited?.025:.105,
      repeat:.01,v0:-.08+.09*force(a.v0),v1:-.08+.09*force(a.v1),v2:-.08+.09*force(a.v2),
      wait:duel?.14:contact>1?.13:.065}
  }
  const attack=s.visible&&Object.values(a).every(t=>t.stalled&&!t.shots.length)&&s.foes<4?-.08:.07
  return {v3:attack+.18*force(a.v3),v4:attack-.05+.18*force(a.v4),
    v5:attack-.005+.18*force(a.v5),keep:-.04,travel:-.055,escort:-.035,base:0}
}
export function choose(model,n,v,s,round){
  if(!s)return round===4?'wait':'base'
  if(s.round!==round)throw Error('Wrong forecast round')
  const x=features(n,v,s),start=prior(n,v,s)
  let k=round===4?'wait':'base',top=start[k]
  for(const name of round===4?early:late){
    const w=model?.[name]
    const value=start[name]+(w?score(w,x):0)
    if(value>top){top=value;k=name}
  }
  return k
}
// Deployment prior chosen on the first 72 SEARCH maps. It is evaluated
// separately on subsequent maps. Each expert sees the same public prefix.
export function vote(model,n,v,s,r){
  const name=model.expert
  if(!s)return r===4?'wait':'base'
  if(name==='base')return r===4?'wait':'base'
  if(name==='seeded'&&r===4)return n===2?'wait':n===3?'marksman':'pair'
  if(name==='learned')return choose(model.weights,n,v,s,r)
  if(name==='fixed'||name==='seeded')return choose({},n,v,s,r)
  throw Error('Unknown expert')
}
export function controller(model){
  return (M,ctx,base,record)=>{
    let turn=base,done=false,v=null
    return live=>{
      const r=live.round
      if(!done&&(r===4||r===5)&&live.config.victory==='leaders'&&!live.config.townLimits?.actions){
        if(r===4)v=vector(M,live)??null
        const s=survey(M,live),k=vote(model,live.config.sides,v,s,r)
        record({round:r,k,s,v})
        if(k!=='wait'){
          if(k!=='base')turn=factory(k)(M,ctx,base,record)
          done=true
        }
      }
      return turn(live)
    }
  }
}
