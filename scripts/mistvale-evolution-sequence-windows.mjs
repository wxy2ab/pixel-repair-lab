// Training-only local search on an actual archived encounter. All
// earlier actions are replayed with full engine checks. Branches with
// no live opponents in the window can still lose the overall match.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home} from './mistvale-evolution-sequence-hard-games.mjs'
import {shots,actions,run as parents} from './mistvale-evolution-sequence-volley.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-v136-forks.mjs',
  'mistvale-evolution-sequence-volley.mjs','mistvale-evolution-detach-hard-planner.mjs'])

export function walk(M,g,goal,bank,limit){
  const leaves=[]
  const view=()=>{const v=g.view();v.config.seed=0;return v}
  let expanded=0
  function visit(ranks,line){
    if(expanded>=limit)return
    expanded++
    const v=view()
    const q=shots(M,v,goal)
    if(!q?.best.length||ranks.length>=12){
      const us=M.v4Visible(v).units.filter(t=>!t.side&&t.hp>0)
      leaves.push({ranks,line,hp:q?.hp??0,n:us.length,force:us.reduce((s,t)=>s+t.hp,0)})
      return
    }
    if(q.buff&&bank){
      assert.ok(g.act(q.buff))
      visit(ranks,[...line,q.buff])
      return
    }
    const base=g.snapshot()
    for(let k=0;k<q.best.length&&expanded<limit;k++){
      const step=actions(q.best[k],goal)
      for(const a of step)assert.ok(g.act(a))
      visit([...ranks,k],[...line,...step])
      g.restore(base)
    }
  }
  visit([],[])
  leaves.sort((a,b)=>a.hp-b.hp||b.n-a.n||b.force-a.force||a.ranks.length-b.ranks.length)
  return {expanded,leaves}
}
export function run(verify=false){
  const {db,rows}=parents({verify:true})
  const M=runtime(),release=installKnownForts(M)
  const plan={revision,parents:db.key,links:rows.map(t=>t.link),limit:2200}
  const key=digest(plan),dir=join(home,'windows',key)
  write(dir,'plan',plan,verify)
  const summary=[]
  try{
    for(const t of db.all){
      const {data}=packed(t.file)
      const mark=data.events.find(e=>e.stage==='sentry'&&e.reason==='volley')
      if(!mark)continue
      const g=open(t.job.proof.row.config)
      try{
        for(const [seat,r,a] of data.trace.slice(0,mark.offset)){
          assert.deepEqual([seat,r],[g.side,g.s.round])
          assert.ok(g.act(a))
        }
        const {expanded,leaves}=walk(M,g,mark.goal,t.task.spec.bank,plan.limit)
        assert.ok(leaves.length)
        const replay=leaves.find(t=>t.ranks.every(r=>!r))
        assert.deepEqual(replay.line,data.trace.slice(mark.offset,mark.offset+replay.line.length).map(t=>t[2]))
        const {arm}=t.task
        write(dir,arm,leaves,verify)
        const row={arm,expanded,n:leaves.length,down:leaves.filter(t=>!t.hp).length,original:replay.hp,
          offset:mark.offset,hash:digest(leaves),best:leaves.slice(0,4).map(({line,...rest})=>rest)}
        console.log(JSON.stringify(row))
        summary.push(row)
      }finally{g.dispose()}
    }
    write(dir,'summary',{key,summary},verify)
    console.log(key)
    return {key,summary}
  }finally{release()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
