// Resume from complete batches. The early campaign may run concurrently.
// A forecast and all data sources are bound before the wait arm plays.
// This process never relaunches another runner or changes a browser model.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-crossfire-source.mjs'
import {book,setup} from './mistvale-evolution-crossfire-games.mjs'
import {run as response,book as second} from './mistvale-evolution-crossfire-late.mjs'
import {run as forecast} from './mistvale-evolution-crossfire-timing-fit.mjs'
import {run as fit} from './mistvale-evolution-crossfire-fit.mjs'
import {run as evaluate} from './mistvale-evolution-crossfire-review.mjs'
import {run as index} from './mistvale-evolution-crossfire-index.mjs'
const revision=version([import.meta.url,...['crossfire-fit','crossfire-timing-fit','crossfire-review',
  'crossfire-games','crossfire-late','crossfire-index'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export async function cycle(base,start,end,threads,verify=false){
  assert.match(base,/^[a-f0-9]{64}$/)
  assert.ok(Number.isInteger(start)&&start>=34&&Number.isInteger(end)&&end>=start&&end<=42)
  const dir=join(home,'cycle',digest({revision,base,start,end}))
  write(dir,'plan',{revision,base,start,end},verify)
  for(let n=start;n<=end;n++){
    console.log('advance',n)
    forecast(n-1,verify,true)
    const active=setup(n)
    const plan={previous:second(n-1).summary.hash,first:active.key,revision,base,n}
    write(dir,'before-'+n,plan,verify)
    await response(n,verify,threads)
    const path=join(active.dir,'summary.json')
    // Wait for a signed completion artifact from the separate first
    // campaign. Absence of a file cannot prove a worker is dead.
    if(!verify)for(let j=0;j<180&&!existsSync(path);j++)await delay(10000)
    assert.ok(existsSync(path),'Need the original first-response campaign to finish')
    const first=book(n),late=second(n)
    evaluate(n,'late',verify)
    evaluate(n,'first',verify)
    const result=fit(n,{verify,next:n<end})
    forecast(n,verify,false)
    index(base,n,n,verify)
    const receipt={plan:digest(plan),first:first.summary.hash,late:late.summary.hash,
      fit:result.key,forecast:digest(get(result.dir,'summary'))}
    write(dir,'after-'+n,receipt,verify)
    console.log('completed',n,JSON.stringify(receipt))
  }
}
if(import.meta.main)await cycle(process.argv[2],Number(process.argv[3]),Number(process.argv[4]),
  Number(process.env.LATE_WORKERS||2),process.argv.includes('--verify'))
