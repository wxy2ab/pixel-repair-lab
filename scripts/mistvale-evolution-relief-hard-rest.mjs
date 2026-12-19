// A previous attack broke a visible lord. The remaining armies can still
// fight. Price wages and metal anew, and compare continuing the rush to
// ending only that intervention. The original commander shares memory.
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {design,id,experiment,branch} from './mistvale-evolution-relief-hard-games.mjs'
import {run as focus} from './mistvale-evolution-relief-hard-kill.mjs'
import {finish} from './mistvale-evolution-relief-hard-aim.mjs'
import {command} from './mistvale-evolution-relief-hard-hire.mjs'
import {sell} from './mistvale-evolution-beacon-hard-arsenal.mjs'
const revision=version([import.meta.url,...['relief-hard-games','relief-hard-hire','relief-hard-kill',
  'relief-hard-aim','beacon-hard-arsenal'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function material(M,s,spec){
  if(!s.eco)return
  const stock=M.ecoStock(s,0)
  const needs=M.heroOffers(s).some(t=>!t.hired&&t.cell&&(t.cost.metal??0)>stock.metal)
  if(needs&&stock.metal<spec.buy){
    for(const amount of [5,3,1].filter(t=>t<=spec.buy)){
      const action={kind:'economy',op:'buy',type:'metal',amount}
      const q=M.economy.quote(s,action)
      if(q&&s.gold[0]+q.gold>=16)return {action,value:q.gold,metal:stock.metal}
    }
  }
  if(spec.sell){
    const a=sell(M,s)
    if(a&&a.action.type!=='metal')return {action:a.action,value:a.price,metal:stock.metal}
  }
}
export function resume(M,ctx,model,{controller,start,spec},log){
  const attack=finish(M,ctx,model,controller.attack,log)
  const strategy=controller.attack.controller.raid.controller.guard
  const base=command(M,ctx,model,strategy,log)
  return v=>{
    if(v.round<start)return attack(v)
    const prior=spec.stop?base:attack
    if(!spec.buy||v.round>=start+spec.span)return prior(v)
    let driver,checked=false
    return {next(live=v){
      if(!checked){
        checked=true
        const q=material(M,M.v4Visible(live),spec)
        if(q){
          const e={stage:'sentry',round:v.round,reason:'material',...q}
          log.push(e);ctx.notify(e)
          return e.action
        }
      }
      driver??=prior(live)
      return driver.next(live)
    }}
  }
}
export function follow(arm){
  return {[id]:branch(focus({verify:true}),id,arm,'attack')}
}
export function run(opts={}){
  const roots=follow('angle')
  const plans=[['release',true,0,false],['metal',true,5,true],['buy',false,3,true],['market',true,1,true]]
  const choices=plans.map(([arm,stop,buy,sell])=>({id,arm,start:37,spec:{stop,buy,sell,span:10}}))
  return experiment(design(roots,choices,revision),resume,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
