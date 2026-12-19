// The original duty driver stays intact. Only change the order of the
// forecast hypotheses. Scores, turn estimates and all other fields travel
// with their original zone. No game identity or outcome enters this module.
import {compileFunction} from 'node:vm'
import {firstDuty} from './mistvale-evolution-duty-first.mjs'
import {watch} from './mistvale-evolution-rendezvous-screen.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {frontDesign,frontPredict} from './mistvale-evolution-rendezvous-front.mjs'
import {allowed} from './mistvale-evolution-fork-push.mjs'
import {roster} from './mistvale-evolution-duty-roster.mjs'
import {linePlan} from './mistvale-evolution-duty-line.mjs'
import {followLine,lineStrike} from './mistvale-evolution-duty-support.mjs'

export function prioritize(prediction,mode){
  if(mode!=='second'&&mode!=='third')throw Error('Expected second or third')
  const index=mode==='second'?1:2
  const {zones}=prediction
  if(zones.length<=index)return prediction
  return {...prediction,zones:[zones[index],...zones.slice(0,index),...zones.slice(index+1)]}
}

const bind=compileFunction("'use strict';return ("+firstDuty.toString()+")",
  ['watch','sighting','frontDesign','frontPredict','allowed','roster','linePlan','followLine','lineStrike'])
function variant(mode){
  const predict=(model,design)=>prioritize(frontPredict(model,design),mode)
  return bind(watch,sighting,frontDesign,predict,allowed,roster,linePlan,followLine,lineStrike)
}
const second=variant('second'),third=variant('third')
export function detour(M,ctx,model,mode,decide){
  if(mode!=='second'&&mode!=='third')throw Error('Expected second or third')
  return (mode==='second'?second:third)(M,ctx,model,'first',decide)
}
