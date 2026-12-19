// At the first actual difference of each type we can keep the current
// policy, or choose ONE continuation for the rest of the game. 0=shared,
// 1=now, 2=next opportunity, 3=original AI, 4=alternative purchase.
// A declined offer never reveals whether another will become available.
import {entry} from './mistvale-evolution-entry-policy.mjs'
import {mandate} from './mistvale-evolution-mandate.mjs'
import {value} from './mistvale-evolution-rendezvous-zones.mjs'

export function menuInput(kind,plans,choice){
  const {x,name}=plans[choice]
  const categories=['capital','upgrade','build','axis','bond','promote','strike','army','levelHero','hireHero']
  const columns=['sides','turn','fog','limited','city','troops','foes','priority','guarded','near','region',
    'ready','visible','alternatives','span','price','reserve','saving','gold','level','branch','damage',
    'guard','healing','yield_gold','yield_wood','yield_gem','yield_stone','yield_crystal','yield_metal',
    'power','hp','mp','reach','fly','heal','cost','gain','kill','loss','pressure']
  return [...categories.map(k=>+(kind==='edit-'+k)),...columns.map(k=>Number(x[k]??0)),
    +(name==='redirect'),+(name==='concentrate'),plans.length,x.troops-x.foes]
}
export function liveFeatures(event,seen){
  // The mask says which offers have already been declined, not how many
  // may still occur on this trajectory.
  return [...event.x,+seen.includes(1),+seen.includes(3),+seen.includes(4)]
}
export function chooseLive(gate,event,seen){
  const input=liveFeatures(event,seen)
  let best=gate.margin,pick=0
  for(const arm of event.arms){
    const [v,up,down]=value(gate.models[arm],input)
    const score=2*v-1-gate.risk*down
    if(score>best){pick=arm;best=score}
  }
  return pick
}
export function sequence(gate,events){
  const prior=[]
  for(const event of events){
    const arm=chooseLive(gate,event,prior)
    if(arm)return arm
    prior.push(event.arms[0])
  }
  return 0
}
// Use the exact same driver composition in the offline page and workers.
// 'select' is the pre-existing shared menu function, never a trace lookup.
export function controller(M,ctx,model,brain,select,decide){
  let active=0
  const seen=[]
  function consider(arms,x){
    if(active||seen.includes(arms[0]))return 0
    active=decide({arms,x},seen)
    if(active&&!arms.includes(active))throw Error('Unavailable intervention')
    seen.push(arms[0])
    return active
  }
  function choose(kind,plans,original){
    if(active===3)return 0
    const pick=select(kind,plans,original)
    if(pick&&!active&&!seen.includes(3)&&consider([3],menuInput(kind,plans,pick))===3)return 0
    return pick
  }
  const purchase=mandate(M,{fallback:v=>ctx.fallback(v,choose),notify:ctx.notify},
    x=>consider([4],x)===4)
  const timed=entry(M,{fallback:purchase,notify:ctx.notify},model,brain,x=>consider([1,2],x))
  return v=>active===3||active===4?ctx.fallback(v,choose):timed(v)
}
