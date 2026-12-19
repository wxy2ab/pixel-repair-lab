// This module is shared between offline fitting and the offline game.
// Only fields visible at the start of the first intervention are allowed.
import {observer,controller} from './mistvale-evolution-inlet-contact-policy.mjs'
import {encode} from './mistvale-evolution-inlet-ford-view.mjs'

const core=['round','actions','own','visible','fronts','leader','exposure','screen','healer','ranged',
  'ready','volley','againstLord','threat','boost','ratio','counter','order','distance']
export function candidates(x){
  if(!x)return []
  // The early exception is already spent if focus can fire now.
  return x.early&&x.flags[0]==='0'?['focus','paired','early']:['focus','paired']
}
export function inputs(x,z,keys){
  const v=[1,+(x.players===2),+(x.players===3),+(x.players===4),+(x.fog==='off'),+(x.fog==='all'),
    +x.early,+(x.flags[0]==='0'),...core.map(k=>x[k]),Math.log((1+x.own)/(1+x.visible)),
    x.volley/(x.ranged+1),x.exposure/(1+x.screen+x.healer),+(x.ratio>=1),+(x.leader<.65)]
  for(const k of keys)v.push(z[k])
  if(!v.every(Number.isFinite))throw Error('Incomplete observation')
  return v
}
export function normalize(v,mean,scale){
  if(v.length!==mean.length)throw Error('Feature layout mismatch')
  return v.map((x,j)=>j?Math.max(-3,Math.min(3,(x-mean[j])*scale[j])):1)
}
export function infer(head,x,z){
  const v=normalize(inputs(x,z,head.keys),head.mean,head.scale)
  const linear=head.w.map(row=>row.reduce((s,w,j)=>s+w*v[j],0))
  const forest=Array(linear.length).fill(0)
  for(let node of head.trees){
    while(node.left)node=v[node.k]<node.split?node.left:node.right
    for(let k=0;k<forest.length;k++)forest[k]+=node.y[k]/head.trees.length
  }
  return {linear,forest}
}
export function options(weights,x,z){
  const out={}
  for(const k of candidates(x))out[k]=infer(weights.models[k],x,z)
  return out
}
export function rate(v,mix){
  return v.linear.map((x,j)=>x*(1-mix)+mix*v.forest[j])
}
export function action(pred,rule){
  let arm='base',best=rule.margin
  for(const [k,p] of Object.entries(pred)){
    const [delta,loss,late]=rate(p,rule.mix)
    const score=delta-rule.care*Math.max(0,loss)-.25*Math.max(0,late)
    if(score>best){best=score;arm=k}
  }
  return arm
}
export function pick(weights,x,z){
  if(!x)return 'base'
  return action(options(weights,x,z),weights.rule)
}
export function driver(weights){
  return (M,ctx,base,record)=>{
    const see=observer(M)
    let run
    return v=>{
      if(!run){
        if(v.config.victory!=='leaders'||!M.townLimits(v).actions)return base(v)
        const contact=see(v)
        if(!contact)return base(v)
        const {x}=contact,z=encode(M,v,contact),arm=pick(weights,x,z)
        record({stage:'ford',x,z,arm,round:v.round})
        run=arm==='base'?base:controller(arm)(M,ctx,base,record)
      }
      return run(v)
    }
  }
}
