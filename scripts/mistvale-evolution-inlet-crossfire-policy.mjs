// Call inside protectedView on the public FFA turn only. No orders are
// played. Focus is a conditional stress scenario, not an enemy policy.
import {begin,landings,place} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'

const add=(m,k,p)=>{if(p>0)m.set(k,(m.get(k)??0)+p)}
const fixed=x=>+x.toFixed(8)
const living=(u,h)=>h<0?{...u,hp:-h,gear:undefined}:{...u,hp:h}
const hp=h=>Math.abs(h)
// Negative HP encodes spent Phoenix gear in intermediate distributions.
// Each strike tracks a separate miss bit. A fatal blow (even a revival)
// terminates BOTH strike streams, preserving correlated survivor HP.
export function exchange(M,a,b,profile){
  const stride=b.hp+1,code=(x,y,m)=>(x*stride+y)*4+m
  let states=new Map([[code(a.hp,b.hp,0),1]])
  const result=[]
  const revived=u=>u.gear==='phoenix'?-Math.ceil(M.stats({...u,gear:undefined}).hp/2):0
  const drain=(u,h)=>Math.min(M.stats(u).hp,h+(M.heroPassive?.(u)?.drain??0))
  const unpack=k=>[Math.floor(k/4/stride),Math.floor(k/4)%stride,k%4]
  function hit(w,back){
    const next=new Map(),bit=back?2:1
    const crit=(w.crit??0)/100,prec=(w.precision??0)/100
    for(const [k,weight] of states){
      const [x,y,m]=unpack(k),p=weight*(m&bit?Math.min(100,w.chance+20):w.chance)/100
      add(next,code(x,y,m|bit),weight-p)
      function land(d,t){
        if(!(t>0))return
        if(back&&d>=x){
          const h=revived(a)
          result.push({x:h,y:h?y:drain(b,y),p:t})
        }else if(!back&&d>=y){
          const h=revived(b)
          result.push({x:h?x:drain(a,x),y:h,p:t})
        }else add(next,code(back?x-d:x,back?y:y-d,m&~bit),t)
      }
      land(w.damage,p*(1-crit-prec))
      if(crit)land(w.critDamage,p*crit)
      if(prec)land(w.precisionDamage,p*prec)
    }
    states=next
  }
  const {attacker:f,defender:r,first}=profile
  for(let i=0;i<Math.max(f.strikes,r?.strikes??0)&&states.size;i++){
    if(first&&i<r.strikes)hit(r,true)
    if(i<f.strikes)hit(f,false)
    if(!first&&i<r?.strikes)hit(r,true)
  }
  for(const [k,p] of states){
    const [x,y]=unpack(k)
    result.push({x,y,p})
  }
  return result
}

// At most two better cells can be taken by others. Keeping each shooter's
// top three distinct cells is lossless for this additive assignment only.
export function squad(edges){
  const people=new Map()
  for(const e of edges){
    if(!Number.isFinite(e.value))throw Error('Invalid firepower')
    if(e.value<=0)continue
    if(!people.has(e.id))people.set(e.id,new Map())
    const cells=people.get(e.id)
    if((cells.get(e.cell)?.value??0)<e.value)cells.set(e.cell,e)
  }
  const groups=[...people.values()].map(c=>[...c.values()].sort((a,b)=>b.value-a.value).slice(0,3))
  const picks=[]
  let best=[],score=0
  function visit(i,sum){
    if(sum>score){score=sum;best=picks.slice()}
    if(picks.length===3)return
    for(let j=i;j<groups.length;j++)for(const t of groups[j]){
      if(picks.some(u=>u.cell===t.cell))continue
      picks.push(t);visit(j+1,sum+t.value);picks.pop()
    }
  }
  visit(0,0)
  return best.sort((a,b)=>a.side-b.side||b.value-a.value)
}
const at=(s,id)=>s.units.find(t=>t.id===id)
function responses(M,s,f,a,b,killed){
  const removed=t=>killed&&(t.id===b.id||
    b.type==='leader'&&s.config.victory!=='eliminate'&&t.side===b.side)
  const edges=[]
  for(const side of new Set(s.units.filter(t=>t.side&&!removed(t)).map(t=>t.side))){
    // Same observer-relative sides throughout. Expiry is tied to the next
    // *relative* turn, whereas daylight and tonics use physical rounds.
    const wrap=+((s.seat??0)+side>=s.config.sides)
    const projected=Object.create(Object.getPrototypeOf(s),{...Object.getOwnPropertyDescriptors(s),
      units:{value:s.units.filter(t=>!removed(t)).map(t=>{
      const u=t.id===a.id?{...t,acted:true,mp:0}:t
      if(!wrap||!u.effects)return u
      return {...u,effects:u.effects.map(e=>({...e,until:e.until+1}))}
    }),enumerable:true}})
    const board=begin(M,projected,side,s.round+wrap),victim=at(board,a.id)
    for(const u of board.units){
      if(u.side!==side||u.z||u.transport||u.guard||u.hp<=0||!f.safe(u))continue
      const rank=M.stats(u)
      if(M.distance(u,victim)>rank.reach+u.mp)continue
      for(const p of landings(M,board,u.id)){
        if(p.special||!f.safe(p)||!p.path.every(f.safe))continue
        const d=M.distance(p,victim)
        if(d>rank.reach||!M.sight(board,p,victim,f.tiles))continue
        const moved=place(board,u.id,p),shooter=at(moved,u.id)
        for(const [attack,w] of rank.attacks.entries()){
          if(w.reach<d)continue
          const fight=M.forecast(moved,shooter,victim,w)
          const odds=M.exchangeOdds(shooter,victim,fight)
          edges.push({id:u.id,side,cell:p.x+'/'+p.y,attack,board:moved,cost:p.cost,
            value:odds.dealt+4*odds.kill-.01*p.cost})
        }
      }
    }
  }
  const selected=squad(edges)
  const info={reachable:new Set(edges.map(e=>e.id)).size,
    picks:selected.map(({id,side,cell,cost,attack})=>({id,side,cell,cost,attack}))}
  return {selected,info}
}

