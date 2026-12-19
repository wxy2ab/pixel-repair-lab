import {raid} from './mistvale-evolution-inlet-ferry-raid.mjs'

// A lateral route waypoint is an incentive only. Never change either the
// public terrain or legal move menu. Score cells leading past a crowded
// center more highly until the squad has covered half the crossing.
export function waypoint(M,s,u,target,width){
  const chief=s.units.find(t=>!t.side&&t.type==='leader')
  if(!chief||!width)return null
  const d=M.distance(chief,target)
  if(d<14||M.distance(u,target)<=.54*d)return null
  const {w,h}=M.mapOf(s),dx=target.x-chief.x,dy=target.y-chief.y
  const bound=(v,n)=>Math.max(1,Math.min(n-2,Math.round(v)))
  return {x:bound(chief.x+.45*dx-width*dy,w),y:bound(chief.y+.45*dy+width*dx,h),z:0}
}
export const attempts=[
  {name:'late',start:6,min:3,width:0},
  {name:'together',start:7,min:3,width:0},
  {name:'near',start:4,min:4,width:.19},
  {name:'far',start:4,min:4,width:-.19},
  {name:'swing',start:5,min:3,width:.23},
  {name:'hook',start:5,min:3,width:-.23},
  {name:'cross',start:6,min:3,width:.21},
  {name:'scissor',start:6,min:3,width:-.21},
  {name:'paired',start:3,min:4,width:.21,split:true},
  {name:'archers',start:3,min:4,width:-.21,split:true},
  {name:'rush',start:3,min:5,width:.27},
  {name:'cut',start:4,min:5,width:.32}
]
export function flank(options){
  return (M,ctx,base,record)=>{
    const planner=Object.create(M,{distanceTo:{value:(s,u,goals)=>{
      const cost=M.distanceTo(s,u,goals),point=waypoint(M,s,u,goals[0],options.width)
      return point?p=>.4*cost(p)+1.5*M.distance(p,point):cost
    }}})
    const driver=raid(options)(planner,ctx,base,record)
    return initial=>{
      if(initial.config.victory!=='leaders'||initial.round<options.start)return driver(initial)
      let ordinary
      return {next(v=initial){
        if(!ordinary){
          const stock=v.bag.tailwind??0
          const action=M.v11Orders.act('craft','tailwind')
          if(stock<4&&M.economy.quote(v,action)){
            record({stage:'raid',role:'stock',round:v.round,action,stock})
            ctx.notify({stage:'raid',round:v.round,action})
            return action
          }
          ordinary=driver(v)
        }
        return ordinary.next(v)
      }}
    }
  }
}
