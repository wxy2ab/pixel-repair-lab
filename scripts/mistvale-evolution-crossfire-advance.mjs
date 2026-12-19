// Advance both training heads on complete rotations. Freeze the choice of
// action AND the search order before simulating either candidate family.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,run as scan} from './mistvale-evolution-crossfire-source.mjs'
import {run as guards} from './mistvale-evolution-crossfire-guard.mjs'
import {setup,run as first} from './mistvale-evolution-crossfire-games.mjs'
import {setup as late} from './mistvale-evolution-crossfire-late.mjs'
import {run as forecast} from './mistvale-evolution-crossfire-timing-fit.mjs'
import {run as fit} from './mistvale-evolution-crossfire-fit.mjs'
import {cycle} from './mistvale-evolution-crossfire-cycle.mjs'

const revision=version([import.meta.url,...['source','guard','games','late','fit','timing-fit','cycle']
  .map(k=>'mistvale-evolution-crossfire-'+k+'.mjs')])
export async function advance(base,start,end,threads,verify=false){
  assert.match(base,/^[a-f0-9]{64}$/)
  assert.ok(Number.isInteger(start)&&Number.isInteger(end)&&start>=34&&start<=end&&end<=42)
  assert.ok(Number.isInteger(threads)&&threads>=1)
  const original=join(home,'../wardpair/index',base)
  assert.equal(base,digest(get(original,'plan')))
  const roster=get(original,'rows')
  assert.equal(get(original,'summary').hash,digest(roster))
  const release=verify?()=>{}:lock(join(home,'advance'))
  try{
    for(let n=start;n<=end;n++){
      console.log('preparing',n)
      scan(n,verify)
      const early=setup(n),tasks=early.db.rows
      const ids=ts=>ts.map(t=>[t.i,t.seat,t.terrain,t.players])
      assert.deepEqual(ids(tasks),ids(roster.filter(t=>t.index===n)))
      const dir=join(home,'advance',String(n),revision)
      const prior=fit(n-1,{verify,next:true})
      const terrains=new Set(prior.all.map(t=>t.terrain))
      assert.ok(tasks.every(t=>!terrains.has(t.terrain)))
      forecast(n-1,verify,true)
      guards(n,verify)
      const second=late(n)
      if(!existsSync(join(dir,'before.json'))){
        for(const d of [early,second])assert.ok(!existsSync(join(d.dir,'plan.json')),'Already simulated')
      }
      const seal={revision,n,base,previous:prior.key,early:early.key,late:second.key}
      write(dir,'before',seal,verify)
      await first(n,verify,threads)
      await cycle(base,n,n,threads,verify)
      write(dir,'after',{seal:digest(seal),early:get(early.dir,'summary').hash,
        late:get(second.dir,'summary').hash},verify)
    }
  }finally{release()}
}
if(import.meta.main)await advance(process.argv[2],Number(process.argv[3]),Number(process.argv[4]),
  Number(process.env.CROSS_WORKERS||2),process.argv.includes('--verify'))
