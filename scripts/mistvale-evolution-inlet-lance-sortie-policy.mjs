// Per-seat, public FFA controller. Keeps in map.spawns are public starting
// locations. A keep is a direction for a scout, never an attack target.
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {matrix} from './mistvale-evolution-role-matrix.mjs'
import {place} from './mistvale-evolution-contact-field.mjs'

export const arms=Object.freeze(['wing','escort'])
const alive=u=>u.hp>0&&!u.guard&&!u.transport&&!u.z
const wall=(M,u)=>['line','armor'].includes(M.formation(u))
const power=r=>Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))
const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})
const offer=(action,why)=>({action,why})
const point=p=>({x:p.x,y:p.y,z:0})

// Budget arrivals in whole activations. A flyer can cross hills and water
// but still needs an actual landing on the live menu. The ground discount
// is an estimate, not a path through fog.
export function eta(M,u,goal,r=M.stats(u)){
  const gap=Math.max(0,M.distance(u,goal)-r.reach)
  const pace=Math.max(1,r.mp*(r.mobility?.fly?1:.8))
  return Math.ceil(gap/pace)
}
function frame(M,v,state,wing){
  const s=M.v4Visible(v),d=M.distance
  const own=s.units.filter(t=>!t.side&&alive(t)),lord=own.find(t=>t.type==='leader')
  const army=own.filter(t=>t!==lord)
  if(!lord||army.length<2)return null
  const known=p=>!s.fog||M.explored(s,p)
  const foes=s.units.filter(u=>u.side&&alive(u)&&known(u))
  const stats=new Map(),rank=u=>{
    if(!stats.has(u.id))stats.set(u.id,M.stats(u))
    return stats.get(u.id)
  }
  const lords=foes.filter(u=>u.type==='leader')
  const leaders=s.config.victory==='leaders',duel=s.config.sides===2
  const map=M.mapOf(s),distance=p=>Math.min(...army.map(u=>d(u,p)))
  const homes=map.spawns.filter(t=>t.type==='leader'&&t.side&&!t.z&&!known(t))
  const nearest=xs=>xs.slice().sort((a,b)=>distance(a)-distance(b))[0]
  const enemy=nearest(lords)
  if(enemy)state.seen={...point(enemy),round:s.round}
  else if(state.seen&&(known(state.seen)||s.round-state.seen.round>1))state.seen=null
  const goal=enemy??state.seen??nearest(homes)??(!leaders&&nearest(foes))
  if(!goal)return null
  const homeThreat=foes.some(t=>d(lord,t)<=rank(t).mp+rank(t).reach)
  const target=leaders?enemy:nearest(foes.filter(t=>distance(t)<=5))??enemy
  // Reuse only terrain for an identical immutable fog string, never unit
  // positions, threats, shots, available money or legal movement.
  const key=s.fog?.[0]
  if(!state.field||s.fog&&(typeof key!=='string'||key!==state.key)){
    state.field=publicField(M,s);state.key=key
  }
  const pace=army.map(u=>eta(M,u,goal,rank(u))).sort((a,b)=>a-b)
  const fast=army.some(u=>rank(u).mobility?.fly||rank(u).mp>=7)
  // A mobile pair can scout before the slower third member catches up.
  const arrival=pace[Math.min(wing&&fast?1:2,pace.length-1)]
  const soon=army.filter(u=>!u.acted&&d(u,goal)<=rank(u).reach+u.mp+(s.bag.tailwind?rank(u).mp:0))
  const deploy=arrival<=9&&s.round+arrival<=15
  const launch=!!enemy&&soon.length>=(wing&&duel?2:3)
  return {M,s,v,d,own,lord,army,foes,goal,target,enemy,leaders,duel,rank,fast,deploy,
    arrival,homeThreat,launch,wing,field:state.field}
}
function recruit(b){
  const {M,s,v,rank,army,wing,goal,d,field}=b
  const slots=M.recruitCells(v).filter(field.safe)
  if(!slots.length)return
  const short=army.filter(u=>wall(M,u)).length*3<army.length
  const shots=army.filter(u=>rank(u).reach>=2).length
  const missing=army.every(u=>!rank(u).heal)
  const reserve=s.round===1?3:8
  let best
  for(const type of M.recruitTypes(s)){
    const u=M.twilightUnit(s,{side:0,type}),r=M.stats(u)
    if(r.cost>s.gold[0]-reserve)continue
    const mobile=Number(!!r.mobility?.fly),front=Number(wall(M,u))
    const score=(power(r)+r.hp*.28+(wing?8:3)*r.mp+(wing?12:17)*r.reach+
      (wing?28:4)*mobile+(!wing&&short?50:5)*front+(!wing&&missing&&r.heal?26:0)+
      (shots<2&&r.reach>=2?15:0))/(r.cost+18)
    if(!best||score>best.score)best={type,score}
  }
  if(!best)return
  const p=slots.sort((a,b)=>d(a,goal)-d(b,goal))[0]
  return {kind:'recruit',type:best.type,...point(p)}
}
function supply(b,state){
  const {M,s,wing,army,duel,leaders,fast}=b
  if(s.round>7||!s.eco||state.bought>=6)return
  const O=M.v11Orders
  const stock=s.bag.tailwind??0
  const cap=duel&&leaders?(wing&&fast?2:3):1
  const recruitNow=state.added<(wing?1:2)&&army.length<(duel?10:8)&&s.round<=3
  const infrastructure=()=>{
    if(stock>=cap||M.townBlocked(s,'actions'))return
    const a=O.build(s,'sanctum',3,1)||O.build(s,'capital',2,1)||O.craft(s,'tailwind')
    if(a&&M.economy.quote(s,a))return a
  }
  const add=()=>recruitNow&&recruit(b)
  const a=wing&&(!state.bought||s.round>1)?infrastructure()||add():add()||infrastructure()
  if(!a)return
  state.bought++
  if(a.kind==='recruit')state.added++
  return offer(a,a.kind==='recruit'?'reinforce':'supply')
}
function command(b,type,crew,min){
  const {M,s,own}=b,pool=s.commands?.[0]
  if(!pool||pool.used||pool.points<M.commandTypes[type].cost||crew.length<min)return
  const ids=new Set(crew.map(u=>u.id))
  let best
  for(const u of own){
    const group=M.recipients(s,u.id,type).filter(t=>ids.has(t.id))
    if(group.length>=min&&(!best||group.length>best.n))best={id:u.id,n:group.length}
  }
  if(best)return {kind:'order',id:best.id,order:type}
}
function cells(b,u){
  const {M,v,s,field:f}=b
  return M.moves(v,u.id,false).filter(p=>p.cost>0&&p.cost<=u.mp&&p.path?.length&&
    f.safe(p)&&p.path.every(f.safe)&&!M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p))
}

