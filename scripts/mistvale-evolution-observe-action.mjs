// This head predicts the effect of a *single* real purchase or formation
// change, compared with leaving all commands to the original player. It
// cannot observe the original result or whether a later offer will arise.
import {space} from './mistvale-evolution-observe-space.mjs'
import {budget} from './mistvale-evolution-observe-budget.mjs'
import {attributes} from './mistvale-evolution-fork-learn.mjs'
import {predict} from './mistvale-evolution-observe-learn.mjs'

export function pickAction(M,gate,point,live){
  if(gate.version!==3||!Number.isFinite(gate.margin))throw Error('Invalid action predictor')
  const x={bias:1}
  for(const [key,fn] of [['space',space],['budget',budget]]){
    for(const [field,value] of Object.entries(fn(M,live))){
      if(!Number.isFinite(value))throw Error('Bad public observation '+field)
      x[key+'/'+field]=value
    }
  }
  let arm=null,top=gate.margin
  for(const name of Object.keys(point.options)){
    const flags=Object.fromEntries(attributes(point,name).map(f=>['local/'+f,.5]))
    const score=predict(gate.heads[name],{...x,...flags})
    if(!Number.isFinite(score))throw Error('Invalid action forecast')
    if(score>top){arm=name;top=score}
  }
  return arm
}
