// Rank proposed edits of a completed win, before simulating the new branch.
// No map IDs, random streams, final branch outcomes or unpublished history.
import assert from 'node:assert/strict'
import {arms,elect} from './mistvale-evolution-relay-policy.mjs'

const phases=['opening','line','pressure','advantage']
const roles=['draft','axis','town','growth','strike']
const sigmoid=x=>1/(1+Math.exp(-x))
const log=n=>Math.log1p(n)
export function features(events,proposal,config){
  assert.ok(events.length>0&&['refine','transfer'].includes(proposal.source))
  const n=events.length,delta=[]
  let contested=0
  for(const [i,e] of events.entries()){
    const votes=arms.map(a=>e.ballots[a])
    assert.ok(votes.every(Number.isSafeInteger))
    const distinct=new Set(votes).size
    if(distinct>1)contested++
    const next=elect(proposal.program,e)
    if(next===e.choice)continue
    const support=a=>votes.filter(v=>v===a).length/arms.length
    delta.push({i,role:e.role,mode:e.mode,from:support(e.choice),to:support(next),
      toBase:Number(next===e.ballots.base),fromBase:Number(e.choice===e.ballots.base),
      toShared:Number(next===e.ballots.shared),choices:distinct})
  }
  const k=delta.length
  assert.ok(k>0,'Identical decisions on the parent trajectory')
  const first=delta[0],last=delta.at(-1)
  assert.deepEqual([proposal.first,proposal.flips],[first.i,k])
  const average=f=>delta.reduce((s,e)=>s+f(e),0)/k
  const x={
    players:config.sides-2,duel:Number(config.sides===2),fog:Number(config.fog==='all'),
    limited:Number(!!config.townLimits?.actions),leaders:Number(config.victory==='leaders'),
    city:Number(config.mode==='city'),size:config.size,rich:config.richness,
    transfer:Number(proposal.source==='transfer'),score:proposal.value,
    exposure:proposal.exposure,separation:proposal.separation,
    offers:log(n),disagreement:contested/n,changes:log(k),share:k/n,single:Number(k===1),
    first:first.i/n,last:last.i/n,tail:log(n-first.i),slack:log(n-last.i),
    before:average(d=>d.from),afterVote:average(d=>d.to),choices:average(d=>d.choices),
    returnToBase:average(d=>d.toBase),leaveBase:average(d=>d.fromBase),shared:average(d=>d.toShared)
  }
  for(const p of phases)x['phase_'+p]=average(t=>Number(t.mode===p))
  for(const r of roles)x['role_'+r]=average(t=>Number(t.role===r))
  assert.ok(Object.values(x).every(Number.isFinite))
  return x
}
function linear(model,x){
  let v=model.bias
  for(const [name,w] of Object.entries(model.weights)){
    assert.ok(Number.isFinite(x[name]))
    v+=w*x[name]
  }
  return v
}
export const probability=(model,x)=>sigmoid(linear(model,x))
export function rank(model,events,proposal,config){
  return probability(model,features(events,proposal,config))
}

// Ridge logistic regression. Standardize using the earlier training block
// alone and fold the scale back into the portable coefficients.
export function fit(rows,penalty){
  assert.ok(penalty>0&&rows.length>0)
  const n=rows.length,names=Object.keys(rows[0].x)
  const y=rows.map(t=>Number(t.y)),mean=y.reduce((a,b)=>a+b,0)/n
  assert.ok(mean>0&&mean<1)
  const terms=['',...names].map(name=>{
    const raw=rows.map(t=>name?t.x[name]:1)
    const center=name?raw.reduce((a,b)=>a+b,0)/n:0
    const sd=Math.sqrt(raw.reduce((s,x)=>s+(x-center)**2,0)/n)||1
    return {name,center,sd,values:Float64Array.from(raw,v=>(v-center)/sd),w:0}
  })
  const scores=new Float64Array(n)
  terms[0].w=Math.log(mean/(1-mean))
  scores.fill(terms[0].w)
  for(let pass=0;pass<100;pass++){
    let change=0
    for(const term of terms){
      const lambda=term.name?penalty:0
      let g=-lambda*term.w,h=lambda
      for(let i=0;i<n;i++){
        const p=sigmoid(scores[i]),v=term.values[i]
        g+=(y[i]-p)*v
        h+=p*(1-p)*v*v
      }
      const step=Math.min(.5,Math.max(-.5,g/h))
      change=Math.max(change,Math.abs(step))
      term.w+=step
      for(let i=0;i<n;i++)scores[i]+=step*term.values[i]
    }
    if(change<1e-7)break
  }
  let bias=terms[0].w
  const weights={}
  for(const t of terms.slice(1)){
    weights[t.name]=t.w/t.sd
    bias-=weights[t.name]*t.center
  }
  return {penalty,bias,weights}
}

export function brier(rows,score){
  return rows.reduce((s,r)=>s+(score(r)-Number(r.y))**2,0)/rows.length
}
export function firstVisits(rows){
  const touched=new Set()
  return rows.filter(r=>!touched.has(r.id)&&touched.add(r.id))
}
// Only compare decisions that were on offer together. A batch with four
// eligible jobs can afford two tests, even when later generations are full.
export function budget(rows,scores){
  const names=Object.keys(scores),zero=()=>Object.fromEntries(names.map(k=>[k,0]))
  const stages=[]
  for(const [stage,list] of Map.groupBy(rows,r=>r.stage)){
    const line={stage,n:list.length,k:0,wins:0,random:0,...zero()}
    for(const group of Map.groupBy(list,r=>r.step).values()){
      const k=Math.ceil(group.length/3),count=group.filter(t=>t.y).length
      line.k+=k
      line.wins+=count
      line.random+=count*k/group.length
      for(const [name,score] of Object.entries(scores)){
        const order=group.map(t=>({t,value:score(t)})).sort((a,b)=>b.value-a.value||a.t.i-b.t.i)
        line[name]+=order.slice(0,k).filter(v=>v.t.y).length
      }
    }
    stages.push(line)
  }
  const total={n:0,k:0,wins:0,random:0,...zero()}
  for(const row of stages)for(const key of Object.keys(total))total[key]+=row[key]
  return {total,stages}
}

// Resample whole batches so repeated trials of a map never separate.
export function interval(stages,a,b){
  let state=913107
  const samples=Array.from({length:5000},()=>{
    let d=0,k=0
    for(let j=0;j<stages.length;j++){
      state=(Math.imul(1664525,state)+1013904223)>>>0
      const t=stages[Math.floor(stages.length*state/4294967296)]
      d+=t[a]-t[b]
      k+=t.k
    }
    return d/k
  }).sort((x,y)=>x-y)
  return [samples[125],samples[4874]]
}
