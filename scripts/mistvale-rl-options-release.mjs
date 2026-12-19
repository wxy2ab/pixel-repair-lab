import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
import {publicModel} from './mistvale-evolution-inlet-duet-web.mjs'
import {extract} from './mistvale-evolution-inlet-duet-loop.mjs'
import {frozenPolicy} from './mistvale-evolution-inlet-lance-harbor-eval.mjs'
import {publicPolicy} from './mistvale-evolution-inlet-lance-harbor-web.mjs'
import {choose} from './mistvale-rl-options-policy.mjs'
const eq=assert.deepEqual
export const root=join(home,'../rl/options-release-v1')
const input=join(home,'../rl/options-input-v1')
function hash(dir,file){
  return createHash('sha256').update(readFileSync(join(dir,file+'.json'))).digest('hex')
}
export function freeze(verify=false){
  const fit=get(root,'fit'),manifest=get(input,'summary'),plan=get(input,'plan')
  const opening=get(root,'opening'),w=parameters()
  eq([digest(w),fit.input,fit.split,manifest.split,fit.rows],[release,hash(input,'summary'),'search','search',4212])
  for(const key of ['opening','ordering','check'])eq(hash(root,key),fit[key])
  eq([plan.schema,manifest.order],[opening.schema,fit.batches])
  const actions=[]
  for(const b of manifest.batches){
    eq(hash(input,b.id),b.hash)
    for(const t of get(input,b.id)){
      const x=t.x&&Object.fromEntries(plan.schema.map((k,j)=>[k,t.x[j]]))
      eq(t.shoal,pick(w,t.c))
      actions.push(choose(opening,t.c,x,t.shoal))
    }
  }
  eq(actions,get(root,'check'))
  const raw=frozenPolicy(9),harbor=publicPolicy(raw)
  const duet=publicModel(extract(42))
  eq(digest(raw),'0ca8a1fe001fbf2bca294a3e2703a696bfc5d2e0f565c95d978668e308896e59')
  eq(digest(duet),'ad80d9c7f0d3c6c5fcef1284616d3365780df711345f1ad7fb22653cbe88a948')
  const model={opening,harbor,duet}
  save(root,'model',model,verify)
  const ticket={release,fit:digest(fit),source:fit.input,rows:actions.length,options:digest(opening),
    harbor:digest(harbor),duet:digest(duet),model:digest(model),promoted:false,
    rule:'Full-panel reward actor at margin .04; Harbor on retained recruitment paths; Duet on three-player games'}
  save(root,'frozen',ticket,verify)
  console.log(root,JSON.stringify(ticket))
  return model
}
if(import.meta.main)freeze(process.argv.includes('--verify'))
