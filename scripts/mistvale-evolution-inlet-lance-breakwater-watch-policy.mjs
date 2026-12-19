// Portable first-alarm player. Input is the current seat's public turn.
// No outcome, enemy order, rewind or archived state can reach the choice.
import {guard,plans,propose} from './mistvale-evolution-inlet-lance-breakwater-alarm.mjs'

export const names=['escape','intercept']
const clip=x=>Math.min(2,Math.max(-2,x))
export const dot=(v,w)=>v.reduce((z,x,i)=>z+w[i]*x,0)
export function signals(M,v){
  if(v.round<6||v.round>60||v.side||v.phase!=='playing')return null
  const offers=Object.fromEntries(names.map(k=>[k,propose(M,v,plans[k])??null]))
  const t=offers.escape??offers.intercept
  if(!t)return null
  const b=t.before,hp=t.hp,s=M.v4Visible(v)
  const own=s.units.filter(u=>!u.side&&u.hp>0&&!u.z&&!u.guard&&!u.transport)
  const lord=own.find(u=>u.type==='leader')
  if(!lord||hp!==lord.hp)throw Error('Missing leader at alarm')
  const close=own.filter(u=>u.id!==lord.id&&M.distance(u,lord)===1)
  const features=[1,+(s.config.sides===2),+(s.config.sides===4),+(s.config.victory==='leaders'),
    +(s.config.fog==='all'),+(s.config.fog==='off'),+(s.config.townLimits?.actions>0),
    v.round/24,own.length/12,close.length/4,+close.some(u=>M.stats(u).heal>0),
    hp/M.stats(lord).hp,b.count/3,b.direct/3,b.damage/hp,b.peak/hp,b.kill,+b.critical,b.risk/hp]
  for(const k of names){
    const q=offers[k]
    features.push(+!!q,+(q?.why==='wall'),+(q?.why==='escape'),+(q?.why==='intercept'),
      (q?.kill??0),(q?.score??0)/hp,(q?.counter??0)/hp,q?.after?(b.risk-q.after.risk)/hp:0,
      q?.after?+(q.after.count===0):0)
  }
  if(!features.every(Number.isFinite))throw Error('Invalid alarm features')
  return {round:v.round,features:features.map(clip),offers}
}
export function select(model,observation){
  const {features:x,offers}=observation
  const take={cautious:'base',value:'base',rescue:'base',escape:offers.escape?'escape':'base',
    intercept:offers.intercept?'intercept':'base'}
  const best={cautious:.08,value:.025,rescue:.025}
  for(const k of names){
    if(!offers[k])continue
    const h=model.w[k]
    if(h.delta.length!==x.length)throw Error('Invalid watch model width')
    const v=dot(x,h.delta)
    const score={value:v,cautious:v,rescue:v+.12*dot(x,h.safety)}
    for(const t of Object.keys(score))if(score[t]>best[t]){take[t]=k;best[t]=score[t]}
  }
  return {base:'base',...take,auto:take[model.pick]??'base'}
}
export function watch(build,{model,force=null}){
  return (M,ctx,base,record)=>{
    const parent=build(M,ctx,base,record)
    let driver
    return v=>{
      if(driver)return driver(v)
      const hit=signals(M,v)
      if(!hit)return parent(v)
      const selection=select(model,hit),arm=force??selection.auto
      record({stage:'watch',hit,selection,arm})
      if(arm!=='base'&&!hit.offers[arm])throw Error('Unreachable alert plan')
      driver=arm==='base'?parent:guard(()=>parent,plans[arm])(M,ctx,base,record)
      return driver(v)
    }
  }
}
