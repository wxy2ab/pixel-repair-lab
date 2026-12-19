// Portable player. The only mutable state lives in the per-seat controller.
// The paired gain tables contain no training maps, traces or player IDs.
import {rounds,windowFor,look} from './mistvale-evolution-inlet-grid-view.mjs'
import {sweep,options} from './mistvale-evolution-inlet-sweep-policy.mjs'

export function defaultArm(g){
  return g==='eliminate/open/4'?'raid':g==='leaders/open/2'?'prior':
    g.startsWith('leaders/open/')?'selector':'base'
}
export function bins(x,w){
  const common=[
    'rules'+[x.city,x.rich,x.full?2:x.fog].join('.'),
    'space'+[+(x.gap<=32),+(x.obstacles>=12),+(x.known>=75)].join('.'),
    'exposure'+[+(x.approach<=1),+(x.backup<=2),+(x.fronts>=2)].join('.'),
    'line'+[+(x.sheltered>=1),+(x.heal>0),+(x.ranged>=2)].join('.'),
    'timing'+[x.first,+(x.size>=44),+(x.team>=6)].join('.')
  ]
  if(w==='invest'||w==='enlist')common.push(
    'town'+[Math.min(3,x.actions),+(x.free===0)].join('.'),
    'capital'+[+(x.gold>=35),+(x.income>=5),+(x.stock_gem>=2)].join('.'),
    'stock'+[+(x.stock_stone>=8),+(x.stock_wood>=8),+(x.stock_metal>=6)].join('.'))
  if(w==='commit'||w==='pursue')common.push(
    'thrust'+[x.route,x.strike_visible,+(x.strike_group>=2)].join('.'),
    'supplies'+[+(x.strike_margin>=0),+(x.strike_double>=0),+(x.horns>0)].join('.'),
    'contact'+[+(x.strike_doses<=1),+(x.strike_second<=1),+(x.strike_enemyCover>0)].join('.'))
  return common
}
export function select(model,g,w,x){
  const fallback=w==='pursue'?'raid':w==='enlist'?'base':defaultArm(g)
  const h=model.groups[g]?.[w]
  if(!x||!h)return fallback
  const keys=bins(x,w)
  let best=fallback,top=0
  for(const a of h){
    let score=a.bias
    for(const k of keys)score+=a.offset[k]??0
    if(score>top){best=a.arm;top=score}
  }
  return best
}
export function path(model,g,windows){
  const [start,later]=windowFor(g),arm=select(model,g,start,windows[start]?.x)
  if(later==='enlist'&&arm==='base'||later==='pursue'&&arm==='raid')
    return select(model,g,later,windows[later]?.x)
  return arm
}
// A decision at 7 must preserve the target and memory acquired during 5–6.
// At 5 the guild and line policies have only ever called the ordinary base.
export function liveDriver(M,ctx,base,record,g,model,make){
  const [start,later]=windowFor(g)
  let driver,selected,done=false
  const choose=(v,w)=>{
    const x=look(M,v,w),arm=select(model,g,w,x)
    record({stage:'routing',window:w,arm,round:v.round,x})
    return arm
  }
  return v=>{
    if(v.round<rounds[start])return base(v)
    if(!driver){
      if(v.round!==rounds[start])return base(v)
      selected=choose(v,start)
      // The long version and the short version have byte-identical first two turns.
      driver=selected==='raid'?sweep(M,ctx,base,record,options.needle):
        selected==='base'?base:make(selected)(M,ctx,base,record)
    }
    if(!done&&later&&v.round>=rounds[later]){
      done=true
      if(later==='pursue'&&selected==='raid'){
        if(v.round!==7||choose(v,later)==='raid')driver=base
      }else if(later==='enlist'&&selected==='base'&&v.round===5){
        const action=choose(v,later)
        if(action!=='base')driver=make(action)(M,ctx,base,record)
      }
    }
    return driver(v)
  }
}
