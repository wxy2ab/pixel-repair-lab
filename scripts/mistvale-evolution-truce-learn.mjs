// The public player uses only its current commitment point. The offline
// optimizer knows its own completed incumbent, including how it ended.
import {observe} from './mistvale-evolution-pivot-learn.mjs'
import {better} from './mistvale-evolution-sequence-learn.mjs'
export const modes=['base','shield','wait']

export function features(p){
  const {elixir,tailwind,skyhorn,potion}=p.stored
  const cap=x=>Math.max(-1,Math.min(1,x))
  const open=Number(p.cap===0),crowded=Number(p.players===4)
  const close=Number(p.others>0),exposed=Number(p.cover===0)
  const late=(p.round-10)/10
  const x=[1,2*crowded-1,2*open-1,Number(p.cap===1),+p.fog,Number(p.visible<2),
    late,(p.support-3)/4,(p.army-10)/9,p.ready/4,(p.cover-1)/2,p.evade/45,
    1-p.ratio,p.others/2,p.threat,p.attackers/2,p.kill,p.loss,
    (p.gold-20)/40,p.spent?0:p.points/3,(p.away-6)/10,
    (elixir+tailwind)/2,skyhorn,potion,open*crowded,open*exposed,close*exposed,
    (+p.fog)*open,exposed*late].map(cap)
  if(!x.every(Number.isFinite))throw Error('Bad public features')
  return x
}
export function score(head,x){
  if(!head)return 0
  if(head.w.length!==x.length||!head.w.every(Number.isFinite))throw Error('Bad coefficient vector')
  return head.w.reduce((sum,v,i)=>sum+v*x[i],0)
}
export function select(player,p){
  const x=features(p)
  let choice='base',best=.025
  for(const k of ['shield','wait']){
    const v=score(player[k],x)
    if(v>best){best=v;choice=k}
  }
  return choice
}
export function portable(model){
  const player={}
  for(const k of ['shield','wait']){
    const h=model['play/'+k]
    if(h)player[k]={w:[...h.w]}
  }
  return player
}
function retryVector(x,initial){
  return [...x,+initial.timeout,Math.min(1,initial.losses/Math.max(1,initial.rounds)),
    Math.min(1,initial.actions/3000)]
}
export function train(model,rows){
  const next=structuredClone(model)
  for(const {point,results:r} of rows){
    if(!point)continue
    const x=features(point.proposal)
    for(const k of modes){
      if(typeof r[k]?.win!=='boolean'||!r[k].hash||!Number.isInteger(r[k].actions)||r[k].actions<=0)
        throw Error('Expected all measured outcomes')
      if(k!=='base')observe(next,'play/'+k,x,Number(r[k].win)-Number(r.base.win))
    }
    // Learn both directions of each switch. Score only distinct improved
    // completions as positive, and keep the real price of no-op trials.
    for(const a of modes)for(const b of modes){
      if(a===b)continue
      const key=(r[a].win?'refine':'recover')+'/'+a+'/'+b
      const z=retryVector(x,r[a])
      observe(next,key+'/gain',z,Number(better(r[a],r[b]))-.14)
      observe(next,key+'/change',z,Number(r[a].hash!==r[b].hash)-.5)
      observe(next,key+'/cost',z,Math.log(r[b].actions/r[a].actions))
    }
  }
  return next
}
export function order(model,p,from,initial){
  const z=retryVector(features(p),initial)
  return modes.filter(b=>b!==from).map(name=>{
    const key=(initial.win?'refine':'recover')+'/'+from+'/'+name
    const chance=Math.min(1,Math.max(.01,.14+score(model[key+'/gain'],z)))
    const changed=Math.max(.01,Math.min(1,.5+score(model[key+'/change'],z)))
    const cost=initial.actions*Math.exp(Math.max(-1,Math.min(1,score(model[key+'/cost'],z))))
    return {name,chance,changed,cost,value:chance*(.6+.4*changed)/Math.sqrt(cost)}
  }).sort((a,b)=>b.value-a.value)
}
