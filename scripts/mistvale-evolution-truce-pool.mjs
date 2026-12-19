// The scheduler sees one completed incumbent per seat. Only the simulator
// below the scheduling boundary may inspect a charge or an improvement.
// Allocation and strategy choice are redone after every paid completion.
const fields=['town','contact','danger','fronts','attack','formation','reply','guard','duration','losses','commit','reserve','exposure']
function relevant(x,history){
  const out=[]
  for(const h of history){
    if(x.won!==h.won)continue
    const sameTown=x.scene.town===h.scene.town,sameCount=x.players===h.players
    let same=0
    for(const k of fields)if(x.scene[k]===h.scene[k])same++
    const weight=(sameTown?1:.35)*(sameCount?1:.5)*(.4+1.6*(same/fields.length)**2)
    const scale=Math.max(.55,Math.min(1.75,Math.sqrt(x.base/h.base)))
    out.push({weight,scale,trials:h.trials})
  }
  return out
}
export function priority(x,history,used){
  const sample=relevant(x,history),attempts=used.map(t=>t.name)
  const scores=[]
  for(const name of x.names){
    if(attempts.includes(name))continue
    let hits=0,n=0,cost=0,survival=0,gains=0,repeated=0
    for(const {weight:w,scale,trials} of sample){
      const a=trials[name]
      if(!a)continue
      n+=w
      cost+=w*a.cost*scale
      hits+=w*Number(a.hit)
      const seen=attempts.map(b=>trials[b])
      if(seen.some(t=>!t||t.hit))continue
      survival+=w
      gains+=w*Number(a.hit)
      repeated+=w*Number(!a.path||seen.some(t=>a.path===t.path))
    }
    // Shrink sparse conditional observations toward the marginal rate.
    const prior=(hits+6*(x.won?.13:.15))/(n+6)
    const success=(gains+6*prior)/(survival+6)
    const repeat=(repeated+1)/(survival+6)
    const paid=(cost+3*x.base)/(n+3)
    const score=success*(1-.45*repeat)/Math.pow(paid,.75)
    scores.push({name,success,repeat,paid,score})
  }
  return scores.sort((a,b)=>b.score-a.score)
}
export function visible(row){
  const {scene,players,base,won,trials}=row
  return {scene,players,base,won,names:Object.keys(trials)}
}
export function schedule(scenes,history,limit,{depth=4,pooled=true,fixed=null},play){
  if(!Number.isSafeInteger(limit)||limit<1||!Number.isInteger(depth)||depth<1)throw Error('Bad budget')
  const seats=scenes.map((x,id)=>({id,x,used:[],partial:null,winner:null}))
  let remaining=limit
  function rank(s){
    if(s.winner||s.used.length>=depth){s.bid=null;return}
    if(!fixed)s.bid=priority(s.x,history,s.used)[0]??null
    else{
      const name=fixed.find(a=>s.x.names.includes(a)&&!s.used.some(t=>t.name===a))
      s.bid=name?{name,score:1}:null
    }
  }
  for(const s of seats)rank(s)
  while(remaining>0){
    let best=null,score=-Infinity
    for(const s of seats){
      if(!s.bid)continue
      const value=pooled?s.bid.score/(1+.15*s.used.length):-s.used.length
      if(value>score){best=s;score=value}
    }
    if(!best)break
    const {name}=best.bid
    const paid=play(best.id,name,remaining)
    if(!paid){best.partial={name,cost:remaining};remaining=0;break}
    if(!Number.isInteger(paid.cost)||paid.cost<=0||paid.cost>remaining||typeof paid.hit!=='boolean')
      throw Error('Unpaid completion')
    remaining-=paid.cost
    best.used.push({...best.bid,...paid})
    if(paid.hit)best.winner=name
    rank(best)
  }
  let hits=0,duplicate=0,complete=0,partial=0,attempted=0
  for(const t of seats){
    const routes=new Set([0])
    for(const s of t.used){
      if(routes.has(s.path))duplicate++
      routes.add(s.path)
    }
    complete+=t.used.length
    hits+=Number(!!t.winner)
    attempted+=Number(t.used.length>0)
    partial+=Number(!!t.partial)
  }
  return {seats:seats.map(({id,used,partial,winner})=>({id,used,partial,winner})),
    totals:{seats:seats.length,attempted,hits,limit,spent:limit-remaining,complete,partial,duplicate}}
}
