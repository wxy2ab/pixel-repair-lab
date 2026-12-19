import {scan} from './mistvale-evolution-fork-source.mjs'
import {push} from './mistvale-evolution-fork-push.mjs'
import {hero} from './mistvale-evolution-fork-hero.mjs'
import {formation} from './mistvale-evolution-fork-formation.mjs'

export function state(M,live){
  const s=M.v4Visible(live)
  const friends=s.units.filter(u=>!u.side&&u.hp>0&&!u.guard)
  const foes=s.units.filter(u=>u.side&&u.hp>0&&!u.guard)
  const near=foes.filter(e=>friends.some(u=>M.distance(e,u)<=5)).length
  const sides=s.gold.length
  return {sides,mode:M.mapOf(s).rules.city?'city':'war',fog:!!s.fog,gold:s.gold[0],
    troops:friends.length,heroes:friends.filter(u=>u.type!=='leader'&&u.hero).length,
    visible:foes.length,near,contact:near===0?'clear':near*2>=friends.length?'pressure':'contact'}
}

// The same eligibility rule runs on victories and defeats. Take at most
// one point of each kind, always on the first eligible observation.
export function points(M,record){
  const result=[]
  let march=false,buy=false
  scan(record,({offset,round,action,view,first})=>{
    if(round<5||march&&buy)return
    if(!view.units.some(u=>!u.side&&u.type==='leader'))return
    const add=(kind,options,features)=>{
      const context=state(M,view)
      result.push({kind,offset,round,original:action,context,features,options})
    }
    if(!march&&first){
      const plan=push(M,view)
      if(plan){
        const trio=plan.orders.map(t=>t.action)
        add('advance',{duo:trio.slice(0,2),trio},plan)
        march=true
      }
    }
    if(!buy&&action.kind==='recruit'){
      const offer=hero(M,M.v4Visible(view),action)
      if(!offer)return
      const other=formation(M,view,action)
      const options={hero:[offer.action]},features={hero:offer.features}
      if(other){
        options.formation=[other.action]
        features.formation=other.features
      }
      add('purchase',options,features)
      buy=true
    }
  },['turn','recruit'])
  return result
}
