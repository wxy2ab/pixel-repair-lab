import {driver as visible,enabled} from './mistvale-evolution-harbor-clear.mjs'
import {driver as prior} from './mistvale-evolution-harbor-driver.mjs'
export {enabled}
export function driver(M,ctx,config,record){
  const base=prior(M,ctx,config,record),attack=visible(M,ctx,config,record)
  return live=>enabled(live.config)?attack(live):base(live)
}
