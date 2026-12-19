// The player sees the decision windows lazily. Only the offline learner
// uses an already finished reference and a completed failed attempt.
import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
export const moves=['caravan','foundry','guild','line']
export const pairs=moves.flatMap(a=>moves.filter(b=>a!==b).map(b=>[a,b]))
export const variants=['plain','intent']
const dot=(a,b)=>{
  if(a.length!==b.length)throw Error('Input width changed')
  let v=0
  for(let j=0;j<a.length;j++)v+=a[j]*b[j]
  if(!Number.isFinite(v))throw Error('Invalid utility estimate')
  return v
}
const maxIndex=a=>a.indexOf(Math.max(...a))
export function frame(phase,kind,v){
  if(!variants.includes(kind)||!['start','draft'].includes(phase))throw Error('Bad frame')
  const {x,signals}=v
  assert.equal(x.length,phase==='start'?111:187)
  // Restrict raw features to the common economy and offer variables.
  // Earlier experiments already cover the full 187-value scalar model.
  const basic=x.slice(0,phase==='start'?56:132)
  if(kind==='plain')return basic
  assert.equal(signals.length,20)
  const danger=signals[0],other=signals[3]
  return [...basic,...signals.map(z=>z*2),
    ...basic.slice(1,17).map(z=>z*(danger-other)),danger*basic[2],other*basic[2]]
}
function gain(y){return +y.win-.3*y.timeout}
function fitLive(rows,kind,ridgeCost){
  const model={kind}
  for(const phase of ['start','draft']){
    const valid=rows.filter(t=>t[phase]).map(t=>({v:frame(phase,kind,t[phase]),w:3/t.n,t}))
    const arms=phase==='start'?moves.slice(0,2):moves.slice(2)
    // Raw paired advantage is split into wins recovered, wins given up,
    // and excess clock failures. Punish a risky change even if tied on net.
    model[phase]=ridge(valid,ridgeCost,({t})=>{
      const b=t.results.base
      return arms.flatMap(a=>{
        const y=t.results[a]
        return [gain(y)-gain(b),+(b.win&&!y.win),+(!b.win&&y.win),+y.timeout-(+b.timeout)]
      })
    })
  }
  return model
}
export function act(model,phase,v,margin=model.margin){
  if(!v)return 'base'
  const x=frame(phase,model.kind,v)
  const s=model[phase].map(w=>dot(w,x))
  const utilities=[0,4].map(j=>s[j]-.16*Math.max(0,s[j+1])-.08*Math.max(0,s[j+3]))
  const j=maxIndex(utilities)
  if(utilities[j]<=margin)return phase==='start'?'wait':'base'
  return moves[(phase==='start'?0:2)+j]
}
export function play(model,start,draft){
  const a=act(model,'start',start)
  return a==='wait'?act(model,'draft',draft()):a
}

