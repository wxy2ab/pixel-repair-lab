// Compile each public observation into a small vector of legal choices.
// A program can then be checked against earlier trajectories without
// restarting the game. The same compiler is used in live play.
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {macro} from './mistvale-evolution-reactive-macros.mjs'

const basic=macro([1,1,1,1])
export const phases=['opening','line','pressure','advantage']
export function sense(){
  let contact=false
  return x=>{
    if(x.foes>0)contact=true
    if(!contact)return 'opening'
    if(x.foes>=x.troops*1.5)return 'pressure'
    if(x.troops>=x.foes*1.5&&x.troops>=7)return 'advantage'
    return 'line'
  }
}
export const choices={
  army:['reach','vanguard','medic','mobile','thrifty','force','guard','saving'],
  hireHero:['reach','vanguard','medic','mobile','thrifty','force'],
  upgrade:['exchange','industry','coin','gem','branch1','branch2','hall','academy'],
  build:['industry','coin','gem','hall','academy','market'],
  capital:['guild','citadel','haven'],
  train:['flurry','march','vigor','aimcraft','ironhide','pursuit'],
  levelHero:['paid','xp'],
  promote:['reach','power','switch'],
  bond:['power','reach','heal','balanced'],
  strike:['finish','leader','secure','better'],
  axis:['rally','flank','pursue','mass','breakout']
}
const act=p=>p.plan?.actions?.[0]
function alternatives(kind,plans){
  const family=kind.slice(5),picks={keep:0,forcePlan:basic(kind,plans)}
  const names=choices[family]??[]
  const first=f=>Math.max(0,plans.findIndex((p,i)=>i&&f(p.x,p.name,act(p))))
  function best(f){
    let score=-Infinity,index=0
    for(let i=1;i<plans.length;i++){
      const p=plans[i],v=f(p.x,p.name,act(p))
      if(v>score){score=v;index=i}
    }
    return index
  }
  for(const name of names){
    let pick=0
    if(family==='army'||family==='hireHero'){
      const hero=family==='hireHero'
      const cost=x=>hero?x.price:x.cost
      if(name==='reach')pick=best(x=>x.reach>=3?12*x.reach+x.power+.5*x.mp-.3*cost(x):-Infinity)
      if(name==='vanguard')pick=best(x=>x.hp+.6*x.power+2*x.reach+2*x.mp-cost(x))
      if(name==='medic')pick=best(x=>x.heal>0?3*x.heal+x.reach+x.mp-.3*cost(x):-Infinity)
      if(name==='mobile')pick=best(x=>3*x.mp+6*x.fly+1.3*x.reach+.1*x.power-.25*cost(x))
      if(name==='thrifty')pick=best(x=>(x.power+5*x.reach+.18*x.hp+1.5*x.mp)/(cost(x)+2))
      if(name==='force')pick=hero?best(x=>x.power+3*x.reach-.3*x.price):first((x,n)=>n==='force')
      if(name==='guard'||name==='saving')pick=first((x,n)=>n===name)
    }else if(family==='build'||family==='upgrade'){
      if(name==='exchange')pick=first((x,n,a)=>n==='branch'&&a.type==='market'&&a.branch===2)
      if(name==='industry')pick=best(x=>x.yield_wood+x.yield_stone+x.yield_metal>0?
        x.yield_wood+x.yield_stone+x.yield_metal+2*x.yield_gem:-Infinity)
      if(name==='coin')pick=best(x=>x.yield_gold>0?x.yield_gold:-Infinity)
      if(name==='gem')pick=best(x=>x.yield_gem>0?x.yield_gem:-Infinity)
      if(name.startsWith('branch'))pick=first((x,n,a)=>n==='branch'&&a.branch===Number(name.at(-1)))
      if(['hall','academy','market'].includes(name))pick=first((x,n,a)=>a.type===name)
    }else if(family==='capital'||family==='train')pick=first((x,n,a)=>a.type===name)
    else if(family==='levelHero')pick=first(x=>name==='paid'?x.paid&&x.reserve>=x.price:!x.paid)
    else if(family==='promote'){
      pick=first(x=>name==='reach'?x.reachGain>0:name==='power'?x.powerGain>0&&x.reachGain>=0:true)
    }else if(family==='bond'){
      if(name==='power')pick=best(x=>x.powerGain>0?x.powerGain+4*x.reachGain:-Infinity)
      if(name==='reach')pick=best(x=>x.reachGain>0?10*x.reachGain+x.powerGain:-Infinity)
      if(name==='heal')pick=best(x=>x.heal>0?x.heal:-Infinity)
      if(name==='balanced')pick=best(x=>x.reachGain>=0&&x.powerGain>=0?x.power+7*x.reach+x.heal:-Infinity)
    }else if(family==='strike'){
      if(name==='finish')pick=best(x=>x.kill>=.68&&x.loss<.3?15*x.kill+x.gain:-Infinity)
      if(name==='leader')pick=best(x=>x.lord&&x.loss<.45?x.kill*50+x.dealt-x.taken:-Infinity)
      if(name==='secure')pick=first(x=>x.lord&&x.loss<=.01&&x.gain>0)
      if(name==='better')pick=best(x=>x.gain>3&&x.loss<.12?x.gain:-Infinity)
    }else if(family==='axis'){
      if(name==='rally')pick=first((x,n)=>n==='concentrate'&&x.visible&&x.span===1&&x.ready>=2)
      if(name==='flank')pick=first((x,n)=>n==='redirect'&&x.span===3&&x.near>=8&&x.ready>=3)
      if(name==='pursue')pick=first((x,n)=>n==='concentrate'&&x.span===1&&x.visible&&x.near<=5)
      if(name==='mass')pick=first((x,n)=>n==='concentrate'&&x.span===3&&x.ready>=4&&x.region>0)
      if(name==='breakout')pick=best(x=>x.visible&&x.span===1&&x.near<9?x.region-x.guarded-x.near:-Infinity)
    }
    picks[name]=pick
  }
  return picks
}

