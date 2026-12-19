// A patch refers to a recurring disagreement between public policies.
// The exact menu indices are transient. Encode only which experts agree
// with each other and which prefer the ordinary action.
import {arms,player,elect} from './mistvale-evolution-relay-policy.mjs'
export function context({mode,role,ballots}){
  const classes=new Map([[0,0]])
  let key=mode+'/'+role+'/'
  for(const name of arms){
    const vote=ballots[name]
    if(!Number.isInteger(vote)||vote<0)throw Error('Missing vote')
    if(!classes.has(vote))classes.set(vote,classes.size)
    key+=classes.get(vote)
  }
  return key
}
export function pick(spec,event){
  const style=spec.patches[context(event)]
  if(style===undefined)return elect(spec.program,event)
  if(!arms.includes(style))throw Error('Unknown policy')
  return event.ballots[style]
}
export function decide(shared,spec,events){
  const general=player(shared,spec.program,events)
  return (kind,plans,natural=0)=>{
    general(kind,plans,natural)
    const event=events.at(-1)
    return event.choice=pick(spec,event)
  }
}
