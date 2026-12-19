// Same rule features, three observation windows. Opening and contact
// versions use exactly the same 249 fields and hyperparameters.
import {inputs,candidates} from './mistvale-evolution-inlet-ford-policy.mjs'
import {estimate} from './mistvale-evolution-inlet-harbor-pair-policy.mjs'
export function vector(x,fields,keys){
  const v=inputs(x,null,[])
  for(const k of keys)v.push(fields[k])
  if(!v.every(Number.isFinite))throw Error('Bad contact features')
  return v
}
export function forecast(model,x,fields){
  if(!x)return []
  const v=vector(x,fields,model.keys)
  const [p,q]=estimate(model.base,v)
  const out=[{arm:'base',win:p,timeout:q,save:0,loss:0}]
  for(const arm of candidates(x)){
    const [fail,pass]=model.arms[arm].map(t=>estimate(t,v))
    const save=(1-p)*fail[0],loss=p*pass[0]
    out.push({arm,save,loss,win:p+save-loss,timeout:(1-p)*fail[1]+p*pass[1],
      dead:fail[2],improve:pass[2],cost:[fail[3],pass[3]]})
  }
  return out
}
export function choose(pred,threshold=.035){
  if(!pred.length)return 'base'
  const score=t=>t.win-.25*t.timeout
  let best=score(pred[0])+threshold,k='base'
  for(const t of pred.slice(1)){
    const n=score(t)
    if(n>best){best=n;k=t.arm}
  }
  return k
}
// A prior outcome is a feature of the replay job only.
export function order(pred,won){
  const score=t=>(won?t.improve:t.dead)/(.22+t.cost[+won])**.55
  return pred.slice(1).sort((a,b)=>score(b)-score(a)).map(t=>t.arm)
}
