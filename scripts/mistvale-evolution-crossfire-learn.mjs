// Only public post-shot comparisons are model inputs. Do not expose
// seat, scenario identity, random stream, results or retry state at play.
import {observe} from './mistvale-evolution-pivot-learn.mjs'

const clamp=v=>Math.max(-1,Math.min(1,v))
export function vector(p,players){
  const {base,unit:u,hunt:h}=p
  if(!base.length||!(players>=2&&players<=4))throw Error('Expected a public response')
  const q=base[0],gap=q.value-(base[1]?.value??0)
  const x=[1,players-3,(p.round-12)/9,(u.hp-23)/20,(u.reach-2)/2,+(u.type==='leader'),
    (base.length-3)/5,(q.value-16)/16,gap/16,q.kill,+(q.physical&&!q.screened),
    (q.damage-u.hp)/30,new Set(base.map(t=>t.side)).size-1,
    h?1:0,h?.kill??0,(h?.loss??0)*4,+(h?.attack.target===q.id),+(!!h?.move),
    ((h?.value??0)-15)/20,(h?.benefit??0)/14,+(!!p.cover)].map(clamp)
  if(!x.every(Number.isFinite))throw Error('Nonfinite feature')
  return x
}
export function guardrail(p){
  return p.hunt?.benefit>0?'hunt':'base'
}
const dot=(w,x)=>w.reduce((s,t,j)=>s+t*x[j],0)
function value(net,k,x){
  const w=net[k]?.w
  if(!w)return 0
  if(w.length!==x.length)throw Error('Wrong model width')
  const result=dot(w,x)
  if(!Number.isFinite(result))throw Error('Bad weight')
  return result
}
export function play(net,p,players){
  if(!p?.hunt)return 'base'
  const x=vector(p,players)
  // Without evidence prefer an intervention only if it reduces the
  // strongest expected reply, after covering its own opportunity cost.
  const limit=guardrail(p)==='hunt'?-.015:.04
  return value(net,'delta',x)>limit?'hunt':'base'
}
export function forecast(net,p,players){
  if(!p)return {choice:'base',retry:null}
  const x=vector(p,players)
  const choice=play(net,p,players)
  const priority=k=>{
    const win=Math.max(.01,Math.min(.99,.2+value(net,'win/'+k,x)))
    const cost=Math.exp(clamp(value(net,'cost/'+k,x)))
    return win/Math.sqrt(cost)
  }
  const arms=['hunt','pass','cover'].filter(k=>k==='pass'||p[k])
  const retry=arms.sort((a,b)=>priority(b)-priority(a))[0]
  return {choice,retry}
}
export function train(model,rows){
  const net=structuredClone(model)
  for(const t of rows){
    const p=t.point?.proposal
    if(!p)continue
    const x=vector(p,t.players),r=t.results
    if(typeof r.base.win!=='boolean')throw Error('Missing original result')
    for(const k of ['hunt','pass','cover']){
      if(k!=='pass'&&!p[k])continue
      const a=r[k]
      if(typeof a?.win!=='boolean'||!Number.isSafeInteger(a.actions)||a.actions<=0)
        throw Error('Missing branch')
      if(k==='hunt')observe(net,'delta',x,Number(a.win)-Number(r.base.win))
      if(!r.base.win){
        observe(net,'win/'+k,x,Number(a.win)-.2)
        observe(net,'cost/'+k,x,Math.log(a.actions/1500))
      }
    }
  }
  return net
}
export function player(net){
  return net.delta?{delta:{w:[...net.delta.w]}}:{}
}
