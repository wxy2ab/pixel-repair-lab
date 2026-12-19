// In a duel the second player may have one fewer economy phase before
// contact. Buy access, practice, and protection at three separate deadlines.
import {field} from './mistvale-evolution-estuary-force.mjs'
import {lookup} from './mistvale-evolution-estuary-choose.mjs'
import {budget} from './mistvale-evolution-delta-mobile.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {reinforce} from './mistvale-evolution-cairn-shelter.mjs'
import {fill} from './mistvale-evolution-cairn-formation.mjs'
import {strategy,methods} from './mistvale-evolution-tideline-hit-policy.mjs'

export const plans={
  prior:{},
  shelter:{guard:4},
  detour:{guard:5,move:{start:5,span:3,role:'right',mode:'wind',lane:'lateral'}},
  surprise:{supply:4,go:5},
  covered:{supply:5,go:6,move:{start:4,span:2,role:'left',mode:'cover',lane:'conceal'}}
}
function provision(M,b){
  const {s}=b,{build,craft}=M.v11Orders
  if(s.bag.skyhorn)return
  // Sanctuary IV has a different gate from the lower ranks.
  const gate=M.buildingGate(s,'sanctum',4)
  const capital=M.capitalLevel(s,0)
  if(capital<gate.capital){
    const a=build(s,'capital',gate.capital,1,22)
    if(a)return a
  }
  return build(s,'sanctum',4,1,22)||craft(s,'skyhorn',20)
}
function defend(M,v,b,q){
  const {lord,s,friends}=b,{funds,craft,lesson,item}=M.v11Orders
  const price=b.direct?0:24
  if(M.stats(lord).hp-lord.hp>=9){
    const a=M.usable(s,lord,'potion')?item(lord,'potion'):!s.bag.potion&&craft(s,'potion',price)
    if(a)return a
  }
  if(!lord.gear){
    const a=M.usable(s,lord,'cloak')?item(lord,'cloak','equip'):!s.bag.cloak&&craft(s,'cloak',price)
    if(a)return a
  }
  const boost=lesson(s,lord,'vigor',price)||lesson(s,lord,'ironhide',price)
  if(boost)return boost
  const pool=s.commands?.[0]
  if(s.round>=5&&pool&&!pool.used&&pool.points>=M.commandTypes.ward.cost&&M.recipients(s,lord.id,'ward').length)
    return {kind:'order',order:'ward',id:lord.id}
  if(!q.move&&s.round>=5&&friends.filter(u=>M.distance(u,lord)===1).length<4){
    const move=reinforce(M,b,{threats:[]})
    if(move)return move
    if(funds(s)>price+20)return fill(M,v,b,price)
  }
}
export function duel(M,ctx,base,record,q,player){
  let play
  return live=>{
    if(live.config.sides!==2||live.config.victory!=='leaders'||M.townLimits(live).actions)return base(live)
    if(!play){
      const name=lookup(live.config,player.policy)
      const main=field(M,ctx,base,record,player.risk,player.options[name])
      const rush=q.supply?strategy(M,ctx,base,record,player.risk,
        {...methods.find(m=>m.name==='bank'),start:q.supply,go:q.go}):main
      const turn=q.move&&live.fog?budget(M,ctx,rush,q.move):rush
      play=v=>{
        if(v.round<(q.supply??q.guard??99)||v.round>(q.go??7))return turn(v)
        let active,n=0
        return {next(s=v){
          if(!active&&n++<24){
            const b=situation(M,s)
            const action=b&&(q.supply?provision(M,b):defend(M,s,b,q))
            if(action){
              ctx.notify({stage:'duel',round:v.round,action,why:q.supply?'horn':'protect'})
              return action
            }
          }
          active??=turn(s)
          return active.next(s)
        }}
      }
    }
    return play(live)
  }
}