// Keep the prior observed recruit type, never its actor ID or coordinates.
// The shadow shared policy advances on its own proposals; it cannot read
// the actual outcome, so all alternatives are deterministic on a prefix.
export function campaign(sharedPolicy,program,events=null){
  const phase=sense(),prior=shared(sharedPolicy)
  let recruited
  return (kind,plans)=>{
    const role=kind.slice(5),mode=phase(plans[0].x)
    const picks=alternatives(kind,plans)
    picks.shared=prior(kind,plans)
    const proposal=plans[picks.shared]
    picks.selective=kind==='edit-axis'&&proposal.name==='redirect'&&!proposal.x.visible?0:picks.shared
    if(role==='army'){
      const current=act(plans[0]).type
      let best=-Infinity,pair=0
      if(recruited===current)for(let i=1;i<plans.length;i++){
        const x=plans[i].x
        const value=x.power+7*x.reach+.25*x.hp+2*x.mp+4*x.fly+2*x.heal-.4*x.cost
        if(value>best){best=value;pair=i}
      }
      picks.mix=pair
      picks.volley=recruited===current?picks.reach||picks.force||pair:0
      picks.support=recruited===current?picks.medic||picks.guard||pair:0
    }
    const choice=lookup(program,{role,mode,picks})
    if(role==='army')recruited=act(plans[choice]).type
    events?.push({role,mode,picks,choice})
    return choice
  }
}
export function lookup(program,{role,mode,picks}){
  const pick=program[mode+'.'+role]??program[role]??program.base
  if(!Object.hasOwn(picks,pick))throw Error('Unavailable policy '+role+' / '+pick)
  return picks[pick]
}
export function matchesPath(program,events){
  return events.every(e=>lookup(program,e)===e.choice)
}
