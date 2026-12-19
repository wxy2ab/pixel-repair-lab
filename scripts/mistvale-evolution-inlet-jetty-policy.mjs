// Browser-safe. Only the current seat's public setup and board at R1
// are inputs. Replay-only schedules, game outcomes and seeds are absent.
import {estimate,inputs} from './mistvale-evolution-inlet-harbor-pair-policy.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'

export function evaluate(model,c,x,m){
  if(!model||!x||!m)return []
  const scores=estimate(model.tree,inputs(model.names,c,x,m))
  return model.arms.map((k,j)=>{
    const [save,drop,late,sooner]=scores.slice(4*j,4*j+4)
    return {k,save,drop,late,sooner,edge:save-drop-.35*(late-sooner)}
  })
}
export function prefer(arms,incumbent,margin,risk){
  let best=margin,k=incumbent
  for(const q of arms){
    const v=q.edge-risk*q.drop
    if(v>best){best=v;k=q.k}
  }
  return k
}
export function routes(model,prior,c,x,m){
  const shoal=pick(prior,c),pred=evaluate(model?.head,c,x,m)
  const active=prefer(pred,shoal,.015,.03)
  const cautious=prefer(pred,shoal,.06,.2)
  const r={base:'base',shoal,active,cautious}
  r.auto=r[model?.player??'shoal']
  if(!r.auto)throw Error('Missing controller')
  return r
}
