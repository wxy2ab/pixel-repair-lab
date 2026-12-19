import {launch} from './mistvale-evolution-inlet-tide-command.mjs'

export function eligible(M,v){
  const rules=v.config.stages?M.stageConfig(v.config,v.chapter):v.config
  return rules.victory==='leaders'&&M.townLimits(v).actions>0
}

// Exactly one V13.12 memory for this seat and chapter. The frozen gate
// runs before the fallback is constructed for the current activation.
export function start(M,notify,record,model){
  const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
  const ctx={fallback:base,notify}
  const select=v=>eligible(M,v)?launch(M,ctx,base,record,model,true):base
  return {select,ctx}
}
