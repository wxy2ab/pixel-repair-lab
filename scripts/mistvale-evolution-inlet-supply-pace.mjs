// Steering after the first procurement round. Meetings are estimates
// from visible units. No committed stop turn or fixed formation.
import {situation} from './mistvale-evolution-toll-position.mjs'
import {release} from './mistvale-evolution-tideline-gate.mjs'
import {plans} from './mistvale-evolution-tideline-draft.mjs'
const total=(xs,f)=>xs.reduce((n,t)=>n+f(t),0)
export function condition(M,v){
  const b=situation(M,v)
  if(!b)return {stop:'no-commander'}
  const {s,friends,lord,foes}=b
  const fight=friends.filter(t=>foes.some(({u,r})=>M.distance(t,u)<=r.mp+r.reach))
  const urgent=fight.filter(u=>u.hp*2<=M.stats(u).hp)
  const near=friends.filter(t=>M.distance(t,lord)<=5)
  const wall=t=>['line','armor'].includes(M.formation(t))
  const covered=near.filter(t=>wall(t)&&near.some(u=>u!==t&&M.stats(u).heal>0&&M.distance(u,t)<=2))
  const support=near.filter(t=>M.stats(t).reach>=2)
  const kits=total(['potion','elixir'],k=>s.bag?.[k]??0)
  const load={engaged:fight.length,urgent:urgent.length,home:near.length,restored:covered.length,
    ranged:support.length,kits,cash:s.gold[0],income:M.income(s,0),direct:b.direct}
  const stop=b.direct?'commander':urgent.length>kits?'heal':fight.length>=2?'contact':
    covered.length&&support.length>=2?'formed':near.length>=6?'congestion':
    s.gold[0]<9&&M.income(s,0)<6?'cash':null
  return {...load,stop}
}
export function pace(arm,mode){
  if(!plans[arm]||!['single','adaptive'].includes(mode))throw Error('Unknown purchase schedule')
  return (M,ctx,base,record)=>{
    const drive=release(M,ctx,base,record,plans[arm])
    let stop=false
    return v=>{
      if(v.round<5||stop||v.round>plans[arm].until)return base(v)
      if(v.round>5){
        const current=mode==='single'?{stop:'single'}:condition(M,v)
        record({stage:'handoff',round:v.round,...current})
        if(current.stop){stop=true;return base(v)}
      }
      return drive(v)
    }
  }
}
