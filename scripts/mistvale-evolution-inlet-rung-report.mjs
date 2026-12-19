// Progress is read from immutable map commits. Report seats that never
// changed as well, and read only counts from the independent comparison.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readdirSync} from 'node:fs'
import {get,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as teacher} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {root as first} from './mistvale-evolution-inlet-ladder-loop.mjs'
import {root as climb} from './mistvale-evolution-inlet-ladder-climb.mjs'
import {root as budget} from './mistvale-evolution-inlet-rung-budget.mjs'
import {root as player} from './mistvale-evolution-inlet-rung-loop.mjs'
import {root as guard} from './mistvale-evolution-inlet-rung-stop.mjs'
import {root as credit} from './mistvale-evolution-inlet-rung-credit.mjs'
import {root as retain} from './mistvale-evolution-inlet-rung-retain.mjs'
import {progress} from './mistvale-evolution-inlet-ladder-release.mjs'

function read(root,fields){
  const plan=get(root,'plan')
  assert.equal(plan.split,'search')
  let chain=digest(plan),last
  const retention={checked:0,proposed:0,accepted:0,incompatible:0}
  const files=readdirSync(root)
  const maps=files.filter(f=>/^closed-\d+\.json$/.test(f)).length
  for(let j=0;j<maps;j++){
    last=get(root,'closed-'+j)
    assert.deepEqual([last.j,last.chain],[j,chain])
    if(root===retain){
      retention.checked+=last.checked
      retention.proposed+=last.targets
      if(last.passed)retention.accepted+=last.targets
      else retention.incompatible++
    }
    chain=digest(last)
  }
  return {maps,lockAlive:alive(root),stop:files.includes('STOP'),...(last?fields(last):{}),
    ...(root===retain?retention:{})}
}
export function status(){
  const diag=t=>({dry:t.diag.dry,...t.diag.total})
  const {available,count,control,candidate,complete}=progress()
  return {teacher:read(teacher,diag),coordination:read(first,diag),
    repeated:read(climb,t=>({dry:t.dry,...t.stats})),
    budget:read(budget,t=>({pilotAndLater:t.full,later:t.later})),
    shoal:read(player,diag),stopping:read(guard,t=>t.totals),
    credit:read(credit,t=>({all:t.all,prospective:t.prospective,older:t.older})),
    retention:read(retain,t=>({constraints:t.retained})),
    development:{available,count,control,candidate,complete}}
}
if(import.meta.main)console.log(JSON.stringify(status(),null,2))
