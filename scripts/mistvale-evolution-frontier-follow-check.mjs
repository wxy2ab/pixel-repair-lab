// What happened between the proposed shield order and the next turn?
// Record only actual attacks. A missing attack does not prove deterrence.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {run} from './mistvale-evolution-frontier-follow-games.mjs'
import {screening} from './mistvale-evolution-frontier-screen.mjs'
const revision=version([import.meta.url,'mistvale-evolution-frontier-follow-games.mjs',
  'mistvale-evolution-frontier-screen.mjs','mistvale-v138-ffa.mjs'])
export function evaluate(M,job,data){
  const {config,seat}=job.proof.row,g=open(config),{s}=g,seen=new Set(),moves=new Map()
  let orphan=false,prior=null,active=[]
  const orders=new Map(data.events.map(e=>[e.offset,e])),records=[]
  const byId=id=>s.units.find(t=>t.id===id&&t.hp>0)
  try{
    for(const [offset,[k,round,a]] of data.trace.entries()){
      assert.equal(k,g.side)
      assert.equal(round,s.round)
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(!orphan&&!s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true
        g.remnantTurns[k]++
      }
      if(k===seat&&k!==prior){
        active=[]
        moves.clear()
      }
      if(k===seat&&a.kind==='move')moves.set(a.id,offset)
      if(k!==seat&&a.kind==='attack'&&active.length){
        for(const t of active){
          if(a.target===t.guard)t.onGuard++
          if(!t.targets.includes(a.target))continue
          const x=screening(M,s,a,moves)
          const expected=t.lines.some(r=>r.target===x.target&&r.foe===x.actor)
          t.received.push({offset,expected,intercepted:x.guard.includes(t.guard),...x})
        }
      }
      g.act(a)
      const e=orders.get(offset)
      if(e){
        assert.deepEqual(a,e.action)
        const targets=[...new Set(e.lines.map(t=>t.target))],guard=byId(a.id)
        assert.ok(guard&&targets.every(id=>moves.has(id)&&moves.get(id)<offset&&M.distance(guard,byId(id))===1))
        const record={id:job.id,round,offset,guard:a.id,targets,lines:e.lines,received:[],onGuard:0,held:false}
        records.push(record)
        active.push(record)
      }
      if(k===seat&&k!==g.side){
        for(const t of active)t.held=t.targets.every(id=>byId(t.guard)&&byId(id)&&M.distance(byId(t.guard),byId(id))===1)
      }
      if(a.kind==='end'||k!==g.side)orphan=false
      prior=k
    }
    assert.deepEqual(g.result(),data.result)
    assert.equal(records.length,data.events.length)
    return records
  }finally{g.dispose()}
}
export async function report(verify=false){
  const db=await run({verify:true}),M=runtime(),undo=installKnownForts(M)
  try{
    const rows=db.all.flatMap(t=>{
      const {data}=packed(t.file)
      return data?evaluate(M,t.job,data):[]
    })
    const shots=rows.flatMap(t=>t.received)
    const summary={revision,parent:db.parent,hash:digest(rows),orders:rows.length,held:rows.filter(t=>t.held).length,
      targets:rows.reduce((n,t)=>n+t.targets.length,0),lines:rows.reduce((n,t)=>n+t.lines.length,0),
      guardAttacks:rows.reduce((s,t)=>s+t.onGuard,0),attacks:shots.length,physical:shots.filter(t=>t.physical).length,
      predicted:shots.filter(t=>t.expected&&t.physical).length,screened:shots.filter(t=>t.intercepted).length,
      expectedScreen:shots.filter(t=>t.expected&&t.intercepted).length,
      eventsWithCover:rows.filter(t=>t.received.some(r=>r.intercepted)).length}
    const key=digest(summary),dir=join(root,'training/mistvale/evolution/frontier-follow-check',key)
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({key,summary}))
  }finally{undo()}
}
if(import.meta.main)await report(process.argv.includes('--verify'))
