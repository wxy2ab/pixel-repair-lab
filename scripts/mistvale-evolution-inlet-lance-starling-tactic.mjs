// Multiplayer, public information only. The policy acts in front of the
// incumbent and never consumes a speculative command from its turn queue.
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {assign,publicField} from './mistvale-evolution-detach-lanes.mjs'

const active=u=>!u.guard&&!u.transport&&!u.z&&u.hp>0
const ready=u=>!u.acted&&u.type!=='leader'
const enabled=v=>v.round>=4&&v.side===0&&v.phase==='playing'&&
  [3,4].includes(v.config?.sides)&&['leaders','eliminate'].includes(v.config.victory)
const round=n=>+n.toFixed(4)
const sum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0)
const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})
const same=(p,t)=>!!t&&!t.z&&t.x===p.x&&t.y===p.y

function scene(M,v){
  const s=M.v4Visible(v),d=M.distance
  const units=s.units.filter(u=>active(u)&&(!s.fog||M.explored(s,u)))
  const lord=units.find(t=>!t.side&&t.type==='leader')
  const foes=units.filter(t=>t.side>0),own=units.filter(t=>t.side===0)
  const crew=own.filter(ready)
  if(!lord||!foes.length||!crew.length)return
  const ranks=new Map(units.map(u=>[u.id,M.stats(u)])),r=u=>ranks.get(u.id)
  const covers=(u,p)=>d(u,p)<=r(u).mp+r(u).reach
  const near=foes.filter(t=>covers(t,lord))
  if(!near.length&&!foes.some(t=>crew.some(u=>d(u,t)<=u.mp+r(u).reach)))return
  const f=publicField(M,s),menus=new Map(),map=M.mapOf(s)
  const ray=(a,t)=>f.safe(a)&&f.safe(t)&&M.sight(s,a,t,f.tiles)
  const sight=(a,t)=>d(a,t)<=r(a).reach&&ray(a,t)
  const exposed=near.filter(t=>sight(t,lord))
  const open=exposed.filter(t=>d(t,lord)>=2&&r(t).attacks.some(w=>
    !w.magic&&w.reach>=d(t,lord))&&!own.some(u=>M.canScreen(t,lord,u)))
  const steps=u=>{
    if(!menus.has(u.id))menus.set(u.id,landings(M,v,u.id,{root:true}).filter(p=>
      !p.special&&!p.hold&&!p.z&&p.cost>0&&p.cost<=u.mp&&f.safe(p)&&p.path.every(f.safe)&&
      !same(p,map.treasure)&&!map.economy?.sources?.some(t=>same(p,t))&&
      !s.eco?.caches?.some(t=>same(p,t))))
    return menus.get(u.id)
  }
  return {M,s,d,r,own,crew,foes,near,exposed,open,steps,ray,sight,lord,covers}
}

// Count support separately for the target's own army and any third army.
// Nearby enemies fighting one another are a reason to stay out unless the
// target itself threatens our leader. No inference of death from fog.
function targets(b,state){
  const {s,r,d,crew,foes,lord,covers,near,exposed}=b
  const rows=[]
  for(const t of foes){
    if(!crew.some(u=>d(u,t)<=u.mp+r(u).reach))continue
    const support=foes.filter(q=>q!==t&&q.side===t.side&&d(q,t)<=2).length
    const other=foes.some(q=>q.side!==t.side&&d(q,t)<=r(q).reach)
    const chief=t.type==='leader'&&s.config.victory==='leaders'
    const threat=covers(t,lord)
    const group=near.filter(q=>q.side===t.side).length
    const flank=near.some(q=>q.side!==t.side)
    const value=18*exposed.includes(t)+10*threat+3*Math.min(3,group)+
      8*(1-t.hp/r(t).hp)+5*(support===0)-Math.min(5,support)-
      6*(other&&!threat)+4*(state.target===t.id)+3*(state.side===t.side)
    rows.push({t,chief,threat,support,value,flank})
  }
  return rows.sort((a,z)=>Number(z.chief)-Number(a.chief)||z.value-a.value).slice(0,5)
}

