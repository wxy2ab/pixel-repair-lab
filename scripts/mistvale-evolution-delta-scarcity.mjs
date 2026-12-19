// A low-income opening has to fund the castle, recruits and first contact.
// The controller sees only publicly quoted actions and the current turn.
import {acquire} from './mistvale-evolution-delta-equip.mjs'
import {choose} from './mistvale-evolution-delta-draft.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
const upgrades={economy:[['mill',3],['market',3],['quarry',3]],
  advance:[['sanctum',4],['capital',3],['academy',2]],
  fort:[['academy',3],['forge',2],['capital',3]]}
export const lanes=Object.keys(upgrades)
const arms=['cross','solo','surge','grove','salvo','pickets','reserve','watch','widen','march','rampart','column']
export function programs(lane){
  const school=lanes.indexOf(lane),list=[]
  for(let phase=0;phase<6;phase++)for(let j=0;j<12;j++){
    const arm=arms[(j+school*4)%12]
    const start=1+(phase+school)%3
    const mode=['recruit','refill','hero','recruit'][(j+phase+school)%4]
    const role=['fast','defend','ranged','support'][(j+Math.floor(phase/2)+school)%4]
    const order=phase<3?'build':'buy'
    const invest=['aim','armor','horn'][(school+phase+j)%3]
    list.push({arm,start,lane,mode,role,order,invest,rank:(phase+j)%3})
  }
  return list
}
export function budget(M,ctx,base,q){
  const P=masked(visible(M))
  let purchased=false,paid=0
  return live=>{
    const age=live.round-q.start
    if(age<0||age>=5)return base(live)
    const buyAt=q.order==='buy'?0:1
    let driver,steps=0
    function play(v){
      const s=P.v4Visible(v)
      if(!s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0))return
      if(age===buyAt&&!purchased){
        let a
        if(q.mode==='recruit'&&q.rank){
          const menu=P.recruitTypes(s).map(type=>{
            const u=P.twilightUnit(s,{type,branch:0,side:0}),r=P.stats(u)
            return {type,cost:r.cost,value:4*r.mp+10*r.reach+Math.max(...r.attacks.map(w=>w.damage*w.strikes))}
          }).sort((a,b)=>b.value-a.value)
          const t=menu[q.rank],cells=P.recruitCells(v).filter(p=>!s.fog||P.explored(s,p))
          if(t&&cells.length)a=P.v11Orders.pay(s,{kind:'recruit',type:t.type,...cells.at(-1)},{gold:t.cost},8)
        }
        a??=choose(P,v,q,q.mode)
        if(a){
          if(['recruit','hireHero'].includes(a.kind)||a.op==='craft')purchased=true
          return a
        }
      }
      if(age===1-buyAt&&paid<2){
        for(const [k,n] of upgrades[q.lane]){
          const a=P.v11Orders.build(s,k,n,1,16)
          if(a){
            if(a.op==='upgrade'||a.op==='build'||a.op==='capital')paid++
            return a
          }
        }
      }
      if(age>=2&&age<=3)return acquire(P,v,{[q.invest]:true})
    }
    return {next(v=live){
      if(!driver&&steps++<20){
        const a=play(v)
        if(a){
          ctx.notify({stage:'scarcity',round:v.round,action:a})
          return a
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
