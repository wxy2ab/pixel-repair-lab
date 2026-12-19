// If the previous formation needed only four wind refills, spend the
// last economy window on a forge and a second-tier item instead of a
// surplus refill and a late recruit unable to move this turn.
import {driver as previous,extend} from './mistvale-evolution-rally-stage-2.mjs'
export const files=['mistvale-evolution-rally-stage-1.mjs','mistvale-evolution-rally-stage-2.mjs',
  'mistvale-evolution-expedition-end-order.mjs']

export function proposals(t,history,db){
  const best=history.filter(z=>z.step===2&&z.marks.length)
    .sort((a,b)=>a.closestHP-b.closestHP)[0]
  if(!best)return []
  const turn=best.hits.at(-1).round
  const list=[]
  for(const item of ['trueglass','prism'])for(const index of [2,1,0])list.push({item,index})
  list.push({index:2,item:'trueglass',swap:4},{index:2,item:'prism',swap:2,pick:1},
    {index:0,item:'prism',swap:4},{index:1,item:'trueglass',swap:2,pick:1})
  return list.map(spec=>extend(db,best,turn,spec))
}
export function select(M,c,index){
  const reach=u=>c.range.get(u).reach
  return c.line.filter(u=>!u.guard&&!u.transport&&!u.z&&!u.acted&&u.hp>0&&reach(u)>=3)
    .sort((a,b)=>reach(b)-reach(a)||a.id-b.id)[index]
}
export function order(M,s,c,spec){
  const {item,index}=spec,{build,craft}=M.v11Orders
  const u=select(M,c,index)
  if(!u||u.gear)return
  if(M.usable(s,u,item))return M.v11Orders.item(u,item,'equip')
  if(!M.economy.has(s,0,'forge',1,2))return build(s,'forge',2,1)
  return craft(s,item)
}
export function driver(M,ctx,task,log){
  const p=structuredClone(task.origin),spec=task.spec
  p.origin.spec.launch=spec.round
  if(spec.swap){
    p.spec.swap=spec.swap
    p.spec.pick=spec.pick
  }
  const run=previous(M,ctx,p,log)
  return live=>{
    const round=live.round
    if(round!==spec.round)return run(live)
    let driver,n=0
    return {next(v=live){
      if(!driver&&n++<6){
        const s=M.v4Visible(v),c=M.v7Context(s)
        const action=order(M,s,c,spec)
        if(action){
          ctx.notify({round,action,stage:'rally-arm',stock:M.ecoStock(s,0)})
          return action
        }
      }
      driver??=run(v)
      return driver.next(v)
    }}
  }
}