// Use the actual role matrix once at contact to order targets. It captures
// favorable matchups, terrain, screens, active effects and return fire.
// Every action is repriced independently on the new position.
function contact(b,t){
  const {M,s,foes,army,rank,d,leaders,enemy,field:f}=b
  if(t.scan||!foes.length||army.length*foes.length>120||
     !army.some(u=>!u.acted&&foes.some(a=>d(a,u)<=rank(u).reach)))return
  t.scan=true
  const {pairs}=matrix(M,s)
  let best
  for(const p of pairs){
    const e=p.forward,a=e.action
    if(!e.legal||a?.kind!=='attack'||!army.some(u=>u.id===a.id))continue
    const target=foes.find(z=>z.id===a.target)
    if(!target||!f.safe(target)||e.loss>.13)continue
    const score=e.net+28*e.kill+2*e.focus+(leaders&&target===enemy?38:0)
    if(score>4&&(!best||score>best.score))best={score,id:target.id}
  }
  if(best)t.focus=best.id
}
function volley(b,t){
  const {M,s,d,army,foes,rank,leaders,enemy,wing,field:f}=b
  const target=(leaders&&enemy)||foes.find(u=>u.id===t.focus)||b.target
  if(!target||!f.safe(target))return
  const chief=target.type==='leader'&&leaders
  const team=army.filter(u=>!u.acted&&f.safe(u)&&d(u,target)<=rank(u).reach+u.mp)
  if(!team.length)return
  // Attempt a single current shot or one pre-shot move. Never count two
  // simulated shooters at the same future position as a guaranteed kill.
  const rows=team.sort((a,c)=>d(a,target)-rank(a).reach-d(c,target)+rank(c).reach)
  let pick
  for(const u of rows.slice(0,5)){
    const r=rank(u),options=[null]
    if(u.mp&&!t.moved.has(u.id)&&d(u,target)>r.reach){
      const land=cells(b,u).filter(p=>d(p,target)<=r.reach&&M.sight(s,p,target,f.tiles))
      const value=p=>M.evasion(s,{...u,...point(p)})-3*p.cost+6*d(p,target)
      options.push(...land.map(p=>({p,x:value(p)})).sort((a,c)=>c.x-a.x).slice(0,2).map(x=>x.p))
    }
    for(const p of options){
      const a=p??u,gap=d(a,target)
      if(gap>r.reach||!M.sight(s,a,target,f.tiles))continue
      const board=p?place(s,u.id,p):s,shooter=p?board.units.find(t=>t.id===u.id):u
      for(const [attack,w] of r.attacks.entries()){
        if(w.reach<gap)continue
        const h=M.preview(board,u.id,target.id,attack)
        if(!h)continue
        const o=M.exchangeOdds(shooter,target,h)
        if(o.loss>(chief&&b.launch ? .28 : .1)||o.taken>u.hp*.5&&o.kill<.75)continue
        const score=o.dealt+(chief?52:22)*o.kill-(wing ? .55 : .85)*o.taken-22*o.loss+
          9*o.enemyRevive+(p?-2:2)
        if(score>3&&(!pick||score>pick.score))pick={u,p,attack,score,kill:o.kill}
      }
    }
  }
  if(!pick)return
  const {u,p,attack,kill}=pick
  if(b.homeThreat&&(!chief||kill<.75))return
  if(p)return offer(move(u,p),'aim')
  const charge=command(b,'charge',[u],1)
  if(charge&&chief&&kill<.9)return offer(charge,'charge')
  return offer({kind:'attack',id:u.id,target:target.id,attack},chief?'strike':'focus')
}
function advance(b,t){
  const {M,goal,s,army,foes,d,rank,wing,duel,launch,field:f}=b
  const candidates=army.filter(u=>!u.acted&&u.mp&&!t.moved.has(u.id)&&f.safe(u))
  if(!candidates.length)return
  const scout=wing&&!b.enemy&&!t.scouted
  const priority=u=>{
    const r=rank(u)
    return (scout?2.4:1)*r.mp+(wing?6:1)*Number(!!r.mobility?.fly)+
      (launch?4:1)*r.reach+(!wing&&wall(M,u)?10:0)-.3*d(u,goal)
  }
  const ordered=candidates.map(u=>({u,value:priority(u)})).sort((a,c)=>c.value-a.value)
  const front=army.filter(u=>wall(M,u))
  const gap=Math.min(...army.map(u=>d(u,goal)))
  for(const {u} of ordered.slice(0,5)){
    t.moved.add(u.id)
    const a=rank(u),origin=d(u,goal),tank=wall(M,u)
    const others=army.filter(x=>x.id!==u.id)
    let best
    for(const p of cells(b,u)){
      const left=d(p,goal),gain=origin-left
      if(gain<1||!launch&&left<gap-(scout?5:wing?4:2)&&origin>9)continue
      const near=others.filter(t=>d(t,p)<=2)
      const defenders=front.filter(t=>u!==t&&d(t,p)===1)
      const atRisk=foes.filter(t=>d(t,p)<=rank(t).mp+rank(t).reach)
      const direct=atRisk.filter(t=>d(t,p)<=rank(t).reach&&M.sight(s,t,p,f.tiles))
      const danger=direct.length*2+atRisk.length
      if(!launch&&danger>(tank?4:defenders.length?3:duel&&wing?2:1))continue
      const pos={...u,...point(p)}
      const terrain=M.groundPower(u,f.tiles[p.y][p.x])*.06+.055*M.evasion(s,pos)
      const cover=defenders.some(g=>atRisk.some(t=>M.canScreen(t,pos,g)))
      const line=near.slice(0,3).length+2*Number(cover)+Number(tank&&near.some(z=>rank(z).heal>0))
      const village=f.tiles[p.y][p.x]==='v'
      const score=gain*(launch?5:wing?3.5:2.6)+terrain+line*(wing ? .32 : 1.25)+
        Number(village&&s.round<=3)*2.8-danger*(launch ? .55 : wing?1.6:2.1)-p.cost*.13
      if(score>1&&(!best||score>best.score))best={score,p}
    }
    if(best){
      t.scouted=true
      return offer(move(u,best.p),scout?'scout':tank?'screen':launch?'rush':'advance')
    }
  }
}
function extend(b,t){
  const {M,s,lord,army,rank,d,goal,wing,duel}=b
  const spent=army.filter(u=>!u.acted&&rank(u).mp-u.mp>=2)
  if(spent.length<2)return
  const near=spent.filter(u=>d(u,goal)<=rank(u).mp+rank(u).reach)
  const march=command(b,'march',spent,2)
  if(march&&!t.march){t.march=true;t.moved.clear();return offer(march,'march')}
  const active=near.length>=(wing?2:3)||b.enemy&&near.length>=1||
    duel&&spent.length>=4&&b.arrival<=2&&s.bag.tailwind>=2
  if(active&&t.winds<2&&M.usable(s,lord,'tailwind')){
    t.winds++;t.moved.clear()
    return offer({kind:'use',id:lord.id,item:'tailwind'},'wind')
  }
}
export function sortie(arm){
  if(!arms.includes(arm))throw Error('Unknown sortie')
  const wing=arm==='wing'
  return (M,ctx,base,record)=>{
    const campaign={seen:null,stalled:0,retired:false}
    return initial=>{
      if(campaign.retired||initial.round>12||initial.side||initial.phase!=='playing')return base(initial)
      const t={moved:new Set(),scouted:false,scan:false,added:0,bought:0,winds:0,march:false}
      let fallback,issued=0,progress=false
      return {next(v=initial){
        if(fallback)return fallback.next(v)
        const b=issued<30&&v.round===initial.round&&v.seat===initial.seat&&frame(M,v,campaign,wing)
        let event
        if(b&&b.deploy){
          contact(b,t)
          event=volley(b,t)
          if(!event&&!b.homeThreat)
            event=supply(b,t)||advance(b,t)||extend(b,t)
        }
        if(!event){
          if(!b||b.homeThreat||!b.deploy||b.foes.length)campaign.stalled=0
          else campaign.stalled=progress?0:campaign.stalled+1
          if(campaign.stalled>=2)campaign.retired=true
          fallback=base(v)
          return fallback.next(v)
        }
        const {action,why}=event
        if(action.kind==='move')t.moved.add(action.id)
        if(action.kind==='move'||action.kind==='attack')progress=true
        if(!issued++&&typeof record==='function')record({stage:'sortie',arm,round:v.round,
          visible:!!b.enemy,arrival:b.arrival,flying:b.army.some(u=>!!b.rank(u).mobility?.fly),
          launch:b.launch,remaining:b.s.bag.tailwind??0})
        if(typeof ctx?.notify==='function')ctx.notify({stage:'sortie',arm,round:v.round,why,action})
        return action
      }}
    }
  }
}
