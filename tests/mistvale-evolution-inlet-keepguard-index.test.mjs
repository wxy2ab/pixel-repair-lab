import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {root as prior} from '../scripts/mistvale-evolution-inlet-ground-relay-index.mjs'
import {build,parent,readSnapshot,replay,branch} from '../scripts/mistvale-evolution-inlet-keepguard-index.mjs'

const key='dd1f22ab5ae789a59bdeaa722123055daceb7573e4d337e252181493068636e5'
const {records,summary,samples,rescues,signals}=readSnapshot(key)
const eq=assert.deepEqual
test('rebuild the fixed SEARCH archive and preserve the previous attempts byte for byte',()=>{
  eq(build(key),summary)
  eq(summary.stats,{attempts:118,unique:72,wins:5,unresolved:0})
  eq(summary.seats.map(t=>[t.i,t.seat,t.attempts,t.unique,t.wins,t.frontier]),
    [[432009,1,34,18,2,1],[7599,0,36,29,1,1],[7875,1,17,13,1,1],[432006,1,31,12,1,1]])
  const old=get(join(prior,parent),'records')
  for(const [i,r] of records.entries())
    eq(digest(r.attempts.slice(0,old[i].attempts.length)),digest(old[i].attempts))
})
test('each replay including aliases has a checked terminal label and one weight per seat and trace',()=>{
  const unique=new Map(samples.map(t=>[t.id,t]))
  eq(unique.size,72)
  for(const r of records){
    const seen=new Set()
    for(const t of r.attempts){
      const id=digest([r.map.terrain,r.seat,t.hash]),entry=unique.get(id)
      eq(t.weight,+!seen.has(id))
      eq(entry.label,terminal(replay(r,t.link).data,r.seat))
      if(t.weight)eq(t.link,entry.link)
      seen.add(id)
    }
    eq(seen.size,r.traces.length)
  }
})
test('verify the three added winners against their old losses, including the matched bridge control',()=>{
  eq(rescues.map(t=>[t.i,t.arm,t.offset]),[[7599,'stock-2',108],[7875,'sortie-1',72],[432006,'escort-1',54]])
  const lookup=new Map(signals.map(t=>[t.id,t]))
  for(const t of rescues){
    const r=records.find(z=>z.i===t.i&&z.seat===t.seat)
    const child=r.attempts.find(z=>z.link===t.link)
    eq([t.control.arm,t.control.label.win,t.label.win,child.recomputed],['team-1',false,true,true])
    const now=replay(r,t.link).data.trace
    for(const pair of [child,t.matched].filter(Boolean)){
      const was=replay(r,pair.control).data.trace
      const {proof,diff}=branch(t.seat,was,now)
      eq([proof,diff],[pair.proof,pair.diff])
      const frame=lookup.get(pair.fork??t.fork)
      eq([frame.prefix,frame.offset],[proof.prefix,diff.offset])
      assert.notEqual(proof.was,proof.now)
    }
  }
  eq(rescues[0].matched.diff.offset,145)
})
