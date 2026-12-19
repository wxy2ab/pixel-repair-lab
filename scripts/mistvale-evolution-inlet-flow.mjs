// Separate the samples used by the player and by the offline searcher.
// Only the all-seat, pre-scheduled arm and the deployed player contribute
// to player promotion. The second, outcome-dependent try is search data.
import {improves} from './mistvale-evolution-estuary-learn.mjs'

export function domain(config){
  const {sides,victory,townLimits}=config
  return [victory,townLimits?.actions?'limited':'open',sides].join('/')
}
export function reference(group){
  return group.startsWith('leaders/open/')?'prior':'base'
}
export function family(group){
  if(group.includes('/limited/'))return ['guild','line','caravan','foundry']
  if(group.startsWith('eliminate/'))return ['raid','needle','late','relief']
  if(group.endsWith('/2'))return ['rapid','rider','band','short','covered','shelter','detour','surprise']
  return ['selector','wheel','chase','rampart','cache','stores']
}
const sum=(xs,f)=>xs.reduce((s,x)=>s+Number(f(x)),0)
const utility=r=>Number(r.win)-.25*Number(r.timeout)
const groupBy=(rows,k)=>[...Map.groupBy(rows,k).values()]
const score=(n,d)=>Math.round(n/(d||1)*1e5)/1e5
export function schedule(group,index,ordinal){
  const options=family(group)
  const frequency=group.includes('/limited/')?4:2
  return options[((index-181)*frequency+ordinal)%options.length]
}
function candidate(data,arm,ref){
  const population=data.filter(t=>t.calendar===arm||t.active===arm||arm==='base')
  const gain=t=>utility(t.results[arm])-utility(t.results[ref])
  const byMap=groupBy(population,t=>t.i).map(ts=>sum(ts,gain))
  const days=groupBy(population,t=>t.index).map(ts=>sum(ts,gain))
  const total=sum(byMap,x=>x),volatility=Math.sqrt(sum(byMap,x=>x*x))
  const positive=sum(days,x=>x>0),covered=days.length
  const changed=sum(population,t=>t.results[arm].hash!==t.results[ref].hash)
  const timeout=sum(population,t=>Number(t.results[arm].timeout)-Number(t.results[ref].timeout))
  const quality=positive>=2&&covered>=3&&timeout<=0?score(total-volatility,population.length+12):0
  return {n:population.length,covered,positive,changed,timeout,total,quality}
}
function training(data,arm){
  // Conditional residual credit on every actually executed experiment.
  // An unused action has no label. Duplicate outcomes consume budget.
  const group={win:[],loss:[]}
  for(const t of data){
    const prior=t.results[t.active],r=t.results[arm]
    if(!r||t.active===arm)continue
    const a=t.results[t.calendar],hit=improves(prior,r)
    const side=group[prior.win?'win':'loss']
    side.push({i:t.i,index:t.index,seat:t.seat,hit,duplicate:r.hash===prior.hash,
      calendar:t.calendar,context:t.fog,other:a&&improves(prior,a),same:r.hash===a?.hash})
  }
  return group
}
export function fitGroup(group,data){
  const ref=reference(group),arms=family(group)
  const eligible=ref==='prior'?['base',...arms]:arms
  const history=data.filter(t=>t.group===group)
  const stats=Object.fromEntries(eligible.map(a=>[a,candidate(history,a,ref)]))
  const choice=eligible.slice().sort((a,b)=>stats[b].quality-stats[a].quality)[0]
  const active=stats[choice].quality>0?choice:ref
  const samples=Object.fromEntries([...eligible,ref].map(a=>[a,training(history,a)]))
  const blocks=groupBy(history,t=>t.index).slice(-3)
  const idle=blocks.length===3&&blocks.every(xs=>!xs.some(t=>t.results[t.active].win&&!t.results[ref].win))
  const repeat=blocks.length&&sum(blocks.at(-1),t=>t.duplicate)>blocks.at(-1).length*.35
  return {active,ref,stats,samples,diagnosis:repeat?'duplicate':idle?'plateau':'regular'}
}
export function rank(state,{group,fog,calendar,seat},prior,first){
  const {active,diagnosis}=state
  const options=family(group).filter(t=>t!==active&&t!==calendar)
  const covered=improves(prior,first),scores={}
  for(const arm of options){
    const notes=state.samples[arm][prior.win?'win':'loss']
    const weight=t=>(t.context===fog?1:.6)*(t.seat===seat?1:.5)*
      (t.calendar===calendar&&!!t.other===covered?1.5:1)
    const gain=sum(notes,t=>weight(t)*(+t.hit-(t.duplicate?.2:0)-
      (t.calendar===calendar?(t.same?.35:0)+(t.other&&t.hit?.45:0):0)))
    const mass=sum(notes,weight)
    const explore=diagnosis==='regular'?.14:.65
    scores[arm]=score(gain+1,mass+4)+explore/Math.sqrt(1+notes.length)
  }
  return {arm:options.sort((a,b)=>scores[b]-scores[a])[0],scores}
}
export function nextExtra(state,seen,prior){
  // If two proposals collapse into the same game, or none can win,
  // take another route with the smallest amount of relevant evidence.
  const options=Object.keys(state.samples).filter(a=>a!=='base'&&!seen.includes(a))
  const weight=k=>state.samples[k][prior.win?'win':'loss'].length
  return options.sort((a,b)=>weight(a)-weight(b))[0]
}
