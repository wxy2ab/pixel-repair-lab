// Switch only the ranking and public travel hypotheses of the archived
// player. Its alert, opponent prior, command budget and handoff are fixed.
import {compileFunction} from 'node:vm'
import {firstDuty} from './mistvale-evolution-duty-first.mjs'
import {watch} from './mistvale-evolution-rendezvous-screen.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {frontDesign,frontPredict} from './mistvale-evolution-rendezvous-front.mjs'
import {allowed} from './mistvale-evolution-fork-push.mjs'
import {roster} from './mistvale-evolution-duty-roster.mjs'
import {linePlan} from './mistvale-evolution-duty-line.mjs'
import {followLine,lineStrike} from './mistvale-evolution-duty-support.mjs'
import {marchDesign} from './mistvale-evolution-march-field.mjs'

export function prepare(history,seat){
  return {history,seat,base:frontDesign(history,seat)}
}
export function rerank(model,{history,seat,base}){
  const original=frontPredict(model,base)
  if(original.chance<.5||original.zones[0].step<2)return original
  return frontPredict({...model,location:model.march},marchDesign(history,seat,base))
}

const bind=compileFunction("'use strict';return ("+firstDuty.toString()+")",
  ['watch','sighting','frontDesign','frontPredict','allowed','roster','linePlan','followLine','lineStrike'])
export const march=bind(watch,sighting,prepare,rerank,allowed,roster,linePlan,followLine,lineStrike)