function quote(M,board,u,t,attack,arm){
  const hit=M.preview(board,u.id,t.id,attack)
  if(!hit)return
  const o=M.exchangeOdds(u,t,hit),shield=arm==='shield'
  if(o.loss>(shield?.035:.14)||o.taken>u.hp*(shield?.28:.48)||o.revive>.10)return
  const value=o.dealt+23*o.kill-(shield?1.35:.75)*o.taken-30*o.loss
  if(!(value>0))return
  return {attack,value,damage:o.dealt,kill:o.kill,taken:o.taken}
}
function shots(b,row,arm,room){
  const {M,s,r,d,steps,crew,own,foes,lord,sight,ray}=b
  const {t,chief,flank}=row,edges=[]
  for(const u of crew){
    if(d(u,t)>r(u).reach+(arm==='isolate'&&room>=2?u.mp:0))continue
    const choices=[]
    if(sight(u,t))choices.push({p:u,hold:true,score:0})
    // A single legal move can set up a follow-up shot. No speculative
    // sacrifice of the last bodyguard or chase into a third party's ray.
    if(arm==='isolate'&&room>=2&&u.mp&&!choices.length){
      const plans=[]
      for(const p of steps(u)){
        if(d(p,t)>r(u).reach||!ray(p,t))continue
        if(!chief&&d(u,lord)===1&&d(p,lord)>1)continue
        // A second army could strike our leader while we pursue the first.
        // Keep the inner two rings even on a plausible enemy chief kill.
        if(flank&&d(u,lord)<=2&&d(p,lord)>d(u,lord))continue
        const cross=foes.filter(q=>q!==t&&sight(q,p))
        if(cross.some(q=>q.side!==t.side)||cross.length>1)continue
        const support=own.some(w=>w!==u&&d(w,p)===1)
        if(cross.length&&!support)continue
        const a={...u,x:p.x,y:p.y,z:0}
        const score=2*support+.08*M.evasion(s,a)-.3*p.cost-6*cross.length-2
        plans.push({p,score})
      }
      choices.push(...plans.sort((a,z)=>z.score-a.score).slice(0,2))
    }
    for(const {p,hold=false,score} of choices){
      const board=hold?s:place(s,u.id,p)
      const a=hold?u:board.units.find(q=>q.id===u.id)
      for(const [attack,w] of r(u).attacks.entries()){
        if(w.reach<d(p,t))continue
        const hit=quote(M,board,a,t,attack,arm)
        if(!hit)continue
        edges.push({...hit,cell:p.x+'/'+p.y,id:u.id,p,hold,value:hit.value+score})
      }
    }
  }
  const team=assign(edges)
  if(!team.length)return
  const merit=a=>a.value+3*a.hold-8*team.filter(e=>!e.hold&&e!==a&&
    e.p.path.some(p=>same(p,a.p))).length
  team.sort((a,z)=>merit(z)-merit(a))
  const first=team[0],fit=[]
  for(const a of team){
    const cost=a.hold?1:2
    if(cost>room)continue
    room-=cost;fit.push(a)
  }
  const damage=sum(fit,e=>e.damage),finish=damage>=t.hp*.90||first.kill>=.5
  if(!finish&&!chief&&!row.threat&&fit.length<2&&row.support>0)return
  if(!finish&&!chief&&first.value<4)return
  const score=row.value+first.value+10*Math.min(1,damage/t.hp)+18*finish+
    (chief?(finish?130:flank?5:32):0)
  return {first,score,row,finish,team:fit.length}
}

