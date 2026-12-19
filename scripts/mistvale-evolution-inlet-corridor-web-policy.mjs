// Draft only. The engine supplies a fresh driver per physical seat and chapter.
import {look} from './mistvale-evolution-inlet-grid-view.mjs'
import {inspect} from './mistvale-evolution-inlet-pivot-view.mjs'
import {relations} from './mistvale-evolution-inlet-bastion-field.mjs'
import {choose,encode} from './mistvale-evolution-inlet-bastion-choices.mjs'

export function decide(model,x){
  if(!x?.invest||!x.enlist||model.kind==='matrix'&&!x.field)return 'base'
  return choose(model.draft,encode(model.kind,x,x),model.margin)
}
export function launch(M,ctx,base,record,make,model){
  let driver=base,first=true,settled=false,invest
  return v=>{
    if(first){
      first=false
      if(v.round===1)invest=look(M,v,'invest')
    }
    if(!settled&&v.round>=5){
      settled=true
      if(invest&&v.round===5){
        const q=inspect(M,v)
        const {victory:rule,race}=v.config.stages?M.stageConfig(v.config,v.chapter):v.config
        const x={rule,race,invest,enlist:q?{x:q.x,stats:q.stats}:null,
          field:q&&model.kind==='matrix'?relations(M,v):null}
        const arm=decide(model,x)
        record({stage:'routing',window:'enlist',arm,round:v.round,x})
        if(arm!=='base')driver=make(arm)(M,ctx,base,record)
      }
    }
    return driver(v)
  }
}
