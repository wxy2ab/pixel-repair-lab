// Per-seat failures only. Exclude previously seen command sequences,
// even if an experiment gave them a new tactical label.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
const base=join(root,'training/mistvale/evolution')
const folders=['inlet-retry/index/dfb39e0665ea2071a7e70323f525ad8f9cbcb73e489b3979a2c2a7c9f46f7dfa','inlet-block/early/6d24e07a63e76617cce16ddc503e3d337859df0ae2beba67c07b7c2d8983119f','inlet-beam/3b2b8cc636fee4e27f66e0dd894b0ebdb8117f3781bb6456000c1e4a6a2dbc68','inlet-volley/5a45003760d9bbb516e399d9a5fa08346aea93efaebb030ec630aab9e0062376','inlet-march/02fa2e7a8ae4b5eb701ba61b87681b3e626232ad39785e023b392977bcc1c06c','inlet-combine/d5d6b11a8e537e7547339716889c260ebd918fdcb84827fd4bf9a486cd05f38f']
const book='inlet/book/9a3980835db57bea4ac740f0f7e56faadd6da59b1b61afe5f9c11003a3ab4668'
const count=(xs,f)=>xs.filter(f).length
export function detail(t,attempts){
  const xs=attempts.filter(a=>!a.duplicate)
  assert.ok(xs.length&&attempts.every(a=>a.i===t.i&&a.seat===t.seat&&!a.result.win&&a.result.hash===a.report.hash))
  assert.equal(xs.length,new Set(xs.map(a=>a.result.hash)).size)
  const reports=xs.map(a=>a.report)
  const maximum=Math.max(...reports.map(r=>r.kills))
  const reached=reports.filter(r=>r.kills===t.players-2)
  const shots=reached.flatMap(r=>r.own.slice(1+r.own.findLastIndex(e=>e.removed)))
  const low=shots.length?Math.min(...shots.map(e=>e.left)):null
  return {map:t.i,seat:t.seat,players:t.players,fog:t.fog,attempts:attempts.length,distinct:xs.length,
    lordLost:count(reports,r=>!!r.removed),attackedBySix:count(reports,r=>r.early&&r.early<=6),
    neverFired:count(reports,r=>!r.hit),maxKills:maximum,atLeastOneKill:count(reports,r=>r.kills>0),
    allButOne:reached.length,attacksAfterThat:shots.length,lowestRemainingHP:low,
    longestSurvival:Math.max(...reports.map(r=>r.alive))}
}
export function diagnose(verify=false){
  const read=folder=>{
    const dir=join(base,folder),rows=get(dir,'rows'),s=get(dir,'summary'),hash=digest(rows)
    assert.equal(hash,s.hash??s.rows)
    assert.equal(digest(get(dir,'plan')),s.key)
    return {folder,hash,rows}
  }
  const sources=folders.map(read),ledger=read(book)
  const plan={sources:[ledger,...sources].map(({folder,hash})=>({folder,hash})),revision:version([import.meta.url])}
  const key=digest(plan),dir=join(base,'inlet/problems',key)
  const rows=ledger.rows.filter(t=>!t.won.length).map(t=>detail(t,sources.flatMap(s=>{
    const group=s.rows.filter(a=>a.i===t.i&&a.seat===t.seat)
    assert.equal(group.length,1)
    return group[0].paid
  })))
  const sum=k=>rows.reduce((n,t)=>n+t[k],0),header=Object.keys(rows[0])
  const csv=[header,...rows.map(t=>header.map(k=>t[k]??''))]
  write(dir,'plan',plan,verify)
  const summary={key,hash:digest(rows),seats:rows.length,attempts:sum('attempts'),distinct:sum('distinct'),
    lordLost:sum('lordLost'),neverFired:sum('neverFired'),killed:sum('atLeastOneKill'),
    noKills:count(rows,t=>!t.maxKills),reached:count(rows,t=>t.players>2&&t.allButOne),
    csv:table(dir,'pending',csv,verify)}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  return summary
}
if(import.meta.main)console.log(JSON.stringify(diagnose(process.argv.includes('--verify'))))
