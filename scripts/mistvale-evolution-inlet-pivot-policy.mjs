// Portable, two real decision windows. The caller supplies the ordinary
// controller and the same protected public view as a native Grid match.
import {look} from './mistvale-evolution-inlet-grid-view.mjs'
import {inspect} from './mistvale-evolution-inlet-pivot-view.mjs'

const flag=b=>b?1:0
const clamp=(t,m=2)=>Math.max(-m,Math.min(m,t))
const bounded=xs=>{
  if(!xs.every(Number.isFinite))throw Error('Invalid decision input')
  return xs.map(x=>clamp(x))
}
const suits=(k,n)=>Array.from({length:n},(_,j)=>flag(k===j))
export function opening(rule,race,x){
  if(!['leaders','eliminate'].includes(rule)||!Number.isInteger(race)||race<0||race>5||x.round!==1)
    throw Error('Invalid town opening')
  const end=flag(rule==='leaders'),single=flag(x.actions===1),rich=x.rich-2
  return bounded([
    1,end,single,end*single,...suits(race,6),...suits(x.players-2,3),...suits(x.actions-1,4),
    x.city,x.full,x.fog,rich,x.first,(x.size-42)/9,(x.gap-30)/18,
    (x.gold-30)/15,(x.income-5)/5,(x.cash-75)/32,x.capital-1,
    x.free/3,x.sheltered/3,x.heal/6,x.ranged/4,x.obstacles/12,x.cover/10,
    x.stock_wood/9,x.stock_stone/9,x.stock_gem/3,x.stock_metal/4,x.stock_crystal/4,
    x.caravan_can,x.caravan_trade,x.foundry_can,x.foundry_trade,
    ...suits(race,6).map(a=>a*(2*end-1)*.75),
    ...[x.city,rich,x.first,x.full,x.players-3].map(a=>a*(2*end-1)),
    ...[x.first,x.city,rich,x.players-3].map(a=>a*(2*single-1))
  ])
}
export function draft(rule,race,invest,enlist){
  const {x,stats:s}=enlist
  if(x.round!==5||x.players!==invest.players)throw Error('Invalid draft turn')
  const stock=(k,need)=>clamp(x['stock_'+k]-need,4)/4
  const direct=flag(x.approach<=2),tight=flag(x.actions===1)
  const pressure=flag(x.approach<=3||x.direct)
  const exposed=flag(!s.walls||!s.shelteredBack)
  const hold=flag(x.free===0)
  return bounded([
    ...opening(rule,race,invest),x.team/10,(x.team-invest.team)/5,(x.gold-20)/16,
    (x.cash-100)/55,(x.income-invest.income)/10,x.capital-2,x.free/3,hold,x.direct,
    direct,pressure,flag(x.backup<=3),x.visible/4,x.hurt/3,x.shooters/4,x.ranged/6,
    x.sheltered/3,x.heal/8,x.ratio-1,x.known/80,x.obstacles/10,
    stock('wood',2),stock('stone',2),stock('metal',2),stock('gem',2),stock('crystal',2),
    x.flow_wood/4,x.flow_stone/4,x.flow_metal/2,x.flow_gem/2,
    s.hall,s.market,s.academy,s.heroes/3,s.affordable/4,s.shortfall/10,(s.cheapest-20)/8,
    s.injured/2,s.walls/3,s.medics/2,s.shelteredBack/3,s.restoredWall/2,
    s.quick/4,s.far/4,s.powerNow/180,s.enemyPower/120,s.potionStock,s.windStock,
    s.guild_build,s.guild_move,s.guild_hero,s.guild_idle,s.line_unit,s.line_sell,s.line_move,
    s.line_idle,s.line_front,s.line_cost/16,(s.line_cashAfter-9)/15,s.line_reach/3,
    s.line_heal/6,s.line_speed/6,s.line_strike/24,s.line_advantage/25,
    exposed,flag(x.gold<s.cheapest+9),flag(s.line_cashAfter<9),
    flag(s.guild_build&&x.flow_wood<2&&x.stock_wood<4),flag(s.guild_build&&x.flow_stone<2&&x.stock_stone<4),
    pressure*hold,exposed*pressure,tight*s.guild_build,s.line_front*exposed,tight*hold,
    flag(x.free>0&&s.medics===0),flag(s.far===0&&s.walls>0)
  ])
}
export function dot(w,v){
  if(w.length!==v.length)throw Error('Decision schema mismatch')
  let z=0
  for(let j=0;j<w.length;j++)z+=v[j]*w[j]
  return z
}
export function values(head,v){
  const out={base:0}
  const p=head.chance?Math.max(.035,Math.min(.965,dot(head.chance,v))):null
  for(const [arm,w] of Object.entries(head.arms)){
    const value=dot(w.delta,v)
    // In a live game, integrate both scenarios. Only the offline learner
    // can know which one happened in the completed reference match.
    out[arm]=p===null?value:.35*value+.65*((1-p)*dot(w.miss,v)+p*dot(w.keep,v))
  }
  return out
}
export function select(scores,margin){
  let best='base',value=margin
  for(const [a,v] of Object.entries(scores))if(v>value){
    best=a
    value=v
  }
  return best
}
export function chooseOpen(model,rule,race,invest){
  if(!model.open||!invest)return 'base'
  return select(values(model.open,opening(rule,race,invest)),model.margin)
}
export function chooseDraft(model,rule,race,invest,enlist){
  if(!model.draft||!invest||!enlist)return 'base'
  return select(values(model.draft,draft(rule,race,invest,enlist)),model.margin)
}
export function launch(M,ctx,base,record,make,model){
  let driver,waiting=false,invest
  return v=>{
    const {victory:rule,race}=v.config
    if(!driver){
      if(v.round!==1)return base(v)
      invest=look(M,v,'invest')
      const arm=chooseOpen(model,rule,race,invest)
      record({stage:'routing',window:'invest',arm,round:v.round,x:invest})
      waiting=arm==='base'&&!!model.draft
      driver=arm==='base'?base:make(arm)(M,ctx,base,record)
    }
    if(waiting&&v.round>=5){
      waiting=false
      if(v.round===5){
        const q=inspect(M,v)
        const arm=chooseDraft(model,rule,race,invest,q)
        record({stage:'routing',window:'enlist',arm,round:v.round,x:q?.x??null})
        if(arm!=='base')driver=make(arm)(M,ctx,base,record)
      }
    }
    return driver(v)
  }
}
