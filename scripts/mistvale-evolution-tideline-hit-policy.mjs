// Match-time controller. Reprice and retarget from the public view at every action.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {frame} from './mistvale-evolution-delta-policy.mjs'
import {approach,enlist} from './mistvale-evolution-outrider-wing.mjs'
import {barrage} from './mistvale-evolution-cairn-damage.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'
import {rebuild,repairs} from './mistvale-evolution-cairn-rebuild.mjs'
import {monitor} from './mistvale-evolution-estuary-force.mjs'
import {styles} from './mistvale-evolution-estuary-contact.mjs'

export const methods=[
  {name:'stock',start:3,go:5,stock:true,group:1,guard:'gather'},
  {name:'bank',start:5,go:6,stock:true,group:2,guard:'keep'},
  {name:'pincer',start:3,go:5,pair:true,group:2,guard:'brace'},
  {name:'range',start:4,go:5,safe:true,group:2,guard:'keep'}
]
export function salvos(P,s,c,target,v,q){
  const shots=[]
  for(const u of c.line){
    if(u.guard||u.acted||u.transport||u.z||u.hp<=0)continue
    const r=c.range.get(u)
    if(P.distance(u,target)>r.reach+u.mp)continue
    for(const p of [u,...(u.mp?P.moves(v,u.id,true):[])]){
      if(p.z||!P.inReach(s,p,target,r.reach))continue
      const copy=p===u?u:{...u,x:p.x,y:p.y}
      for(const [attack,w] of r.attacks.entries()){
        if(P.distance(copy,target)>w.reach)continue
        if(u===p&&!P.preview(s,u.id,target.id,attack))continue
        const f=barrage(P,s,copy,target,attack,+!!s.bag.skyhorn)
        const score=f.kill*62+f.dealt-f.loss*(q.safe?40:8)-f.taken*(q.safe?.6:.14)+2*(u===p)
        shots.push({u,score,attack,p,f})
      }
    }
  }
  return shots.sort((a,b)=>b.score-a.score)[0]
}
function wave(P,ctx,base,record,q){
  return live=>{
    if(live.round<q.start||live.round>13||live.config.victory!=='leaders'||P.townLimits(live).actions)return base(live)
    const turn=frame(P,live)
    if(!turn?.x)return base(live)
    const route=turn.routes[0],focus=route.t.side
    const ids=route.shooters.slice(0,q.group).map(z=>z.u.id)
    const go=live.round>=q.go||turn.x.visible&&turn.x.ready
    const {lesson,build,item,craft}=P.v11Orders
    const moved=new Set(),fired=new Set()
    let driver,steps=0,repeats=0,refills=0
    function choose(v){
      const s=P.v4Visible(v)
      if(!s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0&&!u.transport&&!u.z))return
      const c=P.v7Context(s),t=c.ranked.find(t=>t.side===focus)
      if(!t?.goal)return
      const target=t.lord,goal=target??t.goal
      const supply=(u,k,mode='use',keep=0)=>P.usable(s,u,k)?item(u,k,mode):!s.bag[k]&&craft(s,k,keep)
      const provision=()=>!s.bag.skyhorn&&(craft(s,'skyhorn')||build(s,'sanctum',4,1)||
        P.capitalLevel(s,0)<2&&build(s,'capital',2,1))
      if(!go){
        const a=q.stock&&provision()||q.pair&&enlist(P,v,c,goal,{bows:2,keep:38})
        if(a)return a
      }
      if(go&&target){
        // Repeat a good contact before another unit can spend the balance.
        const u=c.line.find(z=>fired.has(z.id)&&z.acted&&P.inReach(s,z,target,c.range.get(z).reach))
        if(u&&repeats<3){
          const a=supply(u,'skyhorn')||build(s,'sanctum',4,1)
          if(a){if(a.kind==='use')repeats++;return a}
        }
        const hit=salvos(P,s,c,target,v,q)
        if(hit){
          const {u,p,attack,f}=hit,pool=s.commands[0]
          if(!pool.used&&pool.points>=3)return {kind:'order',order:'charge',id:u.id}
          if(u!==p)return P.v11Orders.move(u,p)
          const power=lesson(s,u,'flurry')||q.stock&&f.kill<.85&&provision()||
            q.safe&&f.loss>.1&&lesson(s,u,'vigor')||
            !u.tonic&&supply(u,'hawkbrew')||(!u.gear||u.gear==='boots')&&supply(u,'prism','equip')||
            u.gear==='prism'&&lesson(s,u,'temper')
          if(power)return power
          fired.add(u.id)
          record({stage:'shot',round:v.round,id:u.id,target:target.id,hp:target.hp,f,horn:s.bag.skyhorn??0,cash:P.v11Orders.funds(s)})
          return {kind:'attack',id:u.id,target:target.id,attack}
        }
      }
      const units=ids.map(id=>c.line.find(z=>z.id===id)).filter(u=>u&&!u.acted&&!u.guard&&u.hp>0)
      for(const u of units){
        if(!go){
          const a=lesson(s,u,'flurry',22)||lesson(s,u,'march',22)
          if(a)return a
        }
        if(u.mp&&!moved.has(u.id)){
          moved.add(u.id)
          const a=approach(P,v,c,u,goal,go?0:Math.max(6,c.range.get(u).reach+2),u.id===ids[0]?1:-1)
          if(a)return a
        }
      }
      if(go&&refills<9)for(const u of units){
        if(u.mp>=c.range.get(u).mp||P.distance(u,goal)<=c.range.get(u).reach)continue
        const a=supply(u,'elixir')
        if(a){
          if(a.kind==='use'){moved.delete(u.id);refills++}
          return a
        }
      }
    }
    return {next(v=live){
      if(!driver&&steps++<96){
        const action=choose(v)
        if(action){
          ctx.notify({stage:'tideline',round:v.round,action,focus,go:!!go})
          return action
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
export function strategy(M,ctx,base,record,risk,q){
  const aim=monitor(M,ctx,base,record,styles.contact.strike)
  const act=wave(masked(visible(M)),ctx,aim,record,q)
  const cover=shelter(M,ctx,act,risk,responses[q.guard],record)
  return rebuild(M,ctx,v=>v.round>q.go?cover(v):act(v),record,repairs.split)
}
