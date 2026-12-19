// Matched ablations of the selected winning formations. Reuse all unrelated
// choices including the counterattack and the incumbent after release.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,root,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {formation} from './mistvale-evolution-bastion-policy.mjs'
import {relief} from './mistvale-evolution-bastion-relief.mjs'
import {run as hold} from './mistvale-evolution-bastion-hold.mjs'
import {run as garrison,inspect,best} from './mistvale-evolution-bastion-garrison.mjs'

const revision=version([import.meta.url,...['bastion-hold','bastion-relief','bastion-garrison',
  'bastion-policy','bastion-muster','rendezvous-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function ablate(M,ctx,plan,treatment,log){
  const {policy,step}=plan
  const active=treatment==='noDraft'?{...policy,force:0}:policy
  let pending=null
  const driver=relief(M,{...ctx,notify(e){pending=e}},{policy:active,step},[])
  return v=>{
    const turn=driver(v)
    let n=0
    return {next(s=v){
      const a=turn.next(s),e=pending
      pending=null
      if(!e&&s.round<active.start)return a
      const at=s.round===active.stop
      const movement=a.kind==='move'&&s.round<=active.stop
      const suppress=movement&&(treatment==='noMovement'||at&&typeof treatment==='number'&&n++>=treatment)
      const action=suppress?{kind:'end'}:a
      if(e||suppress)ctx.notify(suppress?{stage:'hold',round:s.round,action}:e)
      if(action.kind==='end'&&s.round<=active.stop){
        const u=s.units.find(t=>!t.side&&t.type==='leader')
        if(u)log.push({round:s.round,position:{x:u.x,y:u.y},moved:[],...formation(M,M.v4Visible(s),u)})
      }
      return action
    }}
  }
}
export async function run({verify=false,repeat=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const a=await garrison({until:3,verify:true}),b=await hold({until:1,verify:true})
  const selected=a.db.jobs.map(job=>{
    const study=b.db.jobs.some(j=>job.id===j.id)?b:a
    const t=best(study.rows.filter(t=>t.id===job.id))
    assert.ok(t.actual.result.win)
    const parent=study.all.find(item=>item.task.index===t.index&&t.id===item.task.id)
    const spec=study===b?t.policy:{policy:t.policy,step:[]}
    const {data}=packed(parent.file)
    const moves=data.events.filter(e=>e.round===spec.policy.stop&&e.action.kind==='move')
    return {id:t.id,link:t.link,spec,moves:moves.map(t=>({offset:t.offset,action:t.action}))}
  })
  const plan={revision,garrison:a.parent,hold:b.parent,selected},key=digest(plan)
  const dir=join(root,'training/mistvale/evolution/bastion-ablate',key)
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,locked)
  const rows=[],all=[],M=runtime(),undo=installKnownForts(M)
  console.log(JSON.stringify({dir}))
  try{
    for(const [k,t] of selected.entries()){
      const job=a.db.jobs[k]
      const source=[...a.all,...b.all].find(g=>g.job.id===t.id&&packed(g.file).link===t.link)
      const ref=packed(source.file).data
      for(const treatment of ['noDraft','noMovement',...t.moves.keys()]){
        const task={id:t.id,treatment,policy:t.spec,index:rows.length},id=digest([key,task])
        const file=join(dir,'games',t.id+'-'+treatment+'.json.gz')
        const item={job,key:id,file,task}
        if(locked)assert.ok(existsSync(file))
        if(!existsSync(file)||repeat&&inspect(item).actual.result.win){
          const log=[]
          const data=match(M,job.proof,ctx=>ablate(M,ctx,t.spec,treatment,log))
          check(job,data)
          const link=digest([id,data,log])
          if(repeat)assert.equal(link,packed(file).link)
          else compress(file,{link,data,log})
        }
        const {data}=packed(file)
        if(typeof treatment==='number'){
          const offset=t.moves[treatment].offset
          assert.deepEqual(data.trace.slice(0,offset),ref.trace.slice(0,offset))
          assert.equal(data.trace[offset][2].kind,'end')
        }
        const r=inspect(item)
        rows.push(r)
        all.push(item)
        console.log(r.id,r.treatment,r.actual.result.win,r.actual.survived,r.log.at(-1)?.gaps,r.log.at(-1)?.shots)
      }
    }
  }finally{undo()}
  const summary={key,hash:digest(rows),won:rows.filter(r=>r.actual.result.win).map(r=>r.link)}
  write(dir,'rows',rows,locked)
  write(dir,'summary',summary,locked)
  const parent=digest(summary)
  if(repeat)write(dir,'repeat',{parent,wins:summary.won})
  return {db:{key,dir},all,rows,parent}
}
if(import.meta.main)await run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
