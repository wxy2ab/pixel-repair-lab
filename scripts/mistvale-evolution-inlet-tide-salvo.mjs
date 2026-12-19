// Focus a second search on the best pre-promotion approach.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {inputs} from './mistvale-evolution-inlet-tide-strike-early.mjs'
import {loadZone} from './mistvale-evolution-inlet-tide-scout.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-tide-salvo.mjs')])
export const root=join(home,'tide-salvo',revision)
// Change only the reinforcement budget before handing off to the same march.
import {root as parent,wing} from './mistvale-evolution-inlet-tide-volley.mjs'
export function run(limit,verify){
  const variants=[5,6,4].flatMap(start=>[2,6].flatMap(cap=>[0,2,-4,4,-1,1,-2].flatMap(flank=>
    [true,false].map(charge=>({mode:'escort',cap,start,flank,charge})))))
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=variants.length)
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {queue}=inputs(),model=loadZone(),M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const {map,seat,i,choices}=queue.find(t=>t.i===433011)
    const p=join(parent,'pass-19')
    const ref=verified(p,digest(get(p,'plan')),map,seat,'wing')
    eq(get(p,'done').link,ref.link)
    const q=choices[0].q,plan={revision,split:'search',i,seat,q,ref:ref.link,variants,model:digest(model)}
    save(root,'plan',plan,verify);console.log(root)
    let chain=digest(plan)
    for(let j=1;j<=limit;j++){
      const d=join(root,'pass-'+j),done=existsSync(join(d,'done.json'))
      if(verify)assert.ok(done)
      if(!verify&&existsSync(join(root,'STOP')))return
      const spec=variants[j-1],arm='wing',ticket={chain,j,spec,i,seat},key=digest(ticket)
      save(d,'plan',ticket,verify||done)
      const raw=rollout(M,mask,map,seat,arm,d,key,wing(model,{...q,flank:spec.flank,charge:spec.charge},spec),ref,null,verify,done)
      const {one,receipt,link}=verified(d,key,map,seat,arm)
      eq([receipt.hash,link,receipt.repairs,receipt.n],[raw.y.hash,raw.link,0,raw.y.actions])
      const page={...raw,spec,j,chain,foe:one.data.result.lordHP[1-seat],
        changes:one.orders[seat].filter(t=>t.stage==='command/volley').map(t=>[t.round,t.step])}
      save(d,'done',page,verify||done);chain=digest(page)
      console.log(JSON.stringify([j,spec,page.foe,raw.y.win,page.changes]))
      if(raw.y.win||j===variants.length){
        save(root,'summary',{i,seat,j,chain,link,y:raw.y},verify);break
      }
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  assert.ok(['--run','--verify'].includes(process.argv[3]))
  run(Number(process.argv[2]),process.argv[3]==='--verify')
}
