// The proposer samples a strategy, then tests *all three* executions on
// that seat. Decisions are conditional on prior batches, the opening and
// the completed base game only. Never infer a loss for an unsampled arm.
import assert from 'node:assert/strict'
import {catalog,pick,predict} from './mistvale-evolution-bay-policy.mjs'
import {families} from './mistvale-evolution-harbor-family.mjs'
import {improved} from './mistvale-evolution-harbor-rerank.mjs'
import {utilities} from './mistvale-evolution-bay-fit.mjs'

export const keys=['duel','triple','four','fog','city','richness','width','approach','homeWoods',
  'homeChoke','homeCover','obstacles','terrainRatio','explored','units','screens','protectors',
  'healer','shooters','pairs','flight','spells','rangedPower','speed','range','route','doses',
  'second','formationLag','nearest','raiders','visibleCommanders','fieldPower','cash','crystal']
const familiesList=Object.keys(families)
const clean=v=>Math.round(v*1e7)/1e7
const sum=(rows,f)=>rows.reduce((s,t)=>s+f(t),0)
const mean=(rows,f)=>sum(rows,f)/rows.length
const limit=v=>Math.min(3,Math.max(-3,v))
export function features(rows){
  const means=keys.map(k=>clean(mean(rows,t=>t.one[k])))
  const inverse=keys.map((k,j)=>{
    const sd=Math.sqrt(mean(rows,t=>(t.one[k]-means[j])**2))
    return sd<1e-5?0:clean(1/sd)
  })
  return {keys,means,inverse}
}
export function observation(t,family,p){
  assert.ok(p>0&&p<=1)
  const arms=families[family],base=t.results.base
  const gain=utilities(t,arms,.3)
  const better=arms.filter(k=>improved(base,t.results[k]))
  const n=new Set(arms.map(k=>t.results[k].hash)).size
  return {index:t.index,players:t.players,family,one:t.one,won:base.win,
    p,gain,hit:!!better.length,distinct:n,
    solutions:better.map(a=>({a,rounds:t.results[a].rounds,losses:t.results[a].losses}))}
}
export function initial(rows){
  const x=features(rows)
  return {x,evidence:rows.flatMap(t=>familiesList.map(f=>observation(t,f,1))),rounds:[]}
}
// Four weighted normal equations, sharing the same public frame. At a
// sampled point E[1{chosen==f}/Pr(f) | history,x,base] = 1. Coefficient
// estimates still have finite-sample variance and regularization bias.
function solve(rows,x,regularization){
  const n=keys.length+1
  const a=Array.from({length:n},()=>new Float64Array(n+3))
  let mass=0,squares=0
  for(const t of rows){
    const w=1/t.p
    mass+=w;squares+=w*w
    const z=[1,...keys.map((k,j)=>limit((t.one[k]-x.means[j])*x.inverse[j]))]
    for(let j=0;j<n;j++){
      const v=z[j]*w
      if(!v)continue
      for(let k=0;k<n;k++)a[j][k]+=v*z[k]
      for(let k=0;k<3;k++)a[j][n+k]+=v*t.gain[k]
    }
  }
  const effective=mass*mass/squares
  for(let i=0;i<n;i++)a[i][i]+=i?regularization*mass:5
  for(let i=0;i<n;i++){
    const row=a[i],v=row[i]
    assert.ok(v>0)
    for(let k=i;k<n+3;k++)row[k]/=v
    for(let j=0;j<n;j++)if(i!==j){
      const b=a[j],factor=b[i]
      for(let k=i;k<n+3;k++)b[k]-=row[k]*factor
    }
  }
  return {weight:clean(mass),effective:clean(effective),coef:a.map(row=>Array.from(row.slice(n),clean))}
}
export function diagnosis(rounds){
  const recent=rounds.slice(-3)
  const stagnant=recent.length===3&&sum(recent,t=>t.live-t.static)<=0
  const regression=recent.length===3&&sum(recent,t=>t.live-t.original)<-3
  return {stagnant,regression,exploration:stagnant?.8:.5,regularization:regression?6:2.4,floor:regression?.07:.03}
}
export function update(state,index){
  const {x,evidence,rounds}=state
  assert.ok(evidence.length&&evidence.every(t=>t.index<index)&&rounds.every(t=>t.index<index))
  const status=diagnosis(rounds)
  const models=familiesList.map(f=>solve(evidence.filter(t=>t.family===f),x,status.regularization))
  const coef=Array.from({length:keys.length+1},(_,j)=>models.flatMap(t=>t.coef[j]))
  const policy={kind:'bay-1',round:1,model:{...x,arms:catalog,bias:coef[0],coef:coef.slice(1),floor:status.floor}}
  return {policy,status,coverage:models.map(({weight,effective})=>({weight,effective}))}
}
export function suggest(state,trained,one,won,players,random){
  const {policy,status}=trained,value=predict(policy.model,one)
  const estimates=familiesList.map(family=>{
    let total=0,success=0,squares=0
    for(const t of state.evidence){
      if(t.family!==family||t.won!==won)continue
      const similarity=(t.players===players?1:.26)*(t.one.fog===one.fog?1:.75)*
        (t.one.city===one.city?1:.78)*(Math.abs(t.one.doses-one.doses)<=1?1:.68)
      const w=similarity/t.p
      total+=w;success+=Number(t.hit)*w;squares+=w*w
    }
    const support=total*total/Math.max(1,squares)
    const chance=(success+1)/(total+5)
    const best=Math.max(...families[family].map(a=>value[catalog.indexOf(a)]))
    const score=chance+.3*best+.5/Math.sqrt(1+support)
    return {family,chance,score,support}
  }).sort((a,b)=>b.score-a.score)
  const eps=status.exploration
  const probability=estimates.map((t,i)=>eps/estimates.length+(i===0?1-eps:0))
  if(!(random>=0&&random<1))throw Error('Invalid exploration draw')
  let j=0,boundary=probability[0]
  while(j<estimates.length-1&&random>=boundary)boundary+=probability[++j]
  return {estimates,probability,selected:estimates[j].family,p:probability[j],random}
}
export function assign(state,trained,prior,t,random){
  const {one,players}=t
  // These two live picks cannot condition on the anchor's result.
  const current=pick(trained.policy.model,one),frozen=pick(prior.model,one)
  const plan=suggest(state,trained,one,t.results.base.win,players,random)
  const arms=[...new Set([...families[plan.selected],current,frozen])].filter(k=>k!=='base')
  return {i:t.i,seat:t.seat,players,current,frozen,plan,arms}
}
export function measure(rows,index){
  const total=f=>sum(rows,t=>Number(f(t)))
  const success=t=>families[t.decision.plan.selected].some(k=>improved(t.results.base,t.results[k]))
  return {index,n:rows.length,original:total(t=>t.results.base.win),static:total(t=>t.results[t.decision.frozen].win),
    live:total(t=>t.results[t.decision.current].win),
    actions:total(t=>t.results[t.decision.current].actions),timeouts:total(t=>t.results[t.decision.current].timeout),
    improved:total(success),rescued:total(t=>!t.results.base.win&&success(t)),
    changed:total(t=>t.results[t.decision.frozen].hash!==t.results[t.decision.current].hash),
    choices:Object.fromEntries(familiesList.map(k=>[k,total(t=>t.decision.plan.selected===k)]))}
}
export function extend(state,rows,index){
  const seen=new Set()
  const added=rows.map(t=>{
    assert.equal(t.index,index)
    const q=t.i+'/'+t.seat
    assert.ok(!seen.has(q));seen.add(q)
    return observation(t,t.decision.plan.selected,t.decision.plan.p)
  })
  return {x:state.x,evidence:state.evidence.concat(added),rounds:state.rounds.concat(measure(rows,index))}
}
