// All experts observe the same public history, including when another expert
// has the floor. This makes changing the next decision on an archived prefix
// equivalent to changing it during live play.
import {styles,tactics} from './mistvale-evolution-relay-tactics.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {sense} from './mistvale-evolution-campaign-policy.mjs'

export const arms=['base','shared',...styles]
const economic={
  spearhead:['force','power','march','citadel'],
  bastion:['guard','heal','ironhide','haven'],
  flank:['speed','reach','pursuit','guild'],
  attrition:['saving','balanced','vigor','haven'],
  pursuit:['range','reach','aimcraft','citadel']
}
function draft(style,kind,plans){
  const [army,bond,train,capital]=economic[style]
  let high=-Infinity,pick=0
  for(let j=1;j<plans.length;j++){
    const {name,plan,x}=plans[j],a=plan?.actions[0]
    let v=-Infinity
    if(kind==='edit-army'||kind==='edit-hireHero'){
      const fee=x.cost??x.price
      if(army==='force')v=x.power+2*x.reach+x.mp-.08*fee
      if(army==='guard')v=x.hp+6*x.heal+3*x.reach-.15*fee
      if(army==='speed')v=4*x.mp+7*x.fly+2*x.reach-.15*fee
      if(army==='range')v=8*x.reach+.45*x.power+2*x.mp-.2*fee
      if(army==='saving')v=(x.power+2*x.reach+.35*x.hp+4*x.heal)/(fee+2)
      if(name===army)v+=2
    }else if(kind==='edit-capital'&&a.type===capital)v=1
    else if(kind==='edit-train'&&a.type===train)v=1
    else if(kind==='edit-bond'){
      if(bond==='power'&&x.powerGain>0)v=x.powerGain+2*x.reachGain
      if(bond==='heal'&&x.heal>0)v=4*x.heal+x.hp
      if(bond==='reach'&&x.reachGain>0)v=5*x.reach+x.power
      if(bond==='balanced'&&x.powerGain>=0)v=x.reach+x.heal+x.powerGain
    }else if(kind==='edit-upgrade'||kind==='edit-build'){
      if(army==='saving'&&((x.yield_gold??0)>0||x.saving>0))v=2*(x.yield_gold??0)+x.saving
      if(army==='guard'&&['hall','academy'].includes(a.type))v=x.saving
      if(army==='speed'&&name==='branch'&&a.branch===1)v=1
      if(army==='range'&&a.type==='market')v=x.yield_gold??0
      if(army==='force'&&name==='branch'&&a.branch===2)v=1
    }
    if(v>high){high=v;pick=j}
  }
  return pick
}
function category(role){
  if(role==='army'||role==='hireHero')return 'draft'
  if(role==='upgrade'||role==='build'||role==='capital')return 'town'
  if(role==='strike'||role==='axis')return role
  return 'growth'
}
export function elect(program,event){
  const {mode,role,ballots}=event
  const key=mode+'.'+role
  const style=program[key]??program[role]??program[mode]??program.base
  const choice=ballots[style]
  if(!Number.isInteger(choice))throw Error('Invalid expert '+style)
  return choice
}
export function player(policy,program,events){
  const phase=sense(),general=shared(policy)
  const council=styles.map(style=>[style,tactics(style)])
  return (kind,plans,natural=0)=>{
    const mode=phase(plans[0].x),role=category(kind.slice(5))
    const ballots={base:natural,shared:general(kind,plans)}
    for(const [style,choose] of council){
      const advice=choose(kind,plans,natural)
      const pick=advice??draft(style,kind,plans)
      if(!Number.isInteger(pick)||!plans[pick])throw Error('Invalid vote '+style+' on '+kind)
      ballots[style]=pick
    }
    const event={mode,role,ballots}
    const choice=elect(program,event)
    events?.push({...event,choice})
    return choice
  }
}
