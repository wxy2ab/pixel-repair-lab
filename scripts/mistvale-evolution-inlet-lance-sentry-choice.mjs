// Public game choice and completed-game search order have separate
// training targets. Neither sees an outcome from the current board.
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {field} from './mistvale-evolution-inlet-lance-sentry-field.mjs'
import {veto} from './mistvale-evolution-inlet-lance-sentry-veto.mjs'
import {counter} from './mistvale-evolution-inlet-lance-sentry-counter.mjs'

export const arms=['anchor','reserve','focus','trap']
const base=()=>({n:0,gain:0,lost:0,time:0,saved:0,polished:0,work:0})
const init=()=>Object.fromEntries(arms.map(k=>[k,base()]))
const group=f=>(f.late?'late':'early')+(f.one>0?'/contact':f.back<=.2?'/open':'/guard')
export const empty=()=>({maps:0,overall:init(),local:{}})
function scores(model,f,original){
  const either=model.local[group(f)]??init()
  return arms.map(arm=>{
    const a=either[arm],b=model.overall[arm]
    // Observations outside this local situation receive one quarter weight.
    const mix=k=>.75*a[k]+.25*b[k]
    const n=mix('n'),wins=mix('gain'),loss=mix('lost')
    const utility=(wins-loss-.2*mix('time')-.6*Math.sqrt(wins+loss)-.25)/(n+4)
    const hits=original?.win?mix('polished'):mix('saved')
    const cost=(mix('work')+2)/(n+2)
    return {arm,utility,rate:(hits+.5)/(n+3)/Math.sqrt(cost)}
  })
}
export function playing(model,f){
  if(!f)return 'base'
  let best=0,route='base'
  for(const t of scores(model,f)){
    if(t.utility>best){route=t.arm;best=t.utility}
  }
  return route
}
export function order(model,f,b,index){
  if(!f)return arms.slice()
  const rank=scores(model,f,b)
  const shifted=rank.slice(index%4).concat(rank.slice(0,index%4))
  return shifted.sort((a,b)=>b.rate-a.rate).map(t=>t.arm)
}
export function train(model,pair){
  if(pair.length!==2||pair.some((t,k)=>t.seat!==k||t.b.hash!==pair[0].b.hash))
    throw Error('Unpaired observations')
  for(const {view,b,trials} of pair){
    if(!view)continue
    const local=model.local[group(view.f)]??=init()
    for(const arm of arms){
      const {y}=trials[arm]
      for(const t of [local[arm],model.overall[arm]]){
        t.gain+=+(!b.win&&y.win);t.lost+=+(b.win&&!y.win);t.time+=+y.timeout- +b.timeout
        t.saved+=+(!b.win&&strict(b,y));t.polished+=+(b.win&&strict(b,y))
        t.work+=Math.min(4,y.actions/b.actions);t.n++
      }
    }
  }
  model.maps++
}
// Wrap a Shoal controller once. R1-3 are identical, so retain its memory.
// Both intervention types only initialize their own state from R4 onward.
export function adaptive(build,model){
  return (M,ctx,base,record)=>{
    let state
    const use=(driver,arm)=>arm==='base'?driver:
      (['focus','trap'].includes(arm)?counter:veto)(driver,arm)
    // Share one real opening, forwarding subsequent order notifications
    // through the chosen wrapper (which may suppress a replaced proposal).
    let notify=e=>ctx.notify(e),emit=e=>record(e)
    const original=build(M,{...ctx,notify:e=>notify(e)},base,e=>emit(e))
    const reuse=(_M,c,_b,r)=>{notify=e=>c.notify(e);emit=e=>r(e);return original}
    return v=>{
      if(!state&&v.round===4&&v.config.sides===2&&v.config.victory==='leaders'){
        const arm=playing(model,field(M,v))
        state=use(reuse,arm)(M,ctx,base,record)
      }
      return (state??original)(v)
    }
  }
}
