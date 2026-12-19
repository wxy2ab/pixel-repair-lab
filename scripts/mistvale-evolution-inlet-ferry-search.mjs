// Four handpicked SEARCH failures. Every arm has seven timing variants.
// A rescue here is a search label, never a deployment win-rate estimate.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {context} from './mistvale-evolution-inlet-ford-native.mjs'
import {session} from './mistvale-evolution-inlet-ferry-game.mjs'
import {policy,programs} from './mistvale-evolution-inlet-ferry-formation.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ferry-search.mjs')])
export const root=join(home,'ferry-search',revision)
export const cases=[7296,7254,7341,7236],seat=1
const rounds=[6,5,7,4,8,3,2]
export const specs=rounds.flatMap(start=>Object.keys(programs).map(arm=>({arm,start})))
export function run(mode){
  assert.ok(['run','audit','verify'].includes(mode))
  const verify=mode!=='run'
  const plan={revision,environment:environment(),split:'search',cases,seat,specs,
    scope:'Four known failures. Full independent replay for every winning fork.'}
  const unlock=verify?()=>{}:lock(root),jobs=[]
  let undo,mask
  try{
    console.log(root)
    save(root,'plan',plan,verify)
    const M=native(),key=digest(plan)
    undo=installKnownForts(M)
    mask=protectedView(M)
    for(const i of cases)jobs.push(session(M,mask,context(i,seat),seat,rounds,root,key,mode))
    const rows=[]
    for(const {arm,start} of specs)for(const job of jobs){
      if(!verify&&existsSync(join(root,'STOP')))return
      const spec={arm,start},row=job.branch(arm+'-'+start,spec,policy(spec))
      assert.ok(!row.b.win)
      save(root,'case-'+rows.length,row,verify)
      rows.push(row)
      const {i,y,commands}=row
      console.log(rows.length,i,arm,start,commands,y.win,y.rounds,y.losses)
    }
    save(root,'summary',{key,rows},verify)
  }finally{for(const job of jobs)job.close();mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(process.argv[2]?.replace(/^--/,''))
