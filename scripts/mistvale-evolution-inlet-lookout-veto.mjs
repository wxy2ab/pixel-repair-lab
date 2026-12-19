// A veto over a previously trained recommendation. Reprice the proposed
// intervention only. Never import historical labels into live decisions.
import {decide} from './mistvale-evolution-inlet-lookout-contact-policy.mjs'
const limit=n=>Math.max(0,Math.min(1,n))
const dot=(v,w)=>v.reduce((n,x,j)=>n+w[j]*x,0)
export function inputs(pred,n,lag,margin){
  const k=decide(pred,'lookout',margin)
  if(k==='base')return null
  const arm=pred.arms.find(t=>t.k===k),{lookout:p,core}=pred.p
  const agreement=decide(pred,'core',margin)===k
  const v=[1,n-3,+agreement,+!agreement,+!!lag,Math.min(lag,5)/5,
    +(k==='paired'),+(k==='early'),core,p,3*(core-p),arm.save,arm.drop]
  if(!v.every(Number.isFinite))throw Error('Invalid veto input')
  return {k,arm,v,p}
}
export function check(model,pred,n,lag){
  const q=inputs(pred,n,lag,model.margin)
  if(!q)return {k:'base'}
  const {arm,v}=q
  const p=limit(q.p+dot(v,model.base))
  const save=limit(arm.save+dot(v,model.save)),drop=limit(arm.drop+dot(v,model.drop))
  const late=p*arm.timeout+(1-p)*arm.late
  const gain=(1-p)*save-1.1*p*drop-.25*late
  return {k:gain>model.margin?q.k:'base',proposed:q.k,p,save,drop,gain}
}
