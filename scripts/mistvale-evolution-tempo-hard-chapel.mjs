// Replace exactly one live and affordable capital investment. All later
// orders are requested from the original active player, including the rest
// of the upgrade turn. Neither resource stock nor its queue is restored.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {design} from './mistvale-evolution-tempo-hard-games.mjs'
import {run as phase} from './mistvale-evolution-tempo-hard-phase.mjs'
import {instruct} from './mistvale-evolution-tempo-hard-pivot.mjs'
import {experiment} from './mistvale-evolution-sentry-hard-games.mjs'
export const revision=version([import.meta.url,...['tempo-hard-games','tempo-hard-phase','tempo-hard-pivot',
  'sentry-hard-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function alternative(M,s,a){
  if(a.kind!=='economy'||a.op!=='upgrade'||a.type!=='sanctum'||a.branch!==1)return
  const site=s.eco?.sites[a.index]
  if(!site||site.side||site.type!=='sanctum'||site.branch)return
  const action={...a,branch:2},quote=M.economy.quote(s,action)
  if(quote)return {action,cost:quote.cost,original:M.economy.quote(s,a)?.cost}
}
export function redirect(M,ctx,model,task,log){
  const prior=instruct(M,ctx,model,task.controller.strategy,log)
  return v=>{
    const driver=prior(v)
    if(v.round!==task.start)return driver
    let done=false
    return {next(live=v){
      const a=driver.next(live)
      if(!done){
        const q=alternative(M,M.v4Visible(live),a)
        if(q){
          done=true
          const event={round:live.round,stage:'sentry',reason:'path',...q}
          log.push(event);ctx.notify(event)
          return q.action
        }
      }
      return a
    }}
  }
}
export const id='2-80'
export function run(opts={}){
  const prior=phase({verify:true})
  const n=prior.rows.findIndex(t=>t.id===id&&t.arm==='strong')
  const {controller,start,spec,link,actual}=prior.rows[n]
  const src=packed(prior.all[n].file)
  assert.equal(src.link,link)
  const roots={[id]:{...prior.db.roots[id],data:src.data,link,actual,
    controller:{strategy:{controller,start,spec}}}}
  const choices=[{id,arm:'chapel',start:14,spec:{}}]
  const set=experiment(design(roots,choices,revision),redirect,opts)
  const diff=set.rows[0].split
  assert.equal(diff.before[2].branch,1)
  assert.equal(diff.before[2].type,'sanctum')
  assert.deepEqual(diff.after,[diff.before[0],14,{...diff.before[2],branch:2}])
  return set
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
