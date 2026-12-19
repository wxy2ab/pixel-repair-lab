// Reconstruct each selected matched pair with the actual engine. Hidden
// army totals here are after-action labels only. They never go to a driver.
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-detach-hard-salvo.mjs'
import {run} from './mistvale-evolution-detach-hard-transfer.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-detach-hard-transfer.mjs',
  'mistvale-evolution-detach-hard-survey.mjs','mistvale-evolution-detach-hard-planner.mjs'])
export function cycle(M,job,data,start){
  const {seat,config}=job.proof.row,g=open(config),seen=new Set(),remnant=new Map()
  const count=config.races.length,phases=[],attacks=[],falls=[]
  const armies=()=>Array.from({length:count},(_,i)=>{
    const side=(i-g.side+count)%count
    const units=g.s.units.filter(u=>u.side===side&&u.hp>0&&!u.guard)
    return {seat:i,n:units.length,hp:units.reduce((n,t)=>n+t.hp,0),
      chief:units.find(u=>u.type==='leader')?.hp??0,losses:g.result().losses[i]}
  })
  const local=()=>{const v=g.view();v.config.seed=0;const s=M.v4Visible(v)
    return s.units.filter(u=>u.side>0&&u.hp>0&&!u.guard&&(!s.fog||M.explored(s,u))).length}
  let round
  try{
    for(const [offset,[k,r,a]]of data.trace.entries()){
      assert.equal(g.side,k);assert.equal(g.s.round,r)
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(!g.s.units.some(u=>!u.side&&u.type==='leader')&&remnant.get(k)!==r){
        g.remnantTurns[k]++;remnant.set(k,r)
      }
      if(r>=start&&k===seat&&round!==r){
        phases.push({r,offset,before:armies(),visible:local()})
        round=r
      }
      const target=r>=start&&a.kind==='attack'&&g.s.units.find(t=>t.id===a.target&&t.type==='leader')
      const hit=target&&{r,offset,seat:k,id:a.id,target:target.id,defender:(target.side+k)%count,hp:target.hp}
      g.act(a)
      if(hit){
        hit.after=g.s.units.find(t=>t.id===hit.target)?.hp??0
        if(k===seat)attacks.push(hit)
        if(!hit.after)falls.push({...hit,army:armies()})
      }
      if(r>=start&&k===seat&&(data.trace[offset+1]?.[0]!==seat||data.trace[offset+1]?.[1]!==r)){
        phases.at(-1).after=armies()
      }
    }
    assert.deepEqual(g.result(),data.result)
  }finally{g.dispose()}
  return {phases,attacks,falls}
}
export function report(verify=false){
  const {db,all,rows,summary}=run({verify:true})
  const plan={revision,source:summary}
  const key=digest(plan),dir=join(home,'transfer-replay',key),parents=new Set(),table=[]
  write(dir,'plan',plan,verify)
  const M=runtime(),undo=installKnownForts(M)
  try{
    for(const [i,t]of all.entries()){
      const {job,task}=t,{start,id}=task,{seat}=job.proof.row
      const parent=db.roots[id],trial=packed(t.file)
      assert.equal(trial.link,rows[i].link)
      const split=rows[i].split
      assert.ok(split&&split.offset>=task.prefix.n)
      assert.deepEqual(parent.data.trace.slice(0,split.offset),trial.data.trace.slice(0,split.offset))
      const list=parents.has(id)?[]:[['parent',parent]]
      parents.add(id)
      list.push([task.arm,trial])
      for(const [arm,{link,data}] of list){
        const path=id+'-'+arm
        const result=cycle(M,job,data,start)
        const proof={id,arm,link,seat,start,...result,outcome:data.result}
        write(dir,path,proof,verify)
        const {actual}=arm==='parent'?parent:rows[i]
        const row={id,arm,seat,start,hash:digest(proof),first:arm==='parent'?null:split.offset,
          projectedShots:arm==='parent'?[]:trial.log.map(t=>t.total).filter(Boolean),
          residual:result.attacks.filter(t=>t.r===start).map(t=>t.after),
          fell:result.falls.map(h=>[h.defender,h.r]),out:actual.out,rank:actual.rank,
          losses:data.result.losses[seat],winner:data.result.winner}
        table.push(row)
        console.log(id,arm,row.first,row.residual,row.fell,row.out,row.losses)
      }
    }
  }finally{undo()}
  const index={key,hash:digest(table),trials:summary.n,distinct:summary.unique,won:summary.wins}
  write(dir,'rows',table,verify);write(dir,'summary',index,verify)
  assert.equal(read(join(dir,'summary.json')).hash,index.hash)
  console.log(JSON.stringify(index))
  return {table,index}
}
if(import.meta.main)report(process.argv.includes('--verify'))