export function historyFeatures(t,kind){
  const b=t.results.base
  const v=t.draft??t.start,late=!!t.draft
  const x=frame(late?'draft':'start',kind,v)
  const extra=kind==='plain'?[]:t.past
  const round=Math.min(3,b.rounds/24),volume=Math.min(3,b.actions/2000)
  return [...x,...(late?[]:Array(76).fill(0)),...extra,+late,1*!!b.win,+b.timeout,round,
    Math.min(3,b.losses/32),volume,volume*volume/3,+(round<.5),+(round>1.5),
    ...[.2,.4,.6,.8,1,1.5,2].map(q=>+(volume<=q))]
}
export function feedback(b,a,y){
  // A trial costing the entire remaining budget cannot provide feedback
  // for another trial. Lock this check ahead of access to its terminal.
  if(!moves.includes(a)||y.actions>=2*b.actions)throw Error('Incomplete first trial')
  const f=y.actions/b.actions,spent=Math.min(3,y.rounds/b.rounds)
  return [...moves.map(n=>+(a===n)),f,spent,Math.min(3,y.losses/(b.losses+1)),
    +y.win,+y.timeout,+(y.hash===b.hash),+(b.winner===y.winner),f*f,
    ...[.4,.6,.8,.95,1,1.05,1.2,1.4,1.6].map(q=>+(f<=q)),
    ...moves.map(n=>+(a===n)*(f-1)),...moves.map(n=>+(a===n)*+(y.hash===b.hash))]
}
function reward(b,y,spent){
  const cap=2*b.actions
  return +(spent+y.actions<=cap&&improves(b,y))-.035*Math.min(1,y.actions/(cap-spent))
}
export function trainSearch(rows,kind,cost=120){
  const groups=[]
  for(const won of [false,true]){
    const samples=rows.filter(t=>t.results.base.win===won).map(t=>({t,v:historyFeatures(t,kind),w:3/t.n}))
    const first=ridge(samples,cost,({t})=>pairs.map(([a,b])=>{
      const y=t.results[a],base=t.results.base,z=reward(base,y,0)
      return y.actions>=2*base.actions||improves(base,y)?z:z+reward(base,t.results[b],y.actions)
    }))
    const follow=[]
    for(const {t,w,v} of samples){
      const base=t.results.base
      for(const a of moves){
        const y=t.results[a]
        if(y.actions>=2*base.actions||improves(base,y))continue
        follow.push({w:w/3,t,a,spent:y.actions,v:[...v,...feedback(base,a,y)]})
      }
    }
    const next=Object.fromEntries(moves.map(a=>[a,ridge(follow.filter(r=>r.a!==a),cost/2,
      r=>[reward(r.t.results.base,r.t.results[a],r.spent)])[0]]))
    groups.push({first,next})
  }
  return {kind,groups}
}
export function attempt(model,t,adaptive=true){
  const b=t.results.base,cap=2*b.actions
  let x,g
  const order=model.fixed??(t.schedules?.[model.reference])
  if(!order){
    g=model.groups[+b.win];x=historyFeatures(t,model.kind)
  }
  const [a,backup]=order??pairs[maxIndex(g.first.map(w=>dot(w,x)))]
  assert.ok(a!==backup&&moves.includes(a)&&moves.includes(backup))
  const y=t.results[a],z={first:a,backup,second:null,switched:0,hit:0,spent:Math.min(cap,y.actions),tries:1}
  if(y.actions>cap)return z
  if(improves(b,y)){z.hit=1;return z}
  if(y.actions===cap)return z
  let second=backup
  if(g&&adaptive){
    const u=[...x,...feedback(b,a,y)],opts=moves.filter(k=>k!==a)
    const s=opts.map(k=>dot(g.next[k],u))
    const j=maxIndex(s)
    if(s[j]>s[opts.indexOf(backup)]+.015)second=opts[j]
  }
  z.second=second;z.tries++;z.switched=+(second!==backup)
  const v=t.results[second]
  z.spent=Math.min(cap,y.actions+v.actions)
  z.hit=+(y.actions+v.actions<=cap&&improves(b,v))
  return z
}
function liveReport(rows,key){
  const s={wins:0,gain:0,lost:0,timeout:0,changed:0,score:0}
  for(const t of rows){
    const b=t.results.base,y=t.results[t.routes[key]]
    s.wins+=+y.win;s.gain+=+(!b.win&&y.win);s.lost+=+(b.win&&!y.win)
    s.timeout+=+y.timeout;s.changed+=+(b.hash!==y.hash)
    s.score+=(gain(y)-gain(b)-.16*(b.win&&!y.win))*3/t.n
  }
  s.score=+s.score.toFixed(6)
  return s
}
function offlineReport(rows,key){
  const s={hit:0,rescue:0,polish:0,switched:0,tries:0,spent:0}
  for(const t of rows){
    const v=t.calls[key]
    for(const k of ['hit','switched','tries','spent'])s[k]+=v[k]
    s[t.results.base.win?'polish':'rescue']+=v.hit
  }
  return s
}
export function evaluate(rows){
  const collect=(k,f)=>Object.fromEntries(Object.keys(rows[0][k]).map(a=>[a,f(rows,a)]))
  return {n:rows.length,live:collect('routes',liveReport),search:collect('calls',offlineReport)}
}
export function train(rows){
  const live={},search={}
  for(const k of variants){
    live[k]=fitLive(rows,k,160)
    search[k]=trainSearch(rows,k)
  }
  return {live,search}
}
export function select(m,cal){
  const choice={}
  for(const k of variants){
    const candidates=[.015,.05,.10,.16].map(margin=>{
      const model={...m.live[k],margin}
      const scores=liveReport(cal.map(t=>({...t,routes:{selected:play(model,t.start,()=>t.draft)}})),'selected')
      return {margin,...scores}
    })
    candidates.sort((a,b)=>b.score-a.score||a.changed-b.changed)
    choice[k]={margin:candidates[0].margin,candidates}
  }
  return choice
}
export function score(m,t){
  const routes={base:'base',purse:t.purse,table:t.table,hex:t.hex}
  const calls={fixed:attempt({fixed:['caravan','guild']},t),table:attempt({reference:'table'},t),
    hex:attempt({reference:'hex'},t)}
  for(const k of variants){
    routes[k]=play({...m.live[k],margin:m.choice[k].margin},t.start,()=>t.draft)
    calls[k+'Fixed']=attempt(m.search[k],t,false)
    calls[k]=attempt(m.search[k],t)
  }
  return {i:t.i,terrain:t.terrain,n:t.n,seat:t.seat,routes,calls,results:t.results}
}
