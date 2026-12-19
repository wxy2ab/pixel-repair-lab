// Read only sealed, native-checked training batches. No corresponding development data.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch,frozen} from './mistvale-evolution-beacon-cycle.mjs'
import {setup,home as sentry} from './mistvale-evolution-sentry-lab.mjs'
import {merged,sequence as order,folder,checkpoint} from './mistvale-evolution-sentry-cycle.mjs'

export const home=join(sentry,'..','tempo')
export const revision=version([import.meta.url,'mistvale-evolution-sentry-cycle.mjs'])
export const root=join(home,'data',digest([revision,folder.split(/[\\/]/).at(-1)]))
export const sequence=Object.freeze([...frozen(3).plan.indices,...order])
export const ready=n=>n<3||existsSync(join(folder,String(n-2),'seal.json'))
export function data(n,verify=false){
  assert.ok(Number.isSafeInteger(n)&&n>=0&&n<sequence.length)
  const index=sequence[n], warm=n<3, stamp=warm?frozen(3):checkpoint(n-2)
  const source=warm?stamp.plan.sources[n]:stamp.summary.source
  const path=join(root,index+'.json')
  if(verify||!existsSync(path)){
    let rows
    if(warm){
      const block=batch(index)
      assert.equal(block.hash,source)
      rows=block.rows.map(({request,results,key},j)=>{
        const {base,i,seat,players,rule}=block.policy[j]
        const s=request??{base,id:i+'/'+seat,players,eliminate:+(rule==='eliminate'),options:[],turns:{}}
        return {request:{...s,x:null},results,terrain:key,index}
      })
    }else{
      rows=merged(setup(index),index).data
      assert.equal(digest(rows),source)
    }
    write(root,String(index),{key:stamp.key,source,hash:digest(rows),rows},verify)
  }
  const cache=read(path),{rows}=cache
  assert.equal(stamp.key,cache.key)
  assert.equal(source,cache.source)
  assert.equal(digest(rows),cache.hash)
  if(!warm)assert.equal(cache.hash,source)
  assert.equal(rows.length,108)
  assert.equal(new Set(rows.map(t=>t.terrain)).size,36)
  assert.equal(new Set(rows.map(t=>t.request.id)).size,108)
  for(const t of rows){
    assert.equal(t.index,index)
    assert.ok([2,3,4].includes(t.request.players))
    assert.equal(typeof t.request.base.win,'boolean')
  }
  return cache
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'}}})
  const count=Number(v.count??5)
  assert.ok(Number.isSafeInteger(count)&&count>=1&&count<=sequence.length)
  console.log(root)
  for(let n=0;n<count;n++)console.log(sequence[n],data(n,v.verify).hash)
}
