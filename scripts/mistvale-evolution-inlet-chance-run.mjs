// SEARCH stress test, never used as a score on fresh maps. Compare two
// committed policies under matched combat noise from their first divergence.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,save,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {jobAt,targets} from './mistvale-evolution-inlet-chance-jobs.mjs'
import {prepare} from './mistvale-evolution-inlet-chance-branch.mjs'
import {assess,fit} from './mistvale-evolution-inlet-chance-learn.mjs'
import {vector} from './mistvale-evolution-inlet-splice-student.mjs'

const revision=version([...sources('mistvale-evolution-inlet-chance-run.mjs')].sort())
export const root=join(home,'chance-run',revision)
export function schedule(){
  return {revision,...targets(),split:'search',draws:4,
    rule:'Enriched for flips and short continuations. Check both originals. Four new streams, both actions on each. Original outcome excluded from paired fit. One row per public decision. No DEV or TEST scores.'}
}
export async function run(mode,n){
  const verify=mode!=='run',plan=schedule()
  n??=plan.jobs.length
  assert.ok(['run','verify','replay'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=plan.jobs.length)
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    console.log(root)
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const history=[],stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan)
    for(let i=0;i<n;i++){
      if(stop())return
      const spec=plan.jobs[i],dir=join(root,'case-'+i),file='closed-'+i
      const {m,parent,job}=jobAt(spec),ticket={chain,i,job,terrain:m.terrain,draws:plan.draws}
      const sealed=existsSync(join(root,file+'.json'))
      if(verify)assert.ok(sealed)
      save(dir,'ticket',ticket,verify||sealed)
      const key=digest(ticket),pairs=[],refs=[]
      const z=prepare(M,mask,m,parent,job)
      try{
        for(let trial=0;trial<=plan.draws;trial++){
          const pair=[]
          for(const change of [false,true]){
            if(stop())return
            const name=(change?'edit-':'base-')+trial,done=existsSync(join(dir,name+'.json'))
            if(!done){
              assert.ok(!verify&&!sealed)
              const fs=statfsSync(root)
              assert.ok(fs.bavail*fs.bsize>5*1024**3)
            }
            const record=done&&mode!=='replay'?get(dir,name):{key,...z.run(trial,change)}
            assert.deepEqual([record.key,record.trial,record.change],[key,trial,change])
            z.verify(record,verify)
            save(dir,name,record,done)
            pair.push(record);refs.push(digest(record))
          }
          const [b,y]=pair
          assert.deepEqual([b.natural,b.seed],[y.natural,y.seed])
          pairs.push({seed:b.seed,b:b.y,y:y.y})
          if(!sealed)console.log('pair',i,m.i,job.seat,trial,+b.y.win,+y.y.win,b.suffix.length,y.suffix.length)
        }
      }finally{z.close()}
      const v=vector(m.config,job.event,job.k)
      const row=assess(m.i,job.seat,v,pairs,plan.draws)
      history.push(row)
      const model=fit(history),seal={i,chain,key,refs,pairs,row,model}
      save(root,file,seal,verify||sealed)
      chain=digest(seal)
      console.log('closed',i,m.i,job.seat,row.original,row.won,row.lost,row.delta)
    }
    if(n===plan.jobs.length)save(root,'summary',{chain,decisions:n,model:fit(history)},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
