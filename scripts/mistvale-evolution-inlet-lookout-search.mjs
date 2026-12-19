// The optimizer receives only a completed reference and the next paid
// observation on a branch. A suspended branch retains all its prior work.
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {predict} from './mistvale-evolution-inlet-lookout-value.mjs'
const clip=(v,a,b)=>Math.min(b,Math.max(a,v))
const dot=(v,w)=>v.reduce((s,x,j)=>s+x*w[j],0)
export function signal(model,p){
  const v=predict(model,p.x)
  return {prob:v,turn:p.round,spent:p.spent}
}
export function inputs(c,b,item,p){
  const {turn,spent,prob}=p,r=turn/b.rounds,t=spent/b.actions
  return [1,prob,prob*prob,+b.win,prob*(+b.win),Math.min(2,r),t,Math.min(2,t-r),
    Math.min(1,turn/24),+(turn<=10),+(turn>=20),+(prob<.12),+(prob>.65),
    c.n-3,+(c.goal==='leaders'),+(c.slots>0),+(c.fog!=='off'),item.p,item.cost,
    Math.min(b.actions/1600,2),Math.min(b.rounds/30,2),Math.min(2,b.losses/18)]
}
// For a fresh branch, first-choice ordering always comes from Shoal.
// Only positions already reached by this execution can change its priority.
function priority(mode,c,b,item,point,weights,remaining){
  const initial=item.p/(.25+item.cost)**.45
  if(!point)return initial
  if(mode==='fixed'||point.turn<7)return Infinity
  const fraction=point.spent/b.actions
  const time=Math.max(.12,item.cost-fraction)
  const rate=point.prob/(1/c.n)
  const confidence=clip((point.turn-4)/12,.22,1)
  const adjusted=item.p*(1+confidence*(clip(rate,.08,3)-1))
  let quality=adjusted,expected=time
  if(mode==='learn'&&weights){
    const x=inputs(c,b,item,point)
    quality=.3*adjusted+.7*clip(dot(x,weights[0]),.005,.98)
    expected=.3*time+.7*clip(dot(x,weights[1]),.06,2)
  }
  const fits=clip((remaining/b.actions+.25)/expected,.35,1)
  return 1.12*quality*fits/(.25+expected)**.45
}
export function search({mode,c,base,order,model,weights},open){
  const cap=2*base.actions
  if(!Number.isSafeInteger(cap)||cap<=0||new Set(order.map(t=>t.k)).size!==order.length)
    throw Error('Invalid search request')
  if(!['fixed','board','simple','learn'].includes(mode))throw Error('Unknown schedule')
  const queue=order.map(item=>({item,used:0,point:null,reader:null}))
  const log=[],best=[]
  let spent=0,champion=base
  try{
    while(spent<cap){
      let selected,high=-Infinity
      for(const q of queue){
        if(q.done||champion.win&&q.point&&q.point.turn>champion.rounds)continue
        // Keep unstarted choices in exactly the same initial order.
        const p=priority(mode,c,base,q.item,q.point,weights,cap-spent)
        if(p>high){selected=q;high=p}
        if(!q.reader)break
      }
      if(!selected)break
      const q=selected,k=q.item.k
      q.reader??=open(k)
      const {paid,point,y}=q.reader.advance(cap-spent)
      if(!Number.isSafeInteger(paid)||paid<1||paid+spent>cap)throw Error('Invalid charge')
      q.used+=paid;spent+=paid
      let event='cap'
      if(y){
        if(y.actions!==q.used||point)throw Error('Unpaid outcome')
        q.done=true
        event='done'
        if(improves(champion,y)){
          champion=y;best.push(k);event='improved'
        }
      }else if(point){
        if(point.spent!==q.used||point.round<=(q.point?.turn??0))throw Error('Invalid observation')
        q.point=mode==='fixed'?{turn:point.round}:signal(model,point)
        event=champion.win&&point.round>champion.rounds?'late':'checkpoint'
      }else if(spent!==cap)throw Error('Missing observation')
      log.push({k,paid,spent,event,point:point?q.point:null})
    }
    return {spent,best,log}
  }finally{
    for(const q of queue)q.reader?.close?.()
  }
}
// This reader has no suffix length, predicted duration or terminal probe.
export function online(generator){
  let total=0,done=false
  return {advance(limit){
    if(done)throw Error('Closed execution')
    for(let paid=1;paid<=limit;paid++){
      const step=generator.next()
      if(step.done)throw Error('Missing terminal')
      const {point,y}=step.value
      total++
      if(y){
        done=true
        if(y.actions!==total)throw Error('Bad terminal length')
        return {paid,y}
      }
      if(point)return {paid,point}
    }
    return {paid:limit}
  },close(){generator.return()}}
}
// Simulation of the same iterator with recorded, previously audited
// coordinates. The next gate or outcome is exposed only after payment.
export function recorded(points,outcome,keys){
  let used=0,j=0,done=false
  return {advance(limit){
    if(done)throw Error('Closed execution')
    const next=points[j]
    const end=Math.min(used+limit,next?.spent??Infinity,outcome.actions)
    const paid=end-used
    used=end
    if(used===outcome.actions){done=true;return {paid,y:outcome}}
    if(next?.spent===used){
      j++
      if(next.x.length!==keys.length)throw Error('Wrong feature layout')
      return {paid,point:{spent:used,round:next.round,x:Object.fromEntries(keys.map((k,i)=>[k,next.x[i]]))}}
    }
    return {paid}
  }}
}
