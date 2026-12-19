import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {salvos} from './mistvale-evolution-tideline-hit-policy.mjs'

export function pursuit(M,ctx,base,create,q){
  const P=masked(visible(M)),{craft,item,move,lesson}=P.v11Orders,d=P.distance
  let watch,armed,goal,side
  const searched=[]
  const pending=[]
  const initial=create({...ctx,notify:t=>pending.push(t)})
  return live=>{
    const moved=new Set(),fired=new Set()
    let turn,n=0,escape=false,uses=0,horns=0
    function choose(v){
      const s=P.v4Visible(v),c=P.v7Context(s),chief=c.chief
      if(!chief)return
      const rival=c.ranked.find(t=>t.lord)??c.ranked.find(t=>t.goal)
      if(!side&&rival)side=rival.side
      if(rival?.goal&&!goal)goal={x:rival.goal.x,y:rival.goal.y,z:0}
      const enemy=rival?.lord
      if(!goal&&!enemy)return
      const supply=(u,k,mode='use')=>P.usable(s,u,k)?item(u,k,mode):!s.bag[k]&&craft(s,k)
      const line=c.line.filter(z=>!z.guard&&!z.transport&&!z.z&&z.type!=='leader'&&z.hp>0)
      const power=u=>c.range.get(u).mp+Math.max(...c.range.get(u).attacks.map(w=>w.damage*w.strikes))
      const u=line.sort((a,b)=>power(b)-power(a))[0]
      if(!escape&&chief.mp&&!chief.acted&&q.escape){
        escape=true
        const score=z=>{
          const safety=Math.min(d(z,goal),...c.foes.map(t=>d(z,t)-c.range.get(t).mp))
          return safety+q.axis*(z.y-chief.y)*.35+Number(P.explored(s,z)&&['h','k','f','c'].includes(P.mapOf(s).tiles[z.y][z.x]))*2
        }
        const far=P.moves(v,chief.id,true).filter(z=>z.path?.length&&!z.z).sort((a,b)=>score(b)-score(a))[0]
        if(far&&score(far)>score(chief))return move(chief,far)
      }
      if(q.guard&&!chief.tonic){
        const a=supply(chief,'oakbalm')
        if(a)return a
      }
      if(!u)return
      if(q.horn&&!s.bag.skyhorn&&horns===0){
        const buy=craft(s,'skyhorn')||P.v11Orders.build(s,'sanctum',4,1)||P.v11Orders.build(s,'capital',3,1)
        if(buy)return buy
      }
      if(enemy){
        const spent=line.find(z=>fired.has(z.id)&&z.acted&&P.inReach(s,z,enemy,c.range.get(z).reach))
        if(spent&&horns<2){
          const a=supply(spent,'skyhorn')
          if(a){if(a.kind==='use')horns++;return a}
        }
        const shot=salvos(P,s,c,enemy,v,{safe:false})
        if(shot){
          const {u:z,p,attack}=shot,pool=s.commands[0]
          if(p!==z)return move(z,p)
          if(!pool.used&&pool.points>=3&&P.recipients(s,z.id,'charge').length)return {kind:'order',order:'charge',id:z.id}
          if(q.boost&&z.hero){
            const skill=P.heroTree(s,z).find(t=>t.id==='strength'&&!t.reason)
            if(skill)return {kind:'talent',id:z.id,talent:skill.id}
            const up=P.heroUpgrade(s,z)
            if(up&&up.level<=q.boost&&up.methods.some(t=>t.id==='resources')){
              const train=P.v11Orders.pay(s,{kind:'levelHero',id:z.id,method:'resources'},up.cost,35)
              if(train?.kind==='economy'||train&&up.methods.some(t=>t.id==='resources'&&!t.reason))return train
            }
          }
          const a=lesson(s,z,'flurry')||(!z.gear||z.gear==='boots')&&supply(z,'prism','equip')||
            z.gear==='prism'&&lesson(s,z,'temper')||!z.tonic&&supply(z,'hawkbrew')||lesson(s,z,'sight')
          if(a)return a
          fired.add(z.id)
          return {kind:'attack',id:z.id,target:enemy.id,attack}
        }
      }
      if(u.acted)return {kind:'end'}
      if(!moved.has(u.id)&&u.mp){
        moved.add(u.id)
        if(enemy||d(u,goal)>6){
          const step=approach(P,v,c,u,enemy??goal,0,q.axis)
          if(step)return step
        }else{
          searched.push({x:u.x,y:u.y})
          const score=z=>{
            const gap=d(z,goal),fresh=Math.min(6,...searched.map(t=>d(t,z)))
            return -Math.abs(gap-q.radius)*2+fresh*1.5+q.arc*(z.y-goal.y)+q.axis*(z.x-goal.x)*.45-
              .9*c.foes.filter(t=>d(z,t)<=c.range.get(t).reach).length
          }
          const spot=P.moves(v,u.id,true).filter(z=>z.path?.length&&!z.z&&d(z,goal)<10).sort((a,b)=>score(b)-score(a))[0]
          if(spot)return move(u,spot)
        }
      }
      if(uses<7&&u.mp<c.range.get(u).mp){
        const a=supply(u,'elixir')
        if(a?.kind==='use'){moved.delete(u.id);uses++}
        if(a)return a
      }
      return {kind:'end'}
    }
    return {next(v=live){
      if(watch){
        const s=P.v4Visible(v)
        if(!s.units.some(t=>t.id===watch.id&&t.hp>0)&&(!s.fog||P.explored(s,watch))){
          armed=v.round
          const other=P.v7Context(s).ranked.find(t=>t.side!==watch.side&&t.goal)
          if(other){side=other.side;goal={x:other.goal.x,y:other.goal.y,z:0}}
        }
        watch=null
      }
      if(armed&&v.round>armed&&v.round<=armed+4){
        if(!turn&&n++<120){
          const a=choose(v)
          if(a){ctx.notify({stage:'tandem',action:a,round:v.round,mode:q.name});return a}
        }
        turn??=base(v)
        return turn.next(v)
      }
      if(!armed&&q.bank){
        const s=P.v4Visible(v),c=P.v7Context(s),pool=s.commands[0]
        if(pool.points===3&&!pool.used&&c.ranked.some(z=>z.lord)&&P.recipients(s,c.chief.id,'ward').length){
          const a={kind:'order',order:'ward',id:c.chief.id}
          ctx.notify({stage:'tandem',action:a,round:v.round,mode:q.name})
          return a
        }
      }
      turn??=initial(v)
      const a=turn.next(v)
      if(armed&&a.kind==='promote'&&q.branch){
        pending.length=0
        const action={...a,branch:q.branch}
        ctx.notify({stage:'tandem',action,round:v.round,mode:q.name})
        return action
      }
      if(armed&&a.kind==='economy'&&q.horn){
        pending.length=0
        const action={kind:'end'}
        ctx.notify({stage:'tandem',action,round:v.round,mode:q.name})
        return action
      }
      for(const t of pending)ctx.notify(t)
      pending.length=0
      if(!armed&&a.kind==='attack')watch=P.v4Visible(v).units.find(t=>t.id===a.target&&t.side&&t.type==='leader')
      return a
    }}
  }
}
