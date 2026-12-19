// The first 13 town slots are occupied in the nominated training parent.
// Give the last slot before specialization to any missing resource. On
// the next turn reassess payment; never issue an upgrade without a quote.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {design} from './mistvale-evolution-tempo-hard-games.mjs'
import {run as phase,branch} from './mistvale-evolution-tempo-hard-phase.mjs'
import {instruct} from './mistvale-evolution-tempo-hard-pivot.mjs'
import {experiment} from './mistvale-evolution-sentry-hard-games.mjs'
export const revision=version([import.meta.url,...['tempo-hard-games','tempo-hard-phase','tempo-hard-pivot',
  'sentry-hard-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function investment(M,s,buyOnly){
  if(!s.eco)return
  const index=s.eco.sites.findIndex(t=>t&&!t.side&&t.type==='sanctum'&&!t.branch)
  if(index<0)return
  const desired={kind:'economy',op:'upgrade',type:'sanctum',index,branch:2}
  const cost=M.economy.rankOf({type:'sanctum',level:2,branch:2}).cost
  const stock=M.ecoStock(s,0)
  if(!buyOnly){
    if(M.economy.quote(s,desired))return {action:desired,stock:{...stock},cost}
    return
  }
  for(const [type,n] of Object.entries(cost)){
    if(stock[type]>=n||type==='gold')continue
    const amount=[1,3,5].find(v=>v>=n-stock[type])??5
    const action={kind:'economy',op:'buy',type,amount}
    const q=M.economy.quote(s,action)
    if(q)return {action,stock:{...stock},paid:-q.gold}
  }
}
export function build(M,ctx,model,{controller,start},log){
  const prior=instruct(M,ctx,model,controller.phase,log)
  return v=>{
    if(v.round!==start&&v.round!==start+1)return prior(v)
    let driver,checked=false
    return {next(live=v){
      if(!checked){
        checked=true
        const q=investment(M,M.v4Visible(live),v.round===start)
        if(q){
          const event={round:v.round,stage:'sentry',reason:v.round===start?'reserve':'path',...q}
          log.push(event);ctx.notify(event)
          return q.action
        }
      }
      driver??=prior(live)
      return driver.next(live)
    }}
  }
}
export const id='2-80'
export function run(opts={}){
  const prior=phase({verify:true})
  const roots={[id]:branch(prior,id,'strong','phase')}
  const choices=[{id,arm:'shrine',start:13,spec:{}}]
  const set=experiment(design(roots,choices,revision),build,opts)
  const {log}=packed(set.all[0].file)
  assert.equal(log.find(t=>t.reason==='reserve')?.round,13)
  assert.equal(log.find(t=>t.reason==='path')?.round,14)
  return set
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
