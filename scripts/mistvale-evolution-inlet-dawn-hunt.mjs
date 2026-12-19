import {search} from './mistvale-evolution-inlet-dawn-search.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {barrage} from './mistvale-evolution-cairn-damage.mjs'

const prior='0883d4c16117006a9d9c850ab1fe9c88deb28a73ce310627b8134a04b552c56f'
const menu=[
  {name:'assault',attack:true},
  {name:'flurry',attack:true,school:true},
  {name:'prism',attack:true,forge:true},
  {name:'cavalry',raider:'fast'},
  {name:'rear',raider:'rear'},
  {name:'arrow',raider:'bow'},
  {name:'cavalry-pair',raider:'fast',post:true},
  {name:'rear-pair',raider:'rear',post:true},
  {name:'post',raider:'rear',post:true,school:true},
  {name:'post-flurry',raider:'fast',post:true,school:true}
]
function available(t){
  return !t.acted&&t.type!=='leader'&&t.hp>0&&!t.guard&&!t.transport&&!t.z
}
function order(P,s,c,u,target,v,q){
  const r=c.range.get(u)
  if(P.distance(u,target)>u.mp+r.reach)return
  const options=[u,...(u.mp?P.moves(v,u.id,false):[])]
  let best
  for(const p of options){
    if(p.z||!P.inReach(s,p,target,r.reach)||p!==u&&P.defensePreview(s,u,p)?.failed)continue
    const at=u===p?u:{...u,x:p.x,y:p.y}
    for(const [attack,w] of r.attacks.entries()){
      if(P.distance(at,target)>w.reach||p===u&&!P.preview(s,u.id,target.id,attack))continue
      const f=barrage(P,s,at,target,attack,q.attack?1:0)
      const score=62*f.kill+f.dealt-8*f.loss-.12*f.taken+.1*(u===p)
      if(!best||score>best.score)best={score,attack,p}
    }
  }
  return best
}
// Commit the runner only when the visible raider is close to home.
// Do not follow it with all guards: only the selected unit can buy extra MP.
export function hunt(M,ctx,original,q){
  const P=masked(visible(M)),d=P.distance,{item,craft,move,build,lesson}=P.v11Orders
  return live=>{
    const round=live.round
    if(round!==5&&!(round===4&&q.post))return original(live)
    let actor,focus,driver,steps=0,moved=false,doses=0,shots=0
    function step(v){
      const s=P.v4Visible(v)
      if(!s.units.some(t=>t.hp>0&&!t.side&&t.type==='leader'))return
      const c=P.v7Context(s),{range,chief}=c
      const goal=t=>q.attack?t.type==='leader':t.type!=='leader'&&range.get(t).reach>=2
      const slack=t=>d(t,chief)-range.get(t).reach-range.get(t).mp
      const threats=c.foes.filter(t=>t.side>0&&t.hp>0&&!t.guard&&!t.z&&goal(t)&&
        (focus===undefined||focus===t.id)).sort((a,b)=>slack(a)-slack(b))
      const target=threats[0]
      if(!target||!q.attack&&slack(target)>3)return
      focus=target.id
      function value(t){
        const r=range.get(t),gap=d(t,target)
        if(q.raider==='fast')return 8*r.mp-gap
        if(q.raider==='rear')return 3*r.reach+1.2*r.mp-1.5*gap-.8*d(t,chief)
        return 20*r.reach+2*r.mp-gap
      }
      actor??=c.line.filter(available).sort((a,b)=>value(b)-value(a))[0]?.id
      const u=c.line.find(t=>t.id===actor&&t.hp>0)
      if(!u)return
      const supply=(k,op='use')=>P.usable(s,u,k)?item(u,k,op):!s.bag[k]&&craft(s,k)
      if(round===4){
        if(moved)return
        moved=true
        // Cut across the visible approach. Stop in our half of the corridor.
        return approach(P,v,c,u,target,Math.ceil(d(chief,target)*.45),0)
      }
      if(u.acted)return shots>0&&shots<3&&P.inReach(s,u,target,range.get(u).reach)&&supply('skyhorn')
      const pool=s.commands?.[0]
      const shot=order(P,s,c,u,target,v,q)
      if(shot){
        const boost=pool&&!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length&&
          {kind:'order',order:'charge',id:u.id}
        const a=boost||q.school&&(build(s,'academy',2)||lesson(s,u,'flurry'))||
          q.forge&&!u.gear&&(build(s,'forge',2)||supply('prism','equip'))||
          !u.tonic&&supply('hawkbrew')
        if(a)return a
        if(shot.p!==u)return move(u,shot.p)
        shots++
        return {kind:'attack',id:u.id,target:target.id,attack:shot.attack}
      }
      if(!moved&&u.mp){
        moved=true
        const a=approach(P,v,c,u,target,0,0)
        if(a)return a
      }
      if(doses<4&&u.mp<range.get(u).mp){
        const a=supply('elixir')
        if(a?.kind==='use'){doses++;moved=false}
        return a
      }
    }
    return {next(v=live){
      if(!driver&&steps++<65){
        const action=step(v)
        if(action){
          ctx.notify({stage:'dawn',action,actor,focus,round,shots,doses})
          return action
        }
      }
      driver??=original(v)
      return driver.next(v)
    }}
  }
}
if(import.meta.main)search('mistvale-evolution-inlet-dawn-hunt.mjs',menu,hunt,prior)
