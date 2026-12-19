// Portable options for the common round-five public prefix. The economy
// still follows the chosen parent. Each field controller is per-seat.
import {guard,plans as defense} from './mistvale-evolution-inlet-lance-breakwater-guard.mjs'
import {player,variants} from './mistvale-evolution-inlet-lance-policy.mjs'
import {surge,plans as waves} from './mistvale-evolution-inlet-lance-bank.mjs'

export const menu=['stride','convoy','screen','focus','bank','wing']
export const family=a=>['screen','focus'].includes(a)?'guard':['stride','convoy'].includes(a)?'march':'reserve'
export function route(build,a){
  if(!menu.includes(a))throw Error('Unknown field strategy')
  return (M,ctx,base,record)=>{
    const normal=build(M,ctx,base,record)
    const parent=()=>normal
    const field=family(a)==='guard'?guard(parent,defense[a]):
      family(a)==='march'?player(parent,{...variants[a],start:5}):
      surge(parent,{...waves.bank,...(a==='wing'?{side:1,stock:2,screen:2,launch:7}:{} )})
    const active=field(M,ctx,base,record)
    return v=>v.round>=5&&v.config.townLimits?.actions?active(v):normal(v)
  }
}
const clamp=x=>Math.max(-2,Math.min(2,x))
export function input({c,x,now:t},arm){
  const delta=k=>t[k]-x[k]
  const f=[1,+(c.n===2),+(c.n===4),+(c.goal==='leaders'),+(c.slots===1),+(c.fog==='all'),c.first,
    +(arm==='guild'),+(arm==='line'),c.rich/3,c.size/5,t.army_n/8,t.army_ranged/3,t.army_front/3,
    t.army_shielded/3,t.army_healing/3,t.army_bonus/5,t.army_penalty/5,t.army_gear/5,t.enemy_n/8,
    t.enemy_ranged/3,t.army_hp/250,t.enemy_hp/250,t.contactCover,t.villageAhead,t.roadAhead,
    t.terrain_goodMeeting,t.terrain_flanks,t.unknown,t.distance/20,t.eta/5,t.nearMeet,t.nearHome,
    t.shop_income/20,t.shop_gold/60,t.shop_heroLack/30,t.shop_affordable/8,t.matrix_favorable/5,
    t.matrix_isolated/5,t.matrix_healing/4,t.matrix_support/4,t.matrix_ownGround/4,t.matrix_adverse/5,
    delta('army_hp')/100,delta('enemy_n')/5,delta('shop_income')/10,delta('distance')/6,
    +(t.enemy_n>0),Math.max(0,t.army_ranged-t.army_shielded-t.army_front)/3]
  if(!f.every(Number.isFinite))throw Error('Incomplete R5 board')
  return f.map(clamp)
}
export const dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0)
export function pick(model,view,arm){
  const x=input(view,arm)
  let best=null,margin=model.margin
  for(const a of menu){
    const w=model.w[a]
    if(!w)continue
    if(w.length!==x.length)throw Error('Wrong player width')
    const y=dot(w,x)
    if(y>margin){best=a;margin=y}
  }
  return best
}
