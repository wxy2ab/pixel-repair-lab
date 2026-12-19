// Test whether the last intervention in a winning pair would have worked
// on its own. Timing, action kind, name, actor and exact target must match.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {digest,read,save,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {packed,root,environment,version} from './mistvale-evolution-jobs.mjs'
import {session} from './mistvale-evolution-kernel.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {confirm} from './mistvale-evolution-confirm.mjs'

export function locate(nodes,p){
  const matches=[]
  for(const [at,n] of nodes.entries()){
    if(n.kind!==p.kind||n.round!==p.round)continue
    for(const [choice,a] of n.options.entries()){
      if(a.name===p.a.name&&isDeepStrictEqual(a.action,p.a.action))
        matches.push({at,choice,kind:n.kind,natural:choice===n.natural})
    }
  }
  if(matches.length!==1)return {status:matches.length?'ambiguous':'unavailable'}
  return {status:matches[0].natural?'already-natural':'available',match:matches[0]}
}
function ablate(row,pool,points){
  const game=open(row.config)
  try{
    const sim=session(game,row,pool),base=sim.run(null),[early,late]=points
    assert.deepEqual(base.outcome,row.root)
    const node=base.nodes[early.at]
    assert.equal(node.kind,early.kind)
    assert.equal(node.round,early.round)
    assert.equal(digest(node.options[early.choice]),digest(early.a))
    const first=sim.run(base,early)
    assert.equal(traceHash(first.trace),first.outcome.hash)
    const {status,match}=locate(base.nodes,late)
    const last=status==='available'?sim.run(base,match):base
    assert.equal(traceHash(last.trace),last.outcome.hash)
    const simple=[]
    if(first.outcome.win)simple.push(early)
    if(last.outcome.win)simple.push(match)
    for(const t of simple)confirm(row,pool,[t],t===early?first.outcome:last.outcome)
    const type=simple.length?'one-suffices':status==='available'?'both-singles-lost':status
    return {i:row.i,edits:points.map(p=>[p.round,p.kind,p.a.name]),status,type,
      first:first.outcome,last:last.outcome,lastMatch:match??null,
      actions:base.cost.actions+first.cost.actions+(last===base?0:last.cost.actions)}
  }finally{game.dispose()}
}
export function combinations(verify=false){
  const dir=join(root,'training/mistvale/evolution'),id='river-4-12'
  const proof=join(dir,'confirm',id)
  const book=read(join(proof,'summary.json')),manifest=read(join(proof,'config.json'))
  assert.equal(digest(manifest),book.key)
  const config=read(join(dir,'ceiling',id,'config.json'))
  assert.equal(digest(config),manifest.archive)
  const source=digest([environment(),config.source,version([import.meta.url,'mistvale-evolution-confirm.mjs'])])
  const cases=[]
  installRankCache(M)
  for(const t of book.records.filter(r=>r.mode==='beam'&&r.edits>1)){
    const {replay}=packed(join(proof,'games',t.i+'-beam.json.gz'))
    assert.equal(digest(replay),t.hash)
    assert.equal(replay.points.length,2)
    const {row}=packed(join(stagePath(join(dir,'river'),4),'search',t.i+'.json.gz'))
    assert.equal(digest(row),config.jobs.find(j=>j.i===row.i).origin)
    const result=ablate(row,config.pool,replay.points)
    cases.push(result)
    console.log(t.i,result.type)
  }
  const counts={}
  for(const item of cases)counts[item.type]=(counts[item.type]??0)+1
  const report={source,proof:digest(book),maps:cases.length,counts,cases}
  const file=join(dir,'combinations',id+'.json')
  if(verify||existsSync(file))assert.equal(digest(read(file)),digest(report))
  else save(file,report)
  return counts
}
if(import.meta.main)console.log(combinations(process.argv.includes('--verify')))
