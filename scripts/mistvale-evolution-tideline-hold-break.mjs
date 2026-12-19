// Displace the commander along the perimeter before a distant enemy
// archer can close. Moves and augmentation depend only on the public view.
import {run} from './mistvale-evolution-tideline-hold.mjs'
import {keys as before} from './mistvale-evolution-tideline-hold-bank.mjs'
import {originalTurn,order,branch} from './mistvale-evolution-tideline-hold-screen.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {restrict} from './mistvale-evolution-harbor-retain.mjs'
import {afterKill} from './mistvale-evolution-tideline-hold-live.mjs'

export const keys=[...before,'7ec9c970382ab01bb26717fb2b5305fc7e813c263e02ce155ce43dc0ead7a0d0']
export function menu(history){
  const first=order(history)[0]
  const kill=first.report.own.find(e=>e.removed).round
  const plans=[]
  for(const [shift,arm] of [[0,'wings'],[1,'counter'],[2,'original']]){
    for(const [axis,reach] of [[0,0],[1,9],[-1,9],[1,20],[-1,20]]){
      const mode='break-'+arm+'-'+(axis?(reach===9?'near':'far'):'hold')
      plans.push({n:first.n,q:{mode,arm,axis,reach,after:!shift,start:Math.max(2,kill-Math.max(0,shift-1))}})
    }
  }
  return plans
}
export function retreat(M,b,origin,q){
  const {s,lord,foes,friends}=b
  if(!lord.mp||lord.acted||!q.axis)return
  const field=publicField(M,s),w=field.tiles[0].length-1,h=field.tiles.length-1
  const dx=origin.x-w/2,dy=origin.y-h/2,length=Math.max(1,Math.hypot(dx,dy))
  const score=p=>{
    const x=p.x-origin.x,y=p.y-origin.y
    const progress=q.axis*(y*dx-x*dy)/length
    const near=Math.min(p.x,w-p.x,p.y,h-p.y)
    const dist=M.distance(origin,p)
    const exposure=foes.reduce((n,{u,r})=>n+Math.max(0,3*r.mp+r.reach-M.distance(u,p))*(r.reach>=2?2:1),0)
    const allies=friends.filter(u=>M.distance(p,u)===1&&['armor','line'].includes(M.formation(u))).length
    const unit={...lord,x:p.x,y:p.y,z:0}
    return 4*progress-1.5*near-3*exposure+.14*M.evasion(s,unit)+3*allies+
      2*Math.min(dist,q.reach)-7*Math.max(0,dist-q.reach)
  }
  let best=score(lord)+1,cell
  for(const p of M.moves(s,lord.id,false)){
    if(!p.cost||p.cost>lord.mp||p.z||!p.path.every(field.safe)||!field.safe(p))continue
    if(M.wildAt?.(s,p)||M.defensePreview?.(s,lord,p))continue
    const v=score(p)
    if(v>best){cell=p;best=v}
  }
  return cell&&M.v11Orders.move(lord,cell)
}
export function drive(M,ctx,base,record,risk,p,q){
  const initial=originalTurn(M,ctx,base,record,risk,p)
  const follow=q.arm==='original'?initial:afterKill(M,ctx,base,record,risk,initial,q.arm)
  // The after-kill controller must also observe the decisive attack.
  let origin
  const displace=live=>{
    const round=live.round
    if(round>q.start+3)return follow(live)
    let turn,n=0,boosts=0
    return {next(v=live){
      const b=situation(M,v)
      if(!b)return {kind:'end'}
      const {s,lord}=b
      origin??={x:lord.x,y:lord.y,z:0}
      if(!turn&&n++<12&&!lord.acted&&q.axis){
        let a=retreat(M,b,origin,q)
        if(!a&&lord.mp<=1&&M.distance(lord,origin)+3<=q.reach&&boosts<(q.reach>9?2:0)){
          const {craft,item}=M.v11Orders
          a=M.usable(s,lord,'elixir')?item(lord,'elixir'):!s.bag.elixir&&craft(s,'elixir',24)
          if(a?.kind==='use')boosts++
        }
        if(a){ctx.notify({stage:'break',action:a,round,origin});return a}
      }
      const view=restrict(v,[lord.id])
      turn??=follow(view)
      return turn.next(view)
    }}
  }
  return branch(M,follow,displace,q,new Set())
}
await run({url:new URL(import.meta.url),main:import.meta.main,keys,stage:'break',menu,drive,stop:true})
