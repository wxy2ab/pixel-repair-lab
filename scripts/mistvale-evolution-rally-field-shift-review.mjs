// Retrospective only. Replay stored commands to measure actual exchanges.
// No player is asked for a new command and no outcomes feed the policy.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {previous,setup} from './mistvale-evolution-rally-field-shift-games.mjs'

export function interval(M,job,trace,n,turn,tracked){
  const {seat,config}=job.proof.row,g=open(config),seen=new Set()
  const hits=[]
  let before
  try{
    for(const [i,[k,r,a]] of trace.entries()){
      if(k===seat&&r>turn)break
      assert.equal(k,g.side)
      assert.equal(r,g.s.round)
      if(!seen.has(k)){
        const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)
      }
      if(i===n)before=g.result().losses.slice()
      const examine=i>=n&&k===seat&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')
      const hp=id=>g.s.units.find(u=>u.id===id)?.hp??0
      const actor=examine?hp(a.id):null,enemy=examine?hp(a.target):null
      g.act(a)
      if(examine){
        const after=hp(a.target),left=hp(a.id)
        hits.push({i,id:a.id,target:a.target,dealt:enemy-after,taken:actor-left,killed:!after,lost:!left,
          pair:tracked.some(t=>t.id===a.id&&t.target===a.target)})
      }
    }
    const losses=g.result().losses[seat]-before[seat]
    return {lost:losses,kills:hits.filter(t=>t.killed).length,attacks:hits.length,hits:hits.filter(t=>t.pair)}
  }finally{g.dispose()}
}

export function review(){
  const db=setup({locked:true}),{dir}=db,prior=load(previous),M=runtime()
  const rows=read(join(dir,'rows.json')),summary=read(join(dir,'summary.json'))
  assert.equal(summary.hash,digest(rows))
  const records=rows.map(r=>{
    const job=db.jobs.find(t=>t.id===r.id)
    const parent=prior.attempts.find(t=>t.id===r.id&&t.link===r.parent)
    let source=job.base
    if(parent){
      const record=packed(join(root,parent.file))
      const p=parent.index===undefined?record:record.results[parent.index]
      assert.equal(digest([parent.key,p.data,p.log]),r.parent)
      source=p.data
    }else assert.equal(job.base.hash,r.parent)
    const {data,log}=packed(join(dir,r.arm,r.id+'.json.gz'))
    assert.equal(digest([r.key,data,log]),r.link)
    const n=r.prefix.n
    assert.deepEqual(data.trace.slice(0,n),source.trace.slice(0,n))
    const indices=log.flatMap((e,i)=>e.stage==='shift-hit'?[n+i]:[])
    const tracked=indices.map(i=>data.trace[i][2])
    const before=interval(M,job,source.trace,n,r.start,tracked)
    const after=interval(M,job,data.trace,n,r.start,tracked)
    const direct=after.hits.filter(t=>indices.includes(t.i))
    assert.equal(direct.length,tracked.length)
    return {id:r.id,turn:r.start,before,after,direct,rank:r.rank}
  })
  const hits=records.flatMap(r=>r.direct)
  const sum=(a,fn)=>a.reduce((v,t)=>v+fn(t),0)
  const counts={attacks:hits.length,already:sum(records,r=>r.before.hits.length),
    dealt:sum(hits,t=>t.dealt),taken:sum(hits,t=>t.taken),
    targetsLost:sum(hits,t=>Number(t.killed)),actorsLost:sum(hits,t=>Number(t.lost))}
  for(const k of ['before','after']){
    counts[k]={attacks:sum(records,r=>r[k].attacks),kills:sum(records,r=>r[k].kills),lost:sum(records,r=>r[k].lost)}
  }
  write(dir,'review',{source:summary.hash,records,counts},existsSync(join(dir,'review.json')))
  return counts
}
if(import.meta.main)console.log(JSON.stringify(review()))
