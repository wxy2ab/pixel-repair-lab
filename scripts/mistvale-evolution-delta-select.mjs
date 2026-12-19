// This file is also used verbatim, without the exports, by the offline build.
// Round 4 chooses the width of the advance. Alternatives of equal width
// have identical orders until round 5. Never switch to an unwarmed base.
export function basis(x,prev){
  const d=x.players===2?1:0,m=x.players===4?1:0
  const budget=Math.max(-2,Math.min(2,x.margin/60)),exposed=x.nearest<4?1:0
  const fast=+(x.doses<=1),protectedFront=+(x.guards>0)
  const short=x.group>1?1:0
  return {
    duel:d,quad:m,fog:x.fog,city:x.city,health:x.health,army:x.army,ranged:x.ranged,
    guards:x.guards,healer:x.heal,armor:x.armor,exposed,danger:x.danger,others:x.others,
    fronts:x.axes,nearest:Math.min(x.nearest,25),enemyCover:x.enemyCover,enemyHp:x.enemyHp,
    money:x.money,budget,horn:x.horn,dew:x.dew,secondWave:+(x.double>=0),
    speed:x.speed,flight:x.flight,power:x.power,reach:x.reach,visible:x.visible,ready:x.ready,
    gap:x.gap,doses:x.doses,second:Math.min(5,x.second),separation:Math.min(12,x.separation),
    doubleThreat:short,fast,edge:x.power/Math.max(15,x.enemyHp),outrun:x.gap-x.nearest,
    quickDuel:d*fast,quickMulti:m*fast,richDuel:d*budget,richMulti:m*budget,
    shield:exposed*protectedFront,lines:m*x.axes,
    closing:prev?prev.nearest-x.nearest:0,reinforced:prev?x.group-prev.group:0,
    gain:prev?x.money-prev.money:0,progress:prev?prev.doses-x.doses:0,
    surprise:prev?x.danger+x.others-prev.danger-prev.others:0
  }
}
export function deltaValues(head,x){
  const y=head.bias.slice()
  if(head.coef)for(let i=0;i<head.keys.length;i++){
    const v=Math.max(-3,Math.min(3,(x[head.keys[i]]-head.means[i])*head.scale[i]))
    for(let j=0;j<y.length;j++)y[j]+=v*head.coef[i][j]
  }
  if(head.groups)for(let j=0;j<y.length;j++)y[j]+=head.groups[x.duel?2:x.quad?4:3][j]
  return y
}
export function makeSelect(model){
  let chosen,initial
  return x=>{
    if(!initial){
      initial=x
      chosen='base'
      let best=model.floor
      const values=deltaValues(model.start,basis(x))
      for(let j=0;j<values.length;j++)if(values[j]>best){
        best=values[j]
        chosen=model.start.arms[j]
      }
    }else if(initial.round===4&&x.round===5&&model.continue&&chosen!=='base'){
      const head=model.continue.find(h=>h.arms.includes(chosen))
      const values=deltaValues(head,basis(x,initial))
      let best=values[head.arms.indexOf(chosen)]+model.threshold
      for(let j=0;j<values.length;j++)if(values[j]>best){
        best=values[j]
        chosen=head.arms[j]
      }
    }
    return chosen
  }
}
