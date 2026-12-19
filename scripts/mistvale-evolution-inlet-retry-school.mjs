// A second shot is wasteful if the first one was underpowered.
// Compare teaching one lead striker before rushing the high sanctum
// with allowing the assault-time controller to choose its own student.
import {run} from './mistvale-evolution-inlet-retry.mjs'
import {drive as capital} from './mistvale-evolution-inlet-retry-capital.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
export const previous='180c590ee58508dda5ef7307f0e7b0643b64b17677f81380c049804cbe774f99'

export function menu(history,paid){
  const recent=paid.filter(t=>!t.duplicate&&t.report.hit)
  const low=t=>Math.min(99,...t.report.own.filter(e=>!e.removed).map(e=>e.left))
  const closest=recent.sort((a,b)=>low(a)-low(b)||a.report.hit-b.report.hit)[0]
  const fire=Math.min(6,Math.max(4,closest?.report.hit??5))
  return [
    {mode:'academy',start:3,fire,budget:1,kind:'bow',after:'counter'},
    {mode:'flurry',start:3,fire,budget:1,kind:'rider',student:'fast',after:'wings'},
    {mode:'pierce',start:3,fire:Math.max(5,fire),budget:1,kind:'team',student:'bow',prism:true,after:'counter'},
    {mode:'sight',start:2,fire,budget:1,kind:'bow',student:'bow',sight:true,after:'wings'},
    {mode:'focus',start:3,fire:Math.max(5,fire),budget:1,kind:'single',student:'fast',prism:true,edge:true,after:'wings'}
  ]
}
export function student(M,b,role){
  const score=u=>{
    const r=M.stats(u),a=r.attacks[0]
    return (a.damage+3)*(a.strikes+1)+(role==='bow'?12*r.reach:6*r.mp)+3*r.mp+7*Number(!!r.mobility?.fly)
  }
  return b.friends.filter(u=>!u.acted&&!u.guard&&!u.transport&&!u.z&&u.hp>0).sort((a,b)=>score(b)-score(a))[0]
}
export function course(M,b,q,chosen){
  const {s,friends}=b,{craft,build,lesson,item}=M.v11Orders
  const school=build(s,'academy',2)
  if(school)return school
  if(!q.student)return
  const u=friends.find(t=>t.id===chosen)
  if(!u||u.acted)return
  const train=lesson(s,u,'flurry')||q.sight&&lesson(s,u,'sight')
  if(train)return train
  if(q.prism&&(!u.gear||u.gear==='boots')){
    const buy=M.usable(s,u,'prism')?item(u,'prism','equip'):!s.bag.prism&&craft(s,'prism')
    return buy||build(s,'forge',2)
  }
}
export function drive(M,ctx,base,record,risk,q){
  const initial=capital(M,ctx,base,record,risk,q)
  let chosen
  return live=>{
    if(live.round<q.start||live.round>=q.fire)return initial(live)
    let driver,n=0
    return {next(v=live){
      if(!driver&&n++<35){
        const b=situation(M,v)
        if(b&&!b.direct){
          chosen??=student(M,b,q.student)?.id
          const action=course(M,b,q,chosen)
          if(action){
            ctx.notify({stage:'academy',round:v.round,action,student:chosen})
            return action
          }
        }
      }
      driver??=initial(v)
      return driver.next(v)
    }}
  }
}
await run({url:new URL(import.meta.url),main:import.meta.main,stage:'school',menu,drive,previous,stop:true})
