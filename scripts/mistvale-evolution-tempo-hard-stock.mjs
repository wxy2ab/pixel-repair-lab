// Avoid dead ends caused by one economic action per turn. Price the
// material bill across the complete public sanctuary path before combat.
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {design} from './mistvale-evolution-tempo-hard-games.mjs'
import {branch} from './mistvale-evolution-tempo-hard-phase.mjs'
import {run as shrine,id} from './mistvale-evolution-tempo-hard-shrine.mjs'
import {relief} from './mistvale-evolution-tempo-hard-oil.mjs'
import {experiment} from './mistvale-evolution-sentry-hard-games.mjs'
const revision=version([import.meta.url,...['tempo-hard-games','tempo-hard-shrine','tempo-hard-oil',
  'tempo-hard-phase','tempo-hard-pivot','sentry-hard-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function stockUp(M,s){
  const E=M.economy
  const site=s.eco?.sites.find(t=>t&&!t.side&&t.type==='sanctum'&&!t.branch)
  if(!site)return
  const bill=[2,3,4].reduce((n,level)=>n+(E.rankOf({type:'sanctum',branch:2,level}).cost.metal??0),0)
  const stock=M.ecoStock(s,0).metal
  if(stock>=bill)return
  const action={kind:'economy',op:'buy',type:'metal',amount:5}
  const q=E.quote(s,action)
  return q&&{action,paid:-q.gold,bill,stock}
}
export function provisioned(M,ctx,model,{controller,start,spec},log){
  const prior=relief(M,ctx,model,{controller,start:start+3,spec},log)
  return v=>{
    if(v.round<start||v.round>start+1)return prior(v)
    let driver,checked=false
    return {next(live=v){
      if(!checked){
        checked=true
        const q=stockUp(M,M.v4Visible(live))
        if(q){
          const e={stage:'sentry',round:v.round,reason:'stock',...q}
          ctx.notify(e);log.push(e)
          return e.action
        }
      }
      driver??=prior(live)
      return driver.next(live)
    }}
  }
}
export function run(opts={}){
  const prior=shrine({verify:true})
  const roots={[id]:branch(prior,id,'shrine','phase')}
  const choices=[{id,start:12,arm:'early',spec:{span:30,oil:25}},
    {id,start:12,arm:'march',spec:{span:30,oil:25,axis:'near'}}]
  return experiment(design(roots,choices,revision),provisioned,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
