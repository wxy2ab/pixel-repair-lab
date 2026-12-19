import {grow,routes} from './mistvale-evolution-tideline-growth.mjs'
import {release} from './mistvale-evolution-tideline-gate.mjs'
import {plans} from './mistvale-evolution-tideline-draft.mjs'

export function fork(M,ctx,base,record,arm){
  if(arm!=='guild'&&arm!=='line')throw new Error('Unknown conversion plan')
  const opening=grow(M,ctx,base,record,{...routes.caravan,until:4})
  const next=release(M,ctx,base,record,plans[arm])
  return live=>live.round<5?opening(live):next(live)
}
