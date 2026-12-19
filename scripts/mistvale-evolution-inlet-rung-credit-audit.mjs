import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readdirSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {root} from './mistvale-evolution-inlet-rung-loop.mjs'
import {get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {pack} from './mistvale-evolution-inlet-rung-credit-web.mjs'
import {guarded} from './mistvale-evolution-inlet-rung-stop-policy.mjs'
import {runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
export async function inspect(verify,n){
  const bundle=await pack(n,true)
  const m=get(join(root,'map-1'),'ticket').m,seat=1
  const evidence=readdirSync(bundle.folder).filter(f=>/^check-[a-f0-9]{64}\.json$/.test(f)).map(f=>{
    const r=get(bundle.folder,f.slice(0,-5))
    assert.equal(f,'check-'+digest(r)+'.json')
    return r
  }).find(r=>r.i===m.i&&r.seat===seat&&r.offline&&r.student===bundle.manifest.student)
  assert.ok(evidence)
  const rt=runtime()
  try{
    const one=game(rt,m,seat,guarded,bundle.weights),proof=audit(rt,m,one,seat)
    assert.deepEqual([proof.repairs,one.data.hash,digest(one.data.result),digest(one.orders[seat])],
      [0,evidence.trace,evidence.result,evidence.orders])
    const result=terminal(one.data,seat)
    const steps=one.orders[seat].filter(t=>t.stage==='command/rung').map(t=>[t.offset,t.round,t.action.id,t.action.target,t.k])
    const summary={key:bundle.key,seat,i:m.i,n,result,steps,web:digest(evidence)}
    save(bundle.folder,'terminal-'+digest(summary),summary,verify)
    console.log(JSON.stringify(summary))
  }finally{rt.close()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  await inspect(process.argv[2]==='--verify',Number(process.argv[3]))
}
