// Join same-seat completed games. Never create a counterfactual by
// assuming that postponement will have no effect on a later turn.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {trials as immediate} from './mistvale-evolution-joint-student-games.mjs'
import {trials as delayed} from './mistvale-evolution-entry-games.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {repeats,dir as home} from './mistvale-evolution-entry-repeats.mjs'
import {prefix} from './mistvale-evolution-entry-suffix.mjs'

const revision=version([import.meta.url,'mistvale-evolution-entry-games.mjs',
  'mistvale-evolution-rendezvous-sight.mjs','mistvale-evolution-entry-repeats.mjs'])
export const dir=join(home,'samples',revision)
export function recoverInput(M,job,opening,model){
  const {seat,config}=job.proof.row
  const g=open(config),seen=new Set()
  let last=null,history=[]
  try{
    g.s.rng>>>=0
    for(const [i,[k,r,a]] of job.base.trace.entries()){
      assert.equal(k,g.side)
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(k===seat&&r!==last){
        const v=g.view()
        v.config.seed=0
        if(r===opening.round){
          assert.equal(i,opening.offset)
          return prefix(M,{opening},v,history,model)
        }
        history=[...history.slice(-2),sighting(M,v)]
        last=r
      }
      g.act(a)
    }
    throw Error('Missing observed opening')
  }finally{g.dispose()}
}
export function paired(a,b,root){
  const first=a.events[0],later=b.events[0]
  if(!first){
    assert.ok(!later)
    assert.equal(a.hash,root.hash)
    assert.equal(b.hash,root.hash)
    return null
  }
  if(later){
    assert.ok(later.round>first.round&&later.offset>first.offset)
    const {decided}=later
    assert.deepEqual([decided.round,decided.mode,decided.action],
      [first.round,first.proposal.mode,first.action])
    assert.equal(later.choice,2)
    assert.equal(traceHash(b.trace.slice(0,later.offset)),traceHash(root.trace.slice(0,later.offset)))
  }else assert.equal(b.hash,root.hash)
  return first
}
export function samples(index){
  const folder=join(dir,'search-'+index)
  const plan=read(join(folder,'plan.json')),rows=read(join(folder,'rows.json')),summary=read(join(folder,'summary.json'))
  assert.equal(plan.revision,revision)
  assert.equal(plan.index,index)
  assert.equal(rows.length,108)
  assert.equal(summary.hash,digest(rows))
  assert.equal(summary.plan,digest(plan))
  return {rows,summary,plan}
}
export async function collect(index,verify=false){
  assert.ok(Number.isInteger(index)&&index>=0)
  const group='search-'+index
  const a=immediate.readTrial(group,'student'),b=delayed.readTrial(group,'defer')
  const pairs=await repeats({index,verify:true})
  assert.deepEqual(a.plan.tasks,b.plan.tasks)
  const plan={index,revision,now:a.summary.hash,defer:b.summary.hash,repeats:pairs.summary}
  const folder=join(dir,group)
  const M=runtime(),restore=installKnownForts(M),{model}=loadModel()
  try{
    const rows=a.jobs.map((job,j)=>{
      const left=immediate.unpack(job),right=delayed.unpack(b.jobs[j])
      assert.deepEqual(left.row,a.rows[j]);assert.deepEqual(right.row,b.rows[j])
      const {seat,i,terrain,players,results:{control,trial}}=left.row
      assert.deepEqual(control,right.row.results.control)
      const opening=paired(left.data,right.data,job.base)
      const input=opening?recoverInput(M,job,opening,model):null
      const later=right.data.events[0]
      if(later)assert.deepEqual(later.decided.input,input)
      const repeat=pairs.rows.find(t=>t.j===j)
      const games=[[control,trial,right.row.results.trial]]
      if(repeat){
        assert.deepEqual([terrain,seat,input],[repeat.terrain,repeat.seat,repeat.input])
        for(const {stream,results} of repeat.runs){
          if(!stream)assert.deepEqual(results,games[0])
          else games.push(results)
        }
      }
      return {key:terrain,i,seat,players,j,round:opening?.round??null,mode:opening?.proposal.mode??null,
        later:later?.round??null,input,games}
    })
    const summary={hash:digest(rows),plan:digest(plan),count:rows.length,
      active:rows.filter(t=>t.input).length,deferred:rows.filter(t=>t.later).length,
      shifted:rows.filter(t=>t.games.length>1).length,
      wins:[0,1,2].map(k=>rows.filter(t=>t.games[0][k].win).length)}
    write(folder,'plan',plan,verify)
    write(folder,'rows',rows,verify)
    write(folder,'summary',summary,verify)
    console.log(JSON.stringify({index,...summary}))
    return samples(index)
  }finally{restore()}
}
if(import.meta.main){
  const {values:o}=parseArgs({options:{index:{type:'string'},verify:{type:'boolean'}}})
  for(const i of (o.index??'0,1,2').split(',').map(Number))await collect(i,o.verify)
}
