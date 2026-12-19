// Rebuild a column each round. Remember seen commanders and public castles.
// A party can use the next income to face a different army after a kill.
import {wing,variants} from './mistvale-evolution-inlet-scout-flank.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {salvos} from './mistvale-evolution-tideline-hit-policy.mjs'

export const options=[
  [3,6,0,'bow'],[4,5,0,'bow'],[2,6,0,'fast'],[null,4,1,'bow'],
  [null,5,1,'fast'],[null,4,0,'bow'],[null,5,0,'fast'],[null,5,1,'bow'],
  [null,4,1,'fast'],[5,6,0,'bow'],[1,6,0,'fast'],[null,5,0,'bow']
].flatMap(v=>[false,true].map(horn=>[...v,horn])).map(([lead,start,rank,role,horn],i)=>
  ({name:'hunt'+i,lead,start,rank,role,horn}))

export function team(P,c,goal,role){
  return c.line.filter(u=>!u.guard&&!u.acted&&!u.z&&u.hp>0&&!u.transport).map(u=>{
    const r=c.range.get(u)
    const steps=Math.max(0,P.distance(u,goal)-u.mp-r.reach)/Math.max(1,r.mp)
    const raw=Math.max(0,...r.attacks.map(w=>(w.damage+3)*(w.strikes+1)))
    const score=raw+2*r.reach-6*steps+1.7*r.mp+(role==='bow'?12*+(r.reach>=3):7*+(r.reach===1))
    return {id:u.id,score:+score.toFixed(3)}
  }).sort((a,b)=>b.score-a.score).slice(0,3)
}
export function hunt(spec){
  return (M,ctx,base,record)=>{
    const P=visible(M),{move,item,craft,build,lesson,funds}=P.v11Orders
    const opening=spec.lead===null?base:wing(variants[spec.lead])(M,ctx,base,record)
    const gone=new Set(),memory=new Map()
    let first=true,last
    return initial=>{
      if(initial.round<spec.start)return opening(initial)
      if(initial.round>13||initial.config.townLimits?.actions||initial.config.victory!=='leaders')return base(initial)
      const touched=new Set(),spent=new Set(),moved=new Set(),blocked=new Set()
      let turn,orders=0,focus,crew,spentHorn=0,refill=0
      function next(v){
        const s=P.v4Visible(v),c=P.v7Context(s)
        if(!c.chief)return
        if(last&&last.round===s.round&&!s.units.some(u=>u.id===last.id)&&(!s.fog||P.explored(s,last))){
          gone.add(last.side);focus=null;crew=null;last=null
        }
        for(const t of c.ranked)if(t.goal)memory.set(t.side,{x:t.goal.x,y:t.goal.y,z:0})
        const targets=c.ranked.filter(t=>!gone.has(t.side)&&t.goal)
        if(!focus){
          const t=targets[first?spec.rank:0]??targets[0]
          if(!t)return
          first=false;focus=t.side
        }
        const t=c.ranked.find(t=>t.side===focus),foe=t?.lord,goal=t?.goal??memory.get(focus)
        if(!goal)return
        crew??=team(P,c,goal,spec.role)
        const buy=(u,k,mode='use')=>P.usable(s,u,k)?item(u,k,mode):!s.bag[k]&&craft(s,k)
        const send=(action,why)=>{
          ctx.notify({stage:'hunt',why,action,round:s.round,team:crew.map(t=>t.id),focus,funds:funds(s)})
          return action
        }
        if(foe){
          const shooter=c.line.find(u=>spent.has(u.id)&&u.acted&&P.inReach(s,u,foe,c.range.get(u).reach))
          if(shooter&&spentHorn<2){
            const a=buy(shooter,'skyhorn')||spec.horn&&build(s,'sanctum',4,1)
            if(a){if(a.kind==='use')spentHorn++;return send(a,'repeat')}
          }
          const hit=salvos(P,s,c,foe,v,{safe:false})
          if(hit){
            const {u,p,attack}=hit
            if(u!==p)return send(move(u,p),'aim')
            const pool=s.commands[0]
            if(!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length)
              return send({kind:'order',id:u.id,order:'charge'},'charge')
            if(!spent.has(u.id)){
              const a=lesson(s,u,'flurry')||lesson(s,u,'focus')||
                spec.horn&&!s.bag.skyhorn&&craft(s,'skyhorn')||
                (!u.gear||u.gear==='boots')&&buy(u,'prism','equip')||
                !u.tonic&&buy(u,'hawkbrew')||u.gear&&lesson(s,u,'temper')||lesson(s,u,'aimcraft')
              if(a)return send(a,'power')
            }
            if(!P.preview(s,u.id,foe.id,attack))return
            spent.add(u.id)
            last={round:s.round,side:foe.side,id:foe.id,x:foe.x,y:foe.y,z:0}
            return send({kind:'attack',id:u.id,target:foe.id,attack},'strike')
          }
        }
        for(const a of crew){
          const u=c.line.find(t=>t.id===a.id)
          if(!u||u.acted||u.hp<=0||blocked.has(u.id))continue
          const r=c.range.get(u),gap=P.distance(u,goal)-r.reach
          if(!touched.has(u.id)&&gap>r.mp*2){
            const prep=(!u.gear&&buy(u,'boots','equip'))||(!spec.horn&&lesson(s,u,'march'))
            if(prep)return send(prep,'pace')
            touched.add(u.id)
          }
          if(u.mp&&!moved.has(u.id)){
            const p=approach(P,v,c,u,goal,0,spec.role==='fast'?1:-1)
            moved.add(u.id)
            if(p)return send(p,'advance')
          }
          if(refill<10&&u.mp<r.mp&&gap>0){
            const extra=buy(u,'elixir')
            if(extra){
              if(extra.kind==='use'){refill++;moved.delete(u.id)}
              return send(extra,'refill')
            }
          }
          blocked.add(u.id)
        }
      }
      return {next(v=initial){
        if(!turn&&orders++<128){
          const a=next(v)
          if(a)return a
        }
        turn??=base(v)
        return turn.next(v)
      }}
    }
  }
}
