// One intervention turn at most. Same frozen policy and first round,
// including the handoff within that turn. This is a post hoc ablation.
import {experiment} from './mistvale-evolution-duty-trial.mjs'
import {player,unseen} from './mistvale-evolution-joint-student-games.mjs'
import {isMainThread} from 'node:worker_threads'

export function once(M,ctx,model){
  let began=false
  const controller=player(M,{...ctx,notify:event=>{began=true;ctx.notify(event)}},model)
  return live=>began?ctx.fallback(live):controller(live)
}
export const trials=experiment(new URL(import.meta.url),['joint-brain','joint-student-games',
  'joint-fit','joint-search','joint-orders','joint-policy'],['once'],once)
if(import.meta.main&&isMainThread){
  const i=process.argv.indexOf('--group')
  if(i<0||process.argv[i+1]!=='dev-19')throw Error('Select the same dev-19 panel')
  unseen('dev-19')
  await trials.cli()
}
