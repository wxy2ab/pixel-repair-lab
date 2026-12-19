// Executable policy. Decisions only see the current public menu and a small
// finite state. No access to the simulator, opponent memory or training logs.
import {category} from './mistvale-evolution-adaptive-recipe.mjs'
import {matches} from './mistvale-evolution-reactive-generalize.mjs'

export const stateFor=()=>({index:0,offers:0,leaf:0})
export const phaseOf=state=>state.leaf?'rule'+state.leaf:'step'+state.index
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const fields=['lord','kill','loss','gain','pressure','distance','taken','dealt','hero','ownLeader',
  'visible','region','guarded','near','ready','alternatives','reachGain','powerGain','power',
  'life','level','reach','mp','hp','heal','fly','saving','reserve','left_gem','left_wood','left_ore',
  'troops','foes','gold']
const units={kill:.1,loss:.1,pressure:.2,gain:5,taken:5,dealt:5,power:5,life:5,hp:5,
  reserve:5,gold:5,foes:2,troops:2,near:2}
export function values(option){
  const x=option.x,f={}
  for(const k of fields)if(Number.isFinite(x[k]))f[k]=Math.floor(x[k]/(units[k]??1))
  return f
}
export function accepts(f,[k,sign,cut]){
  return Number.isFinite(f[k])&&sign*(f[k]-cut)>=0
}
export function choose(policy,state,kind,plans,natural=0){
  const phase=phaseOf(state),from=category(plans[0])
  for(const [i,rule] of policy.rules.entries()){
    if(rule.phase!==phase||kind!==rule.kind||!same(rule.from,from))continue
    const chosen=plans.findIndex(o=>same(category(o),rule.to)&&rule.tests.every(t=>accepts(values(o),t)))
    if(chosen>=0){
      state.leaf=i+1
      return chosen
    }
  }
  const step=policy.steps[state.index]
  if(state.leaf||!step||step.kind!==kind||!same(from,step.from))return natural
  let rank=0
  for(let i=1;i<plans.length;i++)if(same(category(plans[i]),step.to)&&rank++===step.rank){
    if(step.predicate?!matches(step.predicate,plans[i],plans):++state.offers<step.offer)return natural
    state.index++
    state.offers=0
    return i
  }
  return natural
}
export function controller(policy){
  const state=stateFor()
  return (kind,plans,natural)=>choose(policy,state,kind,plans,natural)
}
