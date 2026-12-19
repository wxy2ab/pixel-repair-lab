// Alternative reserve routing, preserving the same market and strike rules.
import {version} from './mistvale-evolution-jobs.mjs'
import {campaign,options} from './mistvale-evolution-truce-hard-games.mjs'
import {strategy,lanes} from './mistvale-evolution-truce-hard-policy.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {stock} from './mistvale-evolution-concert-hard-wind.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {column,target,build} from './mistvale-evolution-truce-hard-wing.mjs'
import {shots,actions} from './mistvale-evolution-sequence-volley.mjs'
const revision=version([import.meta.url,...['truce-hard-games','truce-hard-policy','concert-hard-wind',
  'truce-hard-wing','sequence-volley','rally-field-policy','crossfire-hard-policy'].map(t=>'mistvale-evolution-'+t+'.mjs')])
// Select a route via the projection of the public fort onto the
// home-side boundary. Do not query off-screen terrain to plan a route.
export function corner(M,c,goal,axis,depth){
  const h=c.chief,w=c.map.w-1,height=c.map.h-1
  const project=(a,b,max)=>Math.max(0,Math.min(max,Math.round(a+(a-b)*depth)))
  if(axis>0)return {x:goal.x,y:project(h.y,goal.y,height),z:0}
  return {x:project(h.x,goal.x,w),y:goal.y,z:0}
}
export function reserveMove(M,v,c,u,goal,spec,passed){
  const d=M.distance
  const pivot=corner(M,c,goal,spec.flank,spec.depth)
  if(d(pivot,u)<=6||d(goal,u)<d(pivot,goal)||d(goal,u)<8)passed.add(u.id)
  const follow=passed.has(u.id)
  const anchor=follow?goal:pivot
  const r=c.range.get(u)
  if(d(goal,u)<=r.reach)return
  const value=p=>{
    const risk=c.foes.filter(t=>d(goal,t)>6).reduce((n,t)=>{
      const x=c.range.get(t),gap=d(p,t)-x.reach
      if(gap>x.mp+1)return n
      return n+(gap<=0?6:gap<=x.mp/2?3:1)
    },0)
    const side=follow?0:d(goal,p)*.28
    return Math.abs(d(anchor,p)-(follow?r.reach:0))+side+.55*risk-.08*p.cost
  }
  const cells=M.moves(v,u.id,true).filter(p=>!p.z&&p.cost>0&&p.cost<=u.mp&&d(anchor,p)<d(anchor,u)&&
    (c.s.fog&&!M.explored(c.s,p)||!M.wildAt?.(c.s,p)&&!M.defensePreview?.(c.s,u,p)?.failed))
  cells.sort((a,b)=>value(a)-value(b))
  const next=cells[0]
  if(next)return {kind:'move',id:u.id,x:next.x,y:next.y,z:0}
}
export function raid(M,ctx,model,task,log){
  const {spec,start}=task,prior=strategy(M,ctx,model,task,log)
  let locked
  const team=new Set(),passed=new Set()
  return live=>{
    const elapsed=live.round-start
    if(elapsed<spec.supply||elapsed>=spec.until)return prior(live)
    let driver,n=0,trades=0,used=false,pending
    const moved=new Set()
    return {next(v=live){
      const emit=(a,reason,info={})=>send(ctx,log,v.round,a,reason,info)
      if(!driver&&n++<50){
        const s=M.v4Visible(v)
        if(s.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0)){
          if(pending){
            const a=pending;pending=null
            if(M.preview(s,a.id,a.target,a.attack))return emit(a,'confirm')
          }
          if(!used&&trades++<6){
            const a=stock(M,s,spec.gold)
            if(a)return emit(a,'supply',{coins:s.gold[0]})
          }
          if(elapsed>=spec.launch){
            const c=front(M,s),r=target(M,c,spec.style,locked)
            if(r){
              const {goal,lord,side}=r
              locked=side
              const info={goal:[goal.x,goal.y],visible:!!lord,side}
              if(lord){
                const q=shots(M,v,lord.id)
                if(q?.best.length){
                  if(q.buff)return emit(q.buff,'surge',info)
                  const idx=(spec.order?.[n-1]??0)%q.best.length
                  const [a,b]=actions(q.best[idx],lord.id)
                  pending=b
                  return emit(a,'opening',{...info,target:lord.id,hp:lord.hp,count:q.best.length})
                }
              }
              if(moved.size<spec.width){
                for(const u of column(M,c,goal,spec,moved,team)){
                  const a=reserveMove(M,v,c,u,goal,spec,passed)
                  if(!a)continue
                  moved.add(u.id);team.add(u.id)
                  return emit(a,'ride',{...info,before:M.distance(u,goal),after:M.distance(a,goal)})
                }
              }
              if(!used&&moved.size>=spec.quorum&&M.usable(s,c.chief,'tailwind')){
                const n=moved.size
                moved.clear();used=true
                return emit(M.v11Orders.item(c.chief,'tailwind'),'wind',{...info,n})
              }
            }
          }
        }
      }
      driver??=prior(v)
      return driver.next(v)
    }}
  }
}
export const sets={
 edge:[[18,21,6,1,4,0],[18,21,6,1,4,3],[18,22,8,1,0,3],[18,21,5,-1,4,3]],
 turn:[[20,23,6,1,0,3],[22,24,7,1,3,3],[24,27,5,1,0,0],[27,31,7,1,0,0]]
}
export function run({group='edge',...opts}={}){
  const proposals=sets[group].map((row,i)=>{
    const t=build([...row,'far',false,1,0,2],i,group)
    t.spec.depth=.25
    return t
  })
  return campaign(raid,proposals,revision,opts)
}
if(import.meta.main)run(options())
