// Optional policies must be installed in the same order as the portable
// HTML. The original policy, initiative and limit already load in that order.
import assert from 'node:assert/strict'
import {M} from './mistvale-v13-auto-search.mjs'
import {policyModules} from './mistvale-v13-auto-export.mjs'
import './mistvale-evolution-limit.mjs'
import {installHorizon} from './mistvale-evolution-horizon.mjs'
import {installField} from './mistvale-evolution-field.mjs'
import {installScreen} from './mistvale-evolution-screen.mjs'
import {installAcademy} from './mistvale-evolution-academy.mjs'
import {installPosition} from './mistvale-evolution-position.mjs'
import {installScout} from './mistvale-evolution-scout.mjs'

const optional={horizon:installHorizon,field:installField,screen:installScreen,
  academy:installAcademy,position:installPosition,scout:installScout}
const order=['policy','initiative','limit',...Object.keys(optional)]
export const runtimeFiles=['mistvale-v13-auto-export.mjs',
  ...['runtime',...Object.keys(optional)].map(n=>'mistvale-evolution-'+n+'.mjs')]
export function validatePlayer(weights){
  const names=policyModules(weights)
  assert.deepEqual(names,order.filter(k=>names.includes(k)),'Missing or misordered Node controller')
  return weights
}
export function identity(weights){
  validatePlayer(weights)
  const {schema,stage,note,...policy}=weights
  // The stage counter and documentation never affect a decision.
  return policy
}
const installed=new WeakSet()
export function runtime(engine=M){
  if(!installed.has(engine)){
    for(const install of Object.values(optional))install(engine)
    installed.add(engine)
  }
  return engine
}
