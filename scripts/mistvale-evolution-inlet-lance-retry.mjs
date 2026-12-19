// Offline next-trial policy. Only the local, completed arms are visible.
// No model updates during ranking: a whole map can share one frozen model.
const arms=['base','guild','line','caravan','foundry']
const delayed=a=>a==='base'||a==='guild'||a==='line'
const bit=a=>1<<arms.indexOf(a)
const cap=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const scaled=(v,center,span)=>Number.isFinite(v)?cap((v-center)/span,-1,1):0
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)

export function create(){
  return {rescue:{},polish:{}}
}

function completed(incumbent,records){
  const known=arms.filter(a=>Object.hasOwn(records,a))
  if(!known.includes(incumbent))throw Error('Missing incumbent result')
  for(const a of known){
    const t=records[a]
    if(!t||typeof t.win!=='boolean'||typeof t.timeout!=='boolean'||t.win&&t.timeout||
       ![t.rounds,t.losses,t.actions].every(v=>Number.isFinite(v)&&v>=0))
      throw Error('Invalid completed result for '+a)
  }
  return known
}

function better(b,y){
  return y.win&&(!b.win||y.rounds<=b.rounds&&y.losses<=b.losses&&
    (y.rounds<b.rounds||y.losses<b.losses))
}

// If search continues after a hit, protect that win. An incomparable win
// never displaces the incumbent. Break ties independently of trial order.
function reference(incumbent,known,observed){
  const b=observed[incumbent]
  const wins=known.filter(a=>better(b,observed[a]))
  return wins.sort((a,d)=>observed[a].rounds-observed[d].rounds||
    observed[a].losses-observed[d].losses)[0]??incumbent
}

function features(c,x,anchor,b){
  const tight=Number(c.slots===1),leaders=Number(c.goal==='leaders')
  const tempo=scaled(b.rounds,25,18),loss=scaled(b.losses,15,20)
  // Explicit allowlist. Never serialize the scene, observations or labels
  // into a feature index. Missing public board fields have zero leverage.
  return [1,...arms.map(a=>Number(anchor===a)),
    tight,leaders,tight*leaders,Number(c.n===3),Number(c.n===4),
    scaled(c.slots,2,2),Number(c.first===1),Number(c.city===1),
    Number(c.fog==='all')*.65,Number(c.fog==='off')*.65,scaled(c.rich,2,2),
    ...[0,1,2,3,4,5].map(k=>Number(c.race===k)*.65),
    Number(b.timeout),tempo,loss,Number(b.losses===0),Number(b.rounds<12),
    scaled(b.actions/Math.max(1,b.rounds*c.n),12,12),
    scaled(b.losses/Math.max(1,b.rounds),.6,.8),tight*tempo,leaders*tempo,
    ...[scaled(x?.nearMeet,4,4),scaled(x?.nearPath,15,15),
      scaled(x?.terrain_nearCover,6,8),scaled(x?.army_shielded,3,4),
      scaled(x?.army_healing,6,8),scaled(x?.shop_income,12,10),
      scaled(x?.shop_gold,30,24),scaled(x?.shop_heroLack,25,35),
      scaled(x?.shop_shooters,2,3),scaled(x?.shop_slots,2,3)].map(t=>t*.6)]
}

// Recursive ridge with a shared inverse covariance for two targets:
// strict improvement and the cost of running this alternative to completion.
function head(n){
  const zero=()=>Array(n).fill(0)
  return {hit:zero(),cost:zero(),C:zero().map((_,i)=>zero().map((_,j)=>i===j?(i===0?1/5:1/28):0)),
    weight:0,success:0,joint:{}}
}
const prior=b=>b.win?.08:.2
function update(h,v,b,y,weight){
  const q=h.C.map(row=>dot(row,v)),scale=weight/(1+weight*dot(q,v))
  const hit=Number(better(b,y)),delta=hit-prior(b)-dot(h.hit,v)
  const ratio=cap(y.actions/Math.max(1,b.actions),.25,4)
  const bill=ratio-1-dot(h.cost,v)
  for(let i=0;i<v.length;i++){
    const gain=q[i]*scale
    h.hit[i]+=gain*delta
    h.cost[i]+=gain*bill
    for(let j=0;j<v.length;j++)h.C[i][j]-=gain*q[j]
  }
  h.weight+=weight
  h.success+=weight*hit
  return hit
}

// On overlapping panels estimate how much the odds of a hit change once
// a particular subset of alternatives has failed. Both denominators use
// precisely the same paid panels, including those where another arm won.
function evidence(h,anchor,mask){
  if(!mask||!h)return 0
  const joint=h.joint[bit(anchor)+'/'+mask]
  if(!joint)return 0
  const [n,hits,misses,isolated]=joint
  const p=(misses+1)/(n+2)
  const yes=(isolated+6*p)/(hits+6)
  const no=(misses-isolated+6*p)/(n-hits+6)
  return cap(Math.log(yes/no),-1.5,1.5)
}

export function trainRetry(model,{c,x,incumbent},results,weight=1){
  if(!Number.isFinite(weight)||weight<0)throw Error('Invalid panel weight')
  const known=completed(incumbent,results)
  if(!weight||known.length===1)return model
  const b=results[incumbent],v=features(c,x,incumbent,b)
  const heads=b.win?model.polish:model.rescue
  const trials=known.filter(a=>a!==incumbent)
  let all=0,success=0
  for(const a of trials){
    all|=bit(a)
    if(better(b,results[a]))success|=bit(a)
  }
  for(const a of trials){
    const h=heads[a]??=head(v.length)
    const hit=update(h,v,b,results[a],weight)
    // At most seven nonempty subsets per candidate. A sparse panel never
    // supplies evidence about any untried arm or subset containing it.
    const rest=all^bit(a)
    for(let m=rest;m;m=(m-1)&rest){
      const counts=h.joint[bit(incumbent)+'/'+m]??=[0,0,0,0]
      counts[0]+=weight
      counts[1]+=weight*hit
      if(!(m&success)){
        counts[2]+=weight
        counts[3]+=weight*hit
      }
    }
  }
  return model
}

export function rankRetry(model,{c,x,incumbent},observed){
  const known=completed(incumbent,observed)
  const anchor=reference(incumbent,known,observed),b=observed[anchor]
  const heads=b.win?model.polish:model.rescue,v=features(c,x,anchor,b)
  const tried=known.filter(a=>a!==anchor)
  const mask=tried.reduce((m,a)=>m|bit(a),0)
  // Both recruitment policies delegate through round four, so changing
  // between them and base cannot repair an already finished early game.
  const early=known.some(a=>delayed(a)&&observed[a].rounds<5)
  const options=arms.filter(a=>!known.includes(a)).map(a=>{
    const h=heads[a]
    const raw=prior(b)+(h?dot(h.hit,v):0)
    const p=cap(raw,.005,.995)
    let shift=evidence(h,anchor,mask)
    if(tried.length>1){
      const singles=tried.reduce((s,k)=>s+evidence(h,anchor,bit(k)),0)
      shift=.6*shift+.4*singles
    }
    const adjusted=p/(p+(1-p)*Math.exp(-shift))
    const cost=cap(1+(h?dot(h.cost,v):0),.4,2.5)
    const score=adjusted/Math.sqrt(.4+.6*cost)
    return {a,score,blocked:Number(early&&delayed(a))}
  })
  return options.sort((u,v)=>u.blocked-v.blocked||v.score-u.score).map(t=>t.a)
}
