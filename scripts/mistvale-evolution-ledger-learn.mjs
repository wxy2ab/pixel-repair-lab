// One recursive ridge model for matched win differences; a second for
// choosing a paid alternative to the live player's actual completion.
import {observe} from './mistvale-evolution-pivot-learn.mjs'
import {better} from './mistvale-evolution-sequence-learn.mjs'
import {ledgerVector,advise,rate} from './mistvale-evolution-ledger-policy.mjs'
import {names} from './mistvale-evolution-ledger-play.mjs'

export function portable(net){
  const player={}
  for(const k of names){
    const h=net['live/'+k]
    if(h&&h.n>=12)player[k]={w:[...h.w],minimum:.025+.25/Math.sqrt(h.n)}
  }
  return player
}
const arms=p=>['base',...names.filter(k=>p.choices[k])]
function features(p,from,to,r){
  return [...ledgerVector(p,to==='base'?from:to),+r.timeout,
    Math.min(1,r.actions/2400),Math.min(1,r.losses/r.rounds)]
}
export function update(net,rows){
  const next=structuredClone(net)
  for(const {point,results} of rows){
    if(!point)continue
    const p=point.proposal,labels=arms(p)
    for(const k of labels){
      const r=results[k]
      if(typeof r?.win!=='boolean'||!r.hash||!(r.rounds>0&&Number.isSafeInteger(r.actions)&&r.actions>0))
        throw Error('Incomplete economic outcomes')
      if(k!=='base')observe(next,'live/'+k,ledgerVector(p,k),Number(r.win)-Number(results.base.win))
    }
    for(const a of labels)for(const b of labels){
      if(a===b)continue
      const r=results[a],trial=results[b],tag=(r.win?'polish':'recover')+'/'+a+'/'+b
      const x=features(p,a,b,r)
      observe(next,tag+'/improve',x,+better(r,trial)-.15)
      observe(next,tag+'/repeat',x,+(trial.hash===r.hash)-.1)
      observe(next,tag+'/price',x,Math.log(trial.actions/r.actions))
    }
  }
  return next
}
export function ranking(net,p,from,incumbent){
  if(!p)return []
  const {gains}=advise(portable(net),p)
  return arms(p).filter(k=>k!==from).map(name=>{
    const tag=(incumbent.win?'polish':'recover')+'/'+from+'/'+name
    const x=features(p,from,name,incumbent)
    const get=field=>net[tag+'/'+field]
    const value=field=>get(field)?rate(get(field).w,x):0
    const n=get('improve')?.n??0
    const incremental=incumbent.win?0:(gains[name]??0)-(gains[from]??0)
    const prob=Math.max(.01,Math.min(.99,.15+value('improve')+.35*incremental*12/(12+n)))
    const cost=incumbent.actions*Math.exp(Math.max(-1,Math.min(1,value('price'))))
    const repeat=Math.max(0,Math.min(1,.1+value('repeat')))
    const score=(prob+.12/Math.sqrt(n+1))*(1-.5*repeat)/Math.sqrt(cost)
    return {name,n,prob,cost,repeat,score}
  }).sort((a,b)=>b.score-a.score)
}
