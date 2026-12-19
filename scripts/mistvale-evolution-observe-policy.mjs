// Embedded verbatim into the experimental offline player. The vote locks
// once, at the first disagreement. Thereafter follow that whole controller.
// Only the incoming observed board and public menu enter the classifier.
export function decide(M,model,primary,getLive,space,budget,selector,observe){
  const {version,terms,margin}=model.gate
  if(version!==2||!terms||!Number.isFinite(margin))throw Error('Invalid observation model')
  let follow
  return (kind,plans,natural=0)=>{
    if(follow===false)return natural
    const choice=primary(kind,plans,natural)
    if(follow===true||choice===natural)return choice
    let legacy
    selector({gate:{version:1,weights:{},margin:0}},()=>choice,t=>{legacy=t.vector})(kind,plans,natural)
    const v=getLive()
    const x={...legacy}
    for(const [group,fields] of [['space',space(M,v)],['budget',budget(M,v)]]){
      for(const [field,value] of Object.entries(fields)){
        if(!Number.isFinite(value))throw Error('Invalid observed field '+group+'/'+field)
        x[group+'/'+field]=value
      }
    }
    let score=0
    for(const [key,[center,scale,weight]] of Object.entries(terms)){
      const z=((x[key]??0)-center)*scale
      score+=Math.max(-3,Math.min(3,z))*weight
    }
    if(!Number.isFinite(score))throw Error('Non-finite observation score')
    follow=score>margin
    observe?.({kind,x,score,use:follow})
    return follow?choice:natural
  }
}
