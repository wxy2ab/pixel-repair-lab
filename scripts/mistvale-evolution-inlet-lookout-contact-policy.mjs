// First possible intervention only. No completed game is an input.
import {observer,controller} from './mistvale-evolution-inlet-contact-policy.mjs'
import {candidates,inputs} from './mistvale-evolution-inlet-ford-policy.mjs'
import {estimate} from './mistvale-evolution-inlet-harbor-pair-policy.mjs'
import {predict} from './mistvale-evolution-inlet-lookout-value.mjs'
import {gates,observe,trajectory} from './mistvale-evolution-inlet-lookout-state.mjs'

export function pointAt(points,offset,keys){
  if(offset===null)return null
  if(!Number.isSafeInteger(offset)||offset<0)throw Error('Invalid intervention offset')
  let last=null,previous=-1
  for(const p of points){
    const j=p.spent===undefined?p.offset:p.spent-1
    if(!Number.isSafeInteger(j)||j<=previous)throw Error('Invalid observation order')
    if(j>offset)break
    previous=j
    last=p
  }
  if(!last)return null
  let x=last.x
  if(Array.isArray(x)){
    if(x.length!==keys.length)throw Error('Unexpected board layout')
    x=Object.fromEntries(keys.map((k,j)=>[k,x[j]]))
  }
  if(last.round!==undefined&&x.round!==last.round)throw Error('Observation round mismatch')
  return {offset:previous,x}
}

export const core=x=>inputs(x,null,[])
export function forecast(model,board,x,seen){
  if(!x||!seen)return null
  if(!gates.includes(seen.round)||seen.round>x.round||seen.players!==x.players)
    throw Error('Unavailable observation')
  const v=core(x)
  const p={core:estimate(model.base,v)[0],lookout:predict(board,seen)}
  const arms=candidates(x).map(k=>{
    const [save,late]=estimate(model[k].lost,v)
    const [drop,timeout]=estimate(model[k].won,v)
    return {k,save,drop,late,timeout}
  })
  return {p,arms}
}

// Keep the estimates of rescue after a loss and damage to a win
// identical between policies. Only the continuation probability changes.
export function decide(pred,version,margin){
  if(!pred)return 'base'
  const p=pred.p[version]
  if(!Number.isFinite(p)||p<0||p>1||!Number.isFinite(margin))throw Error('Invalid probability or margin')
  let best=margin,name='base'
  for(const a of pred.arms){
    const risk=p*a.drop
    const gain=(1-p)*a.save
    const late=p*a.timeout+(1-p)*a.late
    const value=gain-1.1*risk-.25*late
    if(value>best){name=a.k;best=value}
  }
  return name
}

export function driver(model,board,margin){
  return (M,ctx,base,record)=>{
    const see=observer(M),update=trajectory()
    let seen=null,active=null
    return v=>{
      if(active)return active(v)
      if(v.config.victory!=='leaders'||!M.townLimits(v).actions)return base(v)
      if(gates.includes(v.round)&&seen?.round!==v.round)seen=update(observe(M,v))
      const contact=see(v)
      if(!contact)return base(v)
      const pred=forecast(model,board,contact.x,seen)
      const arm=decide(pred,'lookout',margin)
      record({stage:'lookout-contact',round:v.round,point:seen?.round??null,p:pred?.p.lookout??null,arm})
      active=arm==='base'?base:controller(arm)(M,ctx,base,record)
      return active(v)
    }
  }
}
