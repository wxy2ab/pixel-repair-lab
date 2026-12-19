import {grow,routes} from './mistvale-evolution-tideline-growth.mjs'

export function exchange(M,v,prior,source){
  if(v.round!==6||prior?.kind!=='economy')return
  if(source==='caravan'?(prior.op!=='capital'||prior.type!=='citadel'):
    (prior.op!=='upgrade'||prior.type!=='hall'))return
  const s=M.v4Visible(v),E=M.economy
  const other=source==='caravan'
    ?{kind:'economy',op:'upgrade',type:'hall',index:E.plotIndex(s,'hall'),branch:1}
    :{kind:'economy',op:'capital',type:'citadel'}
  const own=E.quote(s,prior),alt=E.quote(s,other)
  const cost=own?.cost??null,alternative=alt?.cost??null
  return {prior,other,cost,alternative,action:own&&alt?other:prior,changed:!!own&&!!alt}
}

// Keep the same command driver and memory. A call to grow may emit a
// notification before returning its order, so defer that notification until
// both quotes have been checked. The next call sees the new live state.
export function order(M,ctx,base,record,source){
  if(source!=='caravan'&&source!=='early')throw new Error('Unknown source policy')
  const route=source==='caravan'?routes.caravan:{...routes.caravan,until:4}
  let used=false,notice
  const start=grow(M,{...ctx,notify:event=>{notice=event}},base,record,route)
  return live=>{
    const turn=start(live)
    return {next(v=live){
      notice=null
      const prior=turn.next(v)
      const pair=!used&&exchange(M,v,prior,source)
      if(!pair){
        if(notice)ctx.notify(notice)
        return prior
      }
      used=true
      record({stage:'exchange',source,round:v.round,...pair})
      if(pair.changed)ctx.notify({stage:'exchange',source,round:v.round,action:pair.action})
      else if(notice)ctx.notify(notice)
      return pair.action
    }}
  }
}
