// Small count tables learned only from complete map panels. Coordinates,
// map identifiers, hidden units and final state are not inputs to choose().
import {arms,player} from './mistvale-evolution-inlet-contact-policy.mjs'

export const score=y=>Number(y.win)-.2*Number(y.timeout)
export const strict=(b,y)=>y.win&&(!b.win||y.rounds<=b.rounds&&y.losses<=b.losses&&
  (y.rounds<b.rounds||y.losses<b.losses))
const sum=(a,f)=>a.reduce((n,t)=>n+f(t),0)
const mean=(a,f)=>sum(a,f)/Math.max(1,a.length)
const clip=(x,a,b)=>Math.max(a,Math.min(b,x))
const fixed=x=>Math.round(x*1e6)/1e6

// A common prior, then partially pooled observations in public contexts.
// The first level describes the active controllers. The remaining terms
// can distinguish a useful shot from an exposed or unsupported volley.
export function terms(x){
  const rush=x.exposure>=4?'swarm':x.exposure>0?'risk':'clear'
  const force=x.own>1.5*x.visible?'more':x.visible>1.5*x.own?'less':'even'
  return [
    'available/'+x.flags,
    'timing/'+x.players+'/'+x.early,
    'sight/'+x.fog+'/'+Math.min(2,x.fronts),
    'balance/'+force+'/'+Number(x.ranged*2>=x.own),
    'guard/'+rush+'/'+Number(x.screen+x.healer>0),
    'opportunity/'+(x.ready>=2?'lord':x.threat?'threat':x.boost?'boost':x.ratio>=1?'finish':'other'),
    'wound/'+Number(x.leader<.65)+'/'+Number(x.counter>=8),
    'economy/'+Number(x.actions===1)+'/'+Number(x.order>0)
  ]
}
function add(table,x,y,weight){
  for(const name of ['all',...terms(x)]){
    const t=table[name]??={n:0,s:0,q:0}
    t.n+=weight
    t.s+=weight*y
    t.q+=weight*y*y
  }
}
function predict(table,x){
  const t=table.all??{n:0,s:0,q:0}
  const raw=t.s/(t.n+8)
  const local=terms(x).map(k=>table[k]).filter(Boolean)
  const correction=mean(local,h=>(h.s-raw*h.n)/(h.n+6))
  const risk=Math.sqrt(Math.max(0,t.q-t.s*t.s/Math.max(1,t.n))+1)/(t.n+8)
  return {value:fixed(raw+correction),risk:fixed(risk),n:t.n}
}
export function empty(){
  return {maps:0,seats:0,contacts:0,arms:Object.fromEntries(arms.map(k=>[k,{live:{},failed:{},won:{}}]))}
}
export function update(model,rows){
  if(![2,3,4].includes(rows.length)||rows.some((t,i)=>t.seat!==i||t.i!==rows[0].i))
    throw Error('Expected one complete map in seat order')
  const w=3/rows.length
  for(const t of rows){
    const b=t.results.base
    if(!t.contact){
      if(arms.some(a=>t.results[a].hash!==b.hash))throw Error('Unexpected change before a contact')
      continue
    }
    const {x}=t.contact
    if(x.players!==rows.length)throw Error('Seat count mismatch')
    model.contacts++
    for(const a of arms){
      const y=t.results[a],h=model.arms[a]
      add(h.live,x,score(y)-score(b),w)
      // Only the offline searcher can see whether the original was won.
      const credit=Number(strict(b,y))-.08*Number(b.hash===y.hash)-.03*Number(y.timeout)
      add(b.win?h.won:h.failed,x,credit,w)
    }
  }
  model.maps++
  model.seats+=rows.length
  return model
}
export function choose(model,x,caution=.5){
  if(!x)return 'base'
  let best='base',value=0
  for(const a of arms){
    const y=predict(model.arms[a].live,x)
    const v=y.value-caution*y.risk
    if(v>value){best=a;value=v}
  }
  return best
}
export function deploy(model,caution=.5){
  return player(x=>choose(model,x,caution))
}
export function retry(model,x,won,ordinal){
  if(!x)return 'focus'
  // Early can never diverge from focus if focus acts immediately or the
  // turn has reached the ordinary opening. Break unlearned ties by rotation.
  const routes=x.early&&x.flags[0]==='0'?arms:arms.slice(0,2)
  const basket=routes.map((a,j)=>{
    const p=predict(model.arms[a][won?'won':'failed'],x)
    return {a,score:clip(p.value,-1,1),tie:(j+routes.length-ordinal%routes.length)%routes.length}
  })
  return basket.sort((a,b)=>b.score-a.score||a.tie-b.tie)[0].a
}
