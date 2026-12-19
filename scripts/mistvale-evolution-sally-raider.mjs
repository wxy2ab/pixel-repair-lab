// Standard controller adapter, with an independent fallback per game.
import {command,modes} from './mistvale-evolution-sally-chance.mjs'

export function sally(M,ctx,spec,record=()=>{}){
  return command(M,ctx,spec,record,modes.raider)
}
