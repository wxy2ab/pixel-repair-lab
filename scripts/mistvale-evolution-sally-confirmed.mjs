// Matched ablation. All unseen approaches are handled by the original
// controller, retaining its scouting, heading and spending decisions.
import {command as drive,modes as prior} from './mistvale-evolution-sally-chance.mjs'
export const modes={confirmed:{...prior.raider,blind:0}}
export function command(M,ctx,spec,record,mode){
  return drive(M,ctx,spec,record,mode)
}
export function sally(M,ctx,spec,record=()=>{}){
  return command(M,ctx,spec,record,modes.confirmed)
}
