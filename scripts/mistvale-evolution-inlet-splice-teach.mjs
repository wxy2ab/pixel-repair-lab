// Produce a stand-alone public student from a frozen SEARCH prefix and
// a contiguous count of *completed* extra seats. No in-progress trial,
// partial suffix or multi-intervention result is a single-action label.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {action} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {get,save,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {read,initial} from './mistvale-evolution-inlet-ladder-source.mjs'
import {root as lab} from './mistvale-evolution-inlet-splice-lab.mjs'
import {fit,choose,sample} from './mistvale-evolution-inlet-splice-learn.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-splice-teach.mjs')].sort())
export const root=join(home,'splice-teach',revision)
function observed(model,rows){
  const stats={seats:rows.length,unchanged:0,unobserved:0,matched:0,saved:0,lost:0}
  for(const {c,r,samples} of rows){
    const p=choose(model,c,r.events)
    if(!p){stats.unchanged++;continue}
    const hit=samples.find(t=>t.offset===p.offset&&t.k===p.k)
    if(!hit){stats.unobserved++;continue}
    stats.matched++;stats.saved+=+(hit.delta===1);stats.lost+=+(hit.delta===-1)
  }
  return stats
}
export async function checkpoint(n=2,verify=false,maps=48){
  assert.ok(Number.isSafeInteger(n)&&n>=0&&Number.isSafeInteger(maps)&&maps>0&&maps%6===0)
  const plan=get(lab,'plan')
  eq([plan.split,plan.size],['search',6])
  const data=[],bySeat=new Map(),seen=new Set()
  let prev=initial(),count=0
  for(let j=0;j<maps;j++){
    const s=read(j,prev),{m}=s
    assert.ok(!seen.has(m.terrain));seen.add(m.terrain)
    prev=s.source
    for(const r of s.rows){
      const samples=r.trials.map(t=>sample(m.config,r,t,t.y))
      const row={c:m.config,m,r,samples,ref:s.ref}
      data.push(row);bySeat.set(m.i+'/'+r.seat,row);count+=samples.length
    }
  }
  const prior=fit(data),extra=[]
  let remaining=n
  for(let j=0;remaining&&j<maps;j+=6){
    const dir=join(lab,'block-'+j),block=get(dir,'ticket')
    eq(block.first,j)
    for(const [i,job] of block.jobs){
      if(!remaining)break
      const seat=job.seat,f=join(dir,i+'-'+seat),ticket=get(f,'ticket')
      assert.ok(existsSync(join(f,'row.json')),'Missing completed seat '+i+'/'+seat)
      const row=get(f,'row'),src=bySeat.get(i+'/'+seat)
      eq([ticket.chain,ticket.job,ticket.m,row.key,row.b,row.i,row.seat],
        [digest(block),job,src.m,digest(ticket),job.b,i,seat])
      const note={i,seat,key:row.key,hash:digest(row),used:0}
      extra.push(note);remaining--
      if(job.plan.length)continue
      eq([job.link,job.b],[src.ref.link,src.r.b])
      for(const t of row.attempts){
        if(!t.y)continue
        const q=verified(f,row.key,src.m,seat,t.arm),e=t.pick.edit
        const event=src.r.events.find(x=>x.offset===e.offset)
        eq([q.link,q.receipt.repairs,terminal(q.one.data,seat),action(event,e.k)],
          [t.link,0,t.y,e.action])
        verifyPrefix(src.ref.one.data,q.one.data,seat,e,e.action)
        assert.ok(!src.samples.some(z=>z.k===e.k&&z.offset===e.offset))
        src.samples.push(sample(src.c,src.r,e,t.y));note.used++
      }
    }
  }
  eq(remaining,0)
  const model=fit(data)
  const labels=data.map(({m,r,samples})=>({i:m.i,seat:r.seat,samples}))
  const receipt={revision,split:'search',maps,source:prev,lab:digest(plan),extra,count,
    additional:extra.reduce((s,t)=>s+t.used,0),labels:digest(labels),prior:digest(prior),model:digest(model),
    before:observed(prior,data),after:observed(model,data)}
  const key=digest(receipt),dir=join(root,key)
  save(dir,'labels',labels,verify);save(dir,'baseline',prior,verify);save(dir,'student',model,verify)
  save(dir,'receipt',receipt,verify)
  return {model,prior,key,dir,receipt}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]
  assert.ok(['--run','--verify'].includes(mode))
  const t=await checkpoint(Number(process.argv[3]??2),mode==='--verify')
  console.log(t.dir,JSON.stringify(t.receipt))
}