// A shield spends no money or items and never forces the chief to leave.
// Look for a caster without a current attack, or close a physical firing
// line using an actual adjacent guard. Magic rays do not count as blocked.
function protection(b,flank){
  const {M,s,r,d,near,exposed,open,own,crew,foes,lord,steps,ray,sight}=b
  const crisis=flank||exposed.length||near.length>=2
  const patients=own.filter(t=>t.hp<=r(t).hp*.65&&foes.some(q=>sight(q,t)))
    .sort((a,z)=>a.hp/r(a).hp-z.hp/r(z).hp)
  if(!crisis&&!patients.length)return
  const free=crew.filter(u=>!foes.some(t=>sight(u,t)))
  const cast=(t,skills)=>{
    for(const u of free){
      if(t===u||d(u,t)>3||!ray(u,t))continue
      for(const skill of skills){
        const q=M.skillPreview(s,u.id,skill,t.id)
        if(!q||q.amount!==undefined&&q.amount<5)continue
        return {action:{kind:'skill',id:u.id,target:t.id,skill},why:'protect',target:t.id}
      }
    }
  }
  for(const t of patients){
    const heal=cast(t,['heal','bloom','spring','mend','tide','ray','aid'])
    if(heal)return heal
  }
  if(!crisis)return
  const ward=cast(lord,['ward','veil'])
  if(ward)return ward
  let best
  if(open.length)for(const u of free){
    if(!u.mp||d(u,lord)>u.mp+1||u.hp<.65*r(u).hp||!['armor','line'].includes(M.formation(u)))continue
    for(const p of steps(u)){
      if(d(p,lord)!==1)continue
      const a={...u,x:p.x,y:p.y,z:0}
      if(exposed.some(t=>M.canScreen(t,lord,u)&&!M.canScreen(t,lord,a)))continue
      const blocked=open.filter(t=>M.canScreen(t,lord,a))
      if(!blocked.length||foes.some(t=>d(t,a)===1))continue
      const score=10*blocked.length+.1*M.evasion(s,a)-.25*p.cost
      if(!best||score>best.score)best={action:move(u,p),why:'screen',blocked:blocked.length,score}
    }
  }
  return best
}

function choose(M,v,arm,state,room){
  const b=scene(M,v)
  if(!b)return
  if(state.aim){
    const {id,target,attack}=state.aim
    const u=b.crew.find(q=>q.id===id),t=b.foes.find(q=>q.id===target)
    if(!u||!t||!b.sight(u,t)||!quote(M,b.s,u,t,attack,arm))return
    return {action:{kind:'attack',id,target,attack},why:'follow',target,side:t.side}
  }
  const ranks=targets(b,state).map(t=>shots(b,t,arm,room)).filter(Boolean)
  const best=ranks.sort((a,z)=>z.score-a.score)[0]
  const flank=b.foes.some(t=>t.type==='leader'&&b.near.some(q=>q.side!==t.side))
  if(arm==='shield'&&!state.cover&&!(best?.finish&&(best.row.chief||best.row.threat))){
    const protect=protection(b,flank)
    if(protect)return protect
  }
  // Without a third-party threat, leave special leader approaches to
  // the incumbent if the ordinary firing plan cannot take that shot.
  if(!flank&&v.config.victory==='leaders'&&!best?.row.chief&&b.foes.some(t=>t.type==='leader'&&
    b.own.some(u=>!u.acted&&b.d(t,u)<=u.mp+b.r(u).reach)))return
  if(!best)return
  const {first:e,row:{t,chief,threat,support},team,finish}=best
  if(arm==='shield'&&!threat&&!chief&&!finish)return
  const info={target:t.id,side:t.side,support,team,flank:best.row.flank,kill:round(e.kill),taken:round(e.taken)}
  if(!e.hold)return {...info,why:'aim',weapon:e.attack,action:move(e,e.p)}
  return {...info,why:chief?'chief':threat?'intercept':'isolate',
    action:{kind:'attack',id:e.id,target:t.id,attack:e.attack}}
}

export function tactic(build,arm){
  if(!['isolate','shield'].includes(arm))throw Error('Unknown Starling tactic')
  return (M,ctx,base,record=()=>{})=>{
    const start=build(M,ctx,base,record)
    return initial=>{
      if(!enabled(initial))return start(initial)
      const state={target:null,side:null,cover:false,aim:null}
      const budget=arm==='isolate'?4:3
      let used=0,driver
      return {next(v=initial){
        if(driver)return driver.next(v)
        const planned=used<budget&&enabled(v)&&v.round===initial.round&&v.seat===initial.seat&&
          choose(M,v,arm,state,budget-used)
        if(!planned){
          driver=start(v)
          return driver.next(v)
        }
        const {action,...detail}=planned
        used++
        state.aim=null
        if(planned.why==='screen'||planned.why==='protect')state.cover=true
        else{
          state.target=planned.target
          state.side=planned.side
          if(planned.why==='aim')state.aim={id:action.id,target:planned.target,attack:planned.weapon}
        }
        const event={stage:'starling',arm,round:v.round,...detail}
        record(event)
        ctx.notify({...event,action})
        return action
      }}
    }
  }
}
