import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {run as parents} from './mistvale-evolution-sequence-hard-breach.mjs'
import {target,deployments,timetable} from './mistvale-evolution-concert-hard-policy.mjs'
import {walk} from './mistvale-evolution-sequence-windows.mjs'
export const home=join(root,'training/mistvale/evolution/concert-hard')
const revision=version([import.meta.url,...['concert-hard-policy','sequence-hard-breach','sequence-windows',
  'sequence-volley','detach-hard-planner'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function run(verify=false){
  const {db}=parents({verify:true}),p=db.all.find(t=>t.task.arm==='breach-2')
  const {link,data}=packed(p.file),seat=p.job.proof.row.seat
  const cut=data.trace.findIndex(([k,r])=>k===seat&&r===p.task.start+p.task.spec.delay)
  assert.ok(cut>0)
  const plan={revision,base:db.key,id:p.job.id,arm:p.task.arm,link,cut,limit:800}
  const key=digest(plan),dir=join(home,'local',key)
  write(dir,'plan',plan,verify)
  const M=runtime(),undo=installKnownForts(M),g=open(p.job.proof.row.config)
  const rows=[]
  try{
    for(const [k,r,a]of data.trace.slice(0,cut)){
      assert.deepEqual([k,r],[g.side,g.s.round])
      assert.ok(g.act(a))
    }
    const view=()=>{const v=g.view();v.config.seed=0;return v}
    const v=view(),goal=target(M,v).id
    const opts=deployments(M,v,goal),base=g.snapshot()
    console.log(key,opts.length)
    for(const [pick,{moves}]of opts.entries()){
      g.restore(base)
      if(!moves.every(a=>M.moves(view(),a.id,true).some(p=>p.x===a.x&&p.y===a.y&&!p.z)&&g.act(a))){
        rows.push({pick,moves,blocked:true})
        continue
      }
      const buff=timetable(M,view(),moves)
      assert.ok(buff&&g.act(buff))
      const {expanded,leaves}=walk(M,g,goal,false,plan.limit)
      const event={pick,moves,buff,expanded,leaves}
      rows.push(event)
      const {ranks,hp,n,force}=leaves[0]
      console.log(pick,moves.length,leaves.length,leaves.filter(t=>!t.hp).length,hp,n,force,ranks.join(''))
    }
    write(dir,'rows',rows,verify)
    write(dir,'summary',{key,n:rows.length,hash:digest(rows)},verify)
    return {key,rows}
  }finally{g.dispose();undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
