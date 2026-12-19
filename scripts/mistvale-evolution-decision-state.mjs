// Shared by offline replay and the live, single-pass player.
import {measure} from './mistvale-evolution-race-view.mjs'
import {detail} from './mistvale-evolution-race-detail.mjs'
import {economy} from './mistvale-evolution-race-economy.mjs'

export function state(M,live){
  const x={...measure(M,live),...detail(M,live),...economy(M,live)}
  if(!Object.values(x).every(Number.isFinite))throw Error('Invalid decision observation')
  return x
}
