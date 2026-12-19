// Test different sources of crystal, wood, metal and gold from turn 1.
// The offer is repriced on every real transaction, without changing the
// original policy's legal menus or assuming future combat outcomes.
import {run} from './mistvale-evolution-inlet-retry.mjs'
import {drive as capital} from './mistvale-evolution-inlet-retry-capital.mjs'
import {drive as school} from './mistvale-evolution-inlet-retry-school.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
export const previous='91c11ecad68842002bf06dd77ebb66e4024c682fbdaad229294e7c7cd673262d'
export function menu(history,paid){
  const early=paid.map(t=>t.report.early??t.report.alive).sort((a,b)=>a-b)
  const fire=Math.max(5,Math.min(6,early[Math.floor(early.length/4)]-2))
  const q={start:3,fire,budget:1,kind:'bow',after:'counter'}
  return [
    {...q,mode:'lake',city:'haven',branch:1},
    {...q,mode:'market',city:'guild',branch:1},
    {...q,mode:'metal',city:'citadel',branch:2,student:'fast',kind:'rider',after:'wings'},
    {...q,mode:'tonic',city:'haven',branch:2,student:'bow',prism:true,kind:'team',after:'wings'},
    {...q,mode:'tower',city:'citadel',branch:1,kind:'rider',early:true}
  ]
}
export function invest(M,s,q){
  const {pay,build}=M.v11Orders
  const capital=level=>{
    const current=M.capitalLevel(s,0)
    if(current>=level)return
    const type=s.eco.capitals?.[0]?.type??q.city
    const stage=M.capitalPaths[type].stages[current-1]
    if(M.ecoCount(s,0)<stage.need)return
    return pay(s,{kind:'economy',op:'capital',type},stage.cost)
  }
  if(s.round===1)return build(s,'market',2)||capital(2)||build(s,'mill',2)||
    build(s,'quarry',2,q.branch)||build(s,'sanctum',1)
  return q.early&&capital(3)||build(s,'sanctum',3)||build(s,'quarry',2,q.branch)||capital(3)||
    build(s,'academy',2)||build(s,'forge',2)
}
export function drive(M,ctx,base,record,risk,q){
  const next=(q.student?school:capital)(M,ctx,base,record,risk,q)
  return live=>{
    if(live.round>2)return next(live)
    let driver,n=0
    return {next(v=live){
      if(!driver&&n++<54){
        const b=situation(M,v)
        if(b&&!b.direct){
          const action=invest(M,b.s,q)
          if(action){
            ctx.notify({stage:'town',round:v.round,action})
            return action
          }
        }
      }
      driver??=next(v)
      return driver.next(v)
    }}
  }
}
await run({url:new URL(import.meta.url),main:import.meta.main,stage:'town',menu,drive,previous,stop:true})
