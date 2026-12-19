// Build the wind path while it can still be changed. Only use quoted
// payments and only from the current, public acting position.
import {version} from './mistvale-evolution-jobs.mjs'
import {raid} from './mistvale-evolution-pivot-hard-raid.mjs'
import {transaction} from './mistvale-evolution-relief-budget.mjs'
import {trials,choices,previousDriver} from './mistvale-evolution-bastion-hard-source.mjs'
const revision=version([import.meta.url,...['bastion-hard-source','pivot-hard-raid','circuit-detachment',
 'detach-hard-planner','relief-budget'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function provision(M,s,spec){
  if(!s.eco)return
  const site=s.eco.sites.find(t=>t&&!t.side&&t.type==='sanctum')
  if(site?.branch===2)return
  if(!site||site.level<2)return M.v11Orders.build(s,'sanctum',2,1)
  if(s.round<spec.fund)return
  if(site.level<3)return M.v11Orders.build(s,'sanctum',3,1,7)
  if((s.bag?.tailwind??0)<spec.stock)return M.v11Orders.craft(s,'tailwind',14)
}
export function finance(M,ctx,prior,start,spec,log){
  return v=>{
    if(v.round<start||v.round>=spec.stop)return prior(v)
    const allow=transaction()
    let driver,n=0
    return {next(live=v){
      if(!driver&&n++<6){
        const s=M.v4Visible(live)
        const a=provision(M,s,spec)
        if(a&&allow(a)){
          const e={stage:'sentry',round:v.round,reason:'reserve',action:a}
          log.push(e);ctx.notify(e)
          return a
        }
      }
      driver??=prior(live)
      return driver.next(live)
    }}
  }
}
export function stock(M,ctx,model,{controller,start,spec},log){
  const prior=spec.ratio?raid(M,ctx,model,{controller,start:spec.raid,spec},log):
    previousDriver(M,ctx,model,controller)
  return finance(M,ctx,prior,start,spec,log)
}
export function run(opts={}){
  const jobs=[['path',2,9,1,0,0],['cheap',3,12,2,0,0],
    ['east',2,9,2,18,.63],['cover',3,11,1,19,.52],['early',1,9,2,17,.54]]
  return trials(stock,jobs.map(([arm,start,fund,n,raid,ratio])=>({id:'1-74',arm,start,
    spec:{fund,stock:n,stop:34,raid,ratio,span:17,remote:true,march:false}})),revision,opts)
}
if(import.meta.main)run(choices())
