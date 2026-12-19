import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home} from './mistvale-evolution-sequence-hard-games.mjs'
import {run as parents} from './mistvale-evolution-sequence-volley.mjs'
import {choices,surge} from './mistvale-evolution-sequence-finish-group.mjs'
import {walk} from './mistvale-evolution-sequence-windows.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-sequence-finish-group.mjs',
  'mistvale-evolution-sequence-volley.mjs','mistvale-evolution-sequence-windows.mjs'])
export function run(verify=false){
  const {db}=parents({verify:true}),p=db.all[0],{link,data}=packed(p.file)
  const mark=data.events.find(e=>e.stage==='sentry'&&e.reason==='volley')
  const plan={revision,base:db.key,link,mark,limit:2500}
  const key=digest(plan),dir=join(home,'finish-search',key)
  write(dir,'plan',plan,verify)
  const M=runtime(),undo=installKnownForts(M),g=open(p.job.proof.row.config)
  const rows=[]
  try{
    for(const [k,r,a]of data.trace.slice(0,mark.offset)){
      assert.deepEqual([k,r],[g.side,g.s.round])
      assert.ok(g.act(a))
    }
    const v=g.view()
    v.config.seed=0
    const opts=choices(M,v,mark.goal),base=g.snapshot()
    console.log(key,JSON.stringify(opts.slice(0,6)))
    for(const [pick,action]of opts.slice(0,6).entries()){
      g.restore(base)
      assert.ok(g.act(action.move))
      const next=g.view()
      next.config.seed=0
      const buff=surge(M,next,action.move.id)
      assert.ok(g.act(buff))
      const {expanded,leaves}=walk(M,g,mark.goal,false,plan.limit)
      write(dir,'pick-'+pick,leaves,verify)
      const {ranks,hp,n,force}=leaves[0]
      const row={pick,action,buff,expanded,hash:digest(leaves),total:leaves.length,
        down:leaves.filter(t=>!t.hp).length,best:{ranks,hp,n,force}}
      console.log(JSON.stringify(row))
      rows.push(row)
    }
    write(dir,'summary',{key,rows},verify)
    return {key,rows}
  }finally{g.dispose();undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
