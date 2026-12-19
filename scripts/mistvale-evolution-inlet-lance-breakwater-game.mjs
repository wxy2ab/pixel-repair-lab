// New field tactics are evaluated against the same V13.12 opponents
// as the parent. Never change any opponent or the random start.
import assert from 'node:assert/strict'
import {statfsSync} from 'node:fs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {route} from './mistvale-evolution-inlet-lance-breakwater-policy.mjs'
import {loadParent} from './mistvale-evolution-inlet-lance-breakwater-source.mjs'

const eq=assert.deepEqual
export function validateTrial(r,original,one){
  const {seat,prefix,offset}=r,{data:d}=one
  const off=divergence(original,d,seat)
  eq([d.repairs,d.trace[offset]?.slice(0,2),digest(d.trace.slice(0,offset))],[[],[seat,5],prefix])
  for(const t of one.orders[seat])eq(d.trace[t.offset],[seat,t.round,t.action])
  const events=one.orders[seat].filter(e=>['command/breakwater','command/lance'].includes(e.stage))
  const first=events[0]??null
  if(first)assert.ok(first.round>=5&&first.offset>=offset)
  if(off!==null)assert.ok(first&&off>=first.offset,'Changed before tactical action')
  const y=terminal(d,seat)
  if(off===null)eq(y,r.b)
  return {y,off,first,count:events.length}
}
export function trial(rt,r,arm,dir,key,verify,again){
  const disk=statfsSync(dir)
  assert.ok(verify||disk.bavail*disk.bsize>=5*1024**3)
  const {m,ref}=loadParent(r)
  const standard=actor(domain(m.config),r.arm,{})
  const {one,link,receipt}=runOne(rt.M,rt.mask,m,r.seat,arm,dir,key,route(standard,arm),verify,again)
  eq(receipt.repairs,0)
  return {link,original:ref.link,...validateTrial(r,ref.one.data,one)}
}
