// Small offline search model. No trial ids, terrain hashes, seats, seeds,
// future costs, enemy orders or next-branch commands enter its features.
// Each completed map has total weight one across its failed starts.
export const arms=['pressure','flank','counter','weak','muster']
export function available(t){
  const pool=t.players===2?['pressure','counter','muster']:arms
  return t.cut===null?pool.filter(k=>k==='pressure'||k==='flank'):pool.slice()
}
export function encode(t){
  const unit=x=>Math.min(1,Math.max(0,x))
  if(![2,3,4].includes(t.players)||t.cut!==null&&!(Number.isInteger(t.cut)&&t.cut>=3&&t.cut<=12))
    throw Error('Invalid player count or opportunity')
  const v=[(t.players-2)/2,+t.fog,+t.limited,+t.timeout,+t.salvo,
    unit(t.rounds/40),unit(t.losses/50),unit(t.ownActions/900),unit(t.attacks/80),unit(t.buys/50),unit(t.wind/4),
    Number(t.cut!==null),unit((t.cut??t.contact??13)/13),unit(t.pressure),unit(t.gap),unit(t.seen/3),
    unit(t.healthy/12),unit(t.count/18)]
  if(!v.every(Number.isFinite))throw Error('Invalid failure features')
  return v
}
const weights=[1,.24,.45,.7,.45,.64,.36,.24,.24,.24,.28,.9,.55,.45,.45,.25,.34,.3]
function kernel(a,b){
  const d=weights.reduce((s,w,i)=>s+w*Math.abs(a[i]-b[i]),0)
  return .12+.88*Math.exp(-d/2)
}
export function update(model,batch){
  const next=[...model]
  const failures=batch.filter(t=>t.scene)
  for(const group of Map.groupBy(failures,t=>t.terrain).values()){
    for(const t of group){
      if(!t.terrain||t.score.win)throw Error('Only completed failures')
      const outcomes={}
      for(const k of available(t.scene)){
        const score=t.results[k]?.score
        if(typeof score?.win!=='boolean'||!Number.isSafeInteger(score.actions)||score.actions<1)
          throw Error('Missing completed outcome '+k)
        outcomes[k]={win:score.win,cost:score.actions}
      }
      next.push({x:encode(t.scene),weight:1/group.length,outcomes})
    }
  }
  return next
}
// Compare against pressure on matched historical failures, including
// both wins lost and wins added. In later slots, surviving historical
// examples must also have failed every preceding choice. Shrink small
// differences toward zero. The current seat has no alternative labels.
export function rank(model,scene){
  const x=encode(scene),pool=available(scene),order=[],details=[]
  let reference=model.map(t=>({...t,w:t.weight*kernel(t.x,x)}))
  while(order.length<pool.length){
    const scores=[]
    for(const arm of pool){
      if(order.includes(arm))continue
      let mass=0,delta=0,saving=0,gained=0,lost=0
      for(const {w,outcomes} of reference){
        const a=outcomes[arm],p=outcomes.pressure
        if(!a||!p)continue
        const d=Number(a.win)-Number(p.win)
        mass+=w
        delta+=d*w
        gained+=Number(d>0)
        lost+=Number(d<0)
        saving+=w*(p.cost-a.cost)/(p.cost+a.cost)
      }
      scores.push({arm,mass,gained,lost,score:delta/(3+mass),saving:saving/(3+mass)})
    }
    scores.sort((a,b)=>b.score-a.score||b.saving-a.saving)
    const best=scores[0].arm
    order.push(best)
    details.push(scores)
    reference=reference.filter(t=>t.outcomes[best]&&!t.outcomes[best].win)
  }
  return {order,details}
}
export function fixed(scene,priority){
  const pool=available(scene)
  const out=[]
  for(let k of priority){
    if(scene.players===2)k=k==='flank'?'pressure':k==='weak'?'counter':k
    if(pool.includes(k)&&!out.includes(k))out.push(k)
  }
  if(out.length!==pool.length)throw Error('Incomplete fixed order')
  return out
}
export function permutations(pool=arms){
  return pool.length?pool.flatMap(k=>permutations(pool.filter(a=>a!==k)).map(p=>[k,...p])):[[]]
}
// One global permutation on earlier maps, optimized separately for
// one or two retries. Handles equal primary results with actual cost.
export function priorBest(training,budget){
  let best
  for(const order of permutations()){
    let wins=0,cost=0
    for(const t of training){
      if(!t.scene)continue
      for(const k of fixed(t.scene,order).slice(0,budget)){
        const s=t.results[k].score
        cost+=s.actions
        if(s.win){wins++;break}
      }
    }
    if(!best||wins>best.wins||wins===best.wins&&cost<best.cost)best={wins,cost,order}
  }
  return best
}
