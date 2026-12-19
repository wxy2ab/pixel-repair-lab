// Called inside Grid's protected per-seat, per-chapter decision boundary.
// Keep only the opening economy while waiting, never a board or an engine.
import {read} from './mistvale-evolution-inlet-hex-input.mjs'
import {opening,recruit,scores} from './mistvale-evolution-inlet-hex-net.mjs'

// The frozen commit chooser never consults Purse. Fail closed on mode drift.
export function decide(model,window,view){
  if(model.choice.mode!=='commit')throw Error('Unexpected Hex policy')
  if(window==='invest')return opening(model.choice,scores(model.start,view))
  if(window==='enlist')return recruit(model.choice,scores(model.draft,view))
  throw Error('Unknown Hex window')
}
export function launch(M,ctx,base,record,make,model,observe=read){
  let driver=base,initial=true,invest=null
  function select(window,view,round){
    const arm=decide(model,window,view)
    record({stage:'routing',window,arm,round})
    if(arm!=='base'&&arm!=='wait')driver=make(arm)(M,ctx,base,record)
    return arm
  }
  return v=>{
    if(initial){
      initial=false
      if(v.round===1){
        const first=observe(M,v)
        if(select('invest',first,1)==='wait')invest=first.invest
      }
    }else if(invest&&v.round>=5){
      const openingEconomy=invest
      invest=null
      if(v.round===5)select('enlist',observe(M,v,openingEconomy),5)
    }
    return driver(v)
  }
}