// Keep each responder's origin snapshot fixed apart from the mover and
// surviving original target. Adjacent bonuses from earlier responders,
// subsequent allied orders and enemy training/income are not anticipated.
function incoming(M,edge,x,y,a,b){
  const {board,id,attack}=edge
  const units=board.units.map(t=>t.id===a.id?living(t,x):t.id===b.id?living(t,y):t)
  const v=Object.create(board,{units:{value:units,enumerable:true}})
  const u=at(v,id),target=at(v,a.id)
  return exchange(M,u,target,M.forecast(v,u,target,M.stats(u).attacks[attack]))
}
function summary(hist){
  let mass=0,mean=0
  for(const [h,p] of hist){mass+=p;mean+=h*p}
  if(Math.abs(mass-1)>1e-7)throw Error('Invalid crossfire mass')
  return {lethal:fixed(hist.get(0)??0),meanHP:fixed(mean),
    hp:[...hist].sort(([a],[b])=>a-b).map(([h,p])=>[h,fixed(p)])}
}
export function forecast(M,s,shot){
  const f=publicField(M,s),a=at(s,shot.id),b=at(s,shot.target)
  if(!a||!b||a.side||!b.side||!f.safe(a)||!f.safe(b)||!M.sight(s,a,b,f.tiles))
    throw Error('Expected a visible ground attack')
  const fight=M.preview(s,a.id,b.id,shot.attack)
  if(!fight)throw Error('Illegal opening strike')
  const initial=exchange(M,a,b,fight),branches=new Map()
  const hist=Array.from({length:4},()=>new Map())
  // Only living attackers face an enemy response. Cache response sets
  // by target removal, but preserve both HP values for each new exchange.
  const grouped=new Map()
  for(const {x,y,p} of initial){
    if(!grouped.has(y))grouped.set(y,new Map())
    add(grouped.get(y),x,p)
  }
  for(const [y,states] of grouped){
    let live=states
    for(const [x,p] of live)add(hist[0],hp(x),p)
    const killed=y===0
    if([...states.keys()].some(Boolean)&&!branches.has(killed))
      branches.set(killed,responses(M,s,f,a,b,killed))
    const selected=branches.get(killed)?.selected??[]
    for(let j=0;j<3;j++){
      const next=new Map(),edge=selected[j]
      for(const [x,p] of live){
        if(!x||!edge){add(next,x,p);continue}
        for(const result of incoming(M,edge,x,y,a,b)){
          const health=result.y>0&&x<0?-result.y:result.y
          add(next,health,p*result.p)
        }
      }
      live=next
      for(const [x,p] of live)add(hist[j+1],hp(x),p)
    }
  }
  const path=hist.map(summary)
  const chance=M.exchangeOdds(a,b,fight)
  if(Math.abs(chance.loss-path[0].lethal)>1e-7)throw Error('Opening exchange drift')
  return {path,lethal:path[3].lethal,loss:path[0].lethal,
    scenarios:[...branches].map(([killed,{info}])=>({killed,...info}))}
}
export function compare(M,v,e,index=0){
  const s=M.v4Visible(v),choice=e.orders[index]
  const next=place(s,e.shot.id,{...choice.action,cost:choice.after.cost})
  const before=forecast(M,s,e.shot),after=forecast(M,next,e.shot)
  return {before,after,risk:fixed(before.lethal-after.lethal)}
}
