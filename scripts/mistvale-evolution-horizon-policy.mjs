// A program makes a commitment only after a public decision point. The
// controller never sees a control replay, future actions or the map seed.
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {hero} from './mistvale-evolution-fork-hero.mjs'
import {role,formation} from './mistvale-evolution-fork-formation.mjs'
import {space} from './mistvale-evolution-observe-space.mjs'
import {budget} from './mistvale-evolution-observe-budget.mjs'
import {spend} from './mistvale-evolution-horizon-spend.mjs'
import {position} from './mistvale-evolution-horizon-position.mjs'

export function situation(M,live){
  const s=M.v4Visible(live)
  const x={players:s.gold.length,city:+!!M.mapOf(s).rules.city,fog:+!!s.fog,
    own:0,foes:0,front:0,bow:0,magic:0,wounded:0,archers:0,hostileMagic:0,guards:0}
  for(const u of s.units){
    if(u.guard||u.hp<=0)continue
    const kind=role(M,u)
    if(u.side){
      x.foes++
      if(kind==='bow')x.archers++
      if(kind==='magic')x.hostileMagic++
    }else{
      x.own++
      if(kind)x[kind]++
      if(['armor','line'].includes(M.formation(u)))x.guards++
      if(u.hp*2<M.stats(u).hp)x.wounded++
    }
  }
  for(const [prefix,fn] of [['space',space],['budget',budget]])
    for(const [k,v] of Object.entries(fn(M,live))){
      if(!Number.isFinite(v))throw Error('Nonfinite public observation '+k)
      x[prefix+'/'+k]=v
    }
  return x
}

export function opening(M,live,a){
  if(!a||live.side||live.phase!=='playing')return false
  if(['economy','recruit','hireHero'].includes(a.kind))return true
  if(a.kind!=='move')return false
  const s=M.v4Visible(live)
  return s.units.some(e=>e.side&&!e.guard&&e.hp>0&&M.distance(e,a)<=5)
}

export function route(tree,x){
  let node=tree
  for(let depth=0;depth<=8;depth++){
    if(node?.arm){
      if(!['keep','line','hire','hold','support','growth','reserve','escort'].includes(node.arm))
        throw Error('Unknown horizon arm')
      return node.arm
    }
    if(!node||!Object.hasOwn(x,node.feature)||!Number.isFinite(x[node.feature])||
        !Number.isFinite(node.threshold))throw Error('Invalid horizon split')
    node=x[node.feature]<=node.threshold?node.low:node.high
  }
  throw Error('Too deep horizon tree')
}

// Every substitute is recomputed on the current board. Even in a fixed
// program the same hire, destination or unit need not be available again.
export function proposal(M,live,a,arm,edits){
  if(!a||arm==='keep')return null
  if(a.kind==='recruit'){
    if(arm==='line'||arm==='escort'&&!edits)return formation(M,live,a)
    if(arm==='hire')return hero(M,M.v4Visible(live),a)
  }
  if(a.kind==='move'){
    if(arm==='hold'||arm==='support')return position(M,live,a,arm)
    if(arm==='escort'&&edits)return position(M,live,a,'support')
  }
  if((arm==='growth'||arm==='reserve')&&['economy','recruit','hireHero'].includes(a.kind))
    return spend(M,live,a,arm)
  return null
}

export function horizonTurn(M,previous,live,model,gate,notify){
  if(gate.version!==4)throw Error('Bad horizon version')
  const {memory}=model,{round,chapter,seat}=live
  let h=memory.horizon
  if(!h||h.chapter!==chapter||h.seat!==seat||h.round>round)
    h=memory.horizon={chapter,seat,edits:0}
  h.round=round
  const start=v=>adaptiveDriver(M,previous,v,model,()=>0)
  let driver=start(live)
  return {next(v=live){
    if(v.side||v.round!==round||v.chapter!==chapter||v.seat!==seat||v.phase!=='playing')return null
    driver??=start(v)
    const original=driver.next(v)
    if(!original||h.arm==='keep'||h.last===round||h.edits>=3||h.edits&&round-h.first>=5)return original
    if(!v.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0))return original
    if(!h.arm){
      if(!opening(M,v,original))return original
      const x=situation(M,v)
      h.arm=route(gate.tree,x)
      notify?.({kind:'plan',arm:h.arm,round,x,original})
    }
    const pick=proposal(M,v,original,h.arm,h.edits)
    if(!pick)return original
    const {action,features}=pick
    if(!h.edits)h.first=round
    h.last=round
    h.edits++
    notify?.({kind:'edit',arm:h.arm,round,original,action,features})
    // The old command cursor may retain a stale move, sale or balance.
    // Rebuild only after the replacement has actually been executed.
    driver=null
    return action
  }}
}
