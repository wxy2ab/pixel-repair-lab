// Recalculate each return before allowing the new stopping weights into
// the offline page. Search scores and replays never enter the player.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {get,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {sha,cli} from './mistvale-evolution-inlet-harbor-pair-web.mjs'
import {root as parents} from './mistvale-evolution-inlet-rung-stop.mjs'
import {spec,root as source,measured} from './mistvale-evolution-inlet-rung-credit.mjs'
import {summary,fit} from './mistvale-evolution-inlet-rung-stop-learn.mjs'
import {extract as parent,compileGuard} from './mistvale-evolution-inlet-rung-stop-web.mjs'
const eq=assert.deepEqual
export const root=join(home,'../inlet-rung-credit-web')
export const file='Mistvale-Rung-Credit.html'
const revision=sha(readFileSync(new URL(import.meta.url)))
export function extract(n){
  const original=parent(n),plan=spec(),history=[]
  eq(get(source,'plan'),plan)
  let chain=digest(plan),model
  const all=summary([]),prospective=summary([]),older=summary([])
  const add=(dst,src)=>{for(const k in dst)dst[k]+=src[k]}
  for(let j=0;j<n;j++){
    const dir=join(source,'map-'+j),up=join(parents,'map-'+j)
    const refs=get(up,'rows'),rows=get(dir,'rows'),p=get(parents,'closed-'+j),seal=get(source,'closed-'+j)
    const ticket={j,chain,source:digest(p),history:digest(history),stop:fit(history)}
    eq(ticket,get(dir,'ticket'))
    eq([digest(refs),rows.length],[p.rows,refs.length])
    for(const [k,r] of rows.entries()){
      const {proof,...t}=r
      eq(t,measured(refs[k],ticket.stop,refs.length))
      history.push(...t.labels)
    }
    if(history.length>4096)history.splice(0,history.length-4096)
    model={...get(up,'model'),stop:fit(history)}
    eq(get(dir,'model'),model)
    const current=summary(rows)
    add(all,current)
    if(j>=plan.pilot){add(prospective,current);add(older,summary(refs))}
    eq(seal,{j,chain,source:ticket.source,ticket:digest(ticket),model:digest(model),rows:digest(rows),
      current,all,prospective,older})
    chain=digest(seal)
  }
  eq(model,{...original.weights,stop:fit(history)})
  return {weights:model,chain}
}
export function pack(n,verify=false){
  return compileGuard(n,verify,extract(n),{root,file,revision,zh:'连续换招 · 长期收益',en:'Continuation returns'})
}
if(import.meta.main)console.log((await pack(Number(process.argv[3]),cli())).folder)
