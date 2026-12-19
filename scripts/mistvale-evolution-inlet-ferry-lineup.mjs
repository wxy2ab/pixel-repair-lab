import {gates,actions as main,execute as initial} from './mistvale-evolution-inlet-ferry-actors.mjs'
import {horse} from './mistvale-evolution-inlet-ferry-raid-horse.mjs'
import {policy} from './mistvale-evolution-inlet-ferry-formation.mjs'
export {gates}
// Start is the commitment round. Deployment can be delayed until a later
// turn. Its delay is a preset number, not a prediction from future data.
export const extra=[
  {name:'release7',start:4,depart:5,go:7},
  {name:'release8',start:4,depart:5,go:8},
  {name:'castle6',start:6,depart:6},
  {name:'castle7',start:6,depart:7}
]
export const actions=main.concat(extra)
export function execute(q){
  if(!q.depart)return initial(q)
  if(q.go)return horse({start:q.depart,min:3,go:q.go,width:0})
  return policy({arm:'castle',start:q.depart})
}
