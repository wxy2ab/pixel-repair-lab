// Stop the old spearhead after a visible lord actually falls, not after
// a round target alone. Use the same personal commander for replacements.
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {design,id,experiment} from './mistvale-evolution-relief-hard-games.mjs'
import {follow,material} from './mistvale-evolution-relief-hard-rest.mjs'
import {finish} from './mistvale-evolution-relief-hard-aim.mjs'
import {command} from './mistvale-evolution-relief-hard-hire.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
const revision=version([import.meta.url,...['relief-hard-games','relief-hard-rest','relief-hard-hire',
  'relief-hard-aim','pressure-hold','rally-field-policy'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function anchor(M,c,reach,range){
  const d=M.distance
  return c.line.filter(u=>!u.guard&&!u.acted&&u.mp>0&&!u.z&&u.hp>0&&d(u,c.chief)<=range&&
    !c.foes.some(f=>d(f,u)<=c.range.get(u).reach+Math.min(reach,u.mp)))
}
export function detain(M,ctx,prior,v,spec,log){
  let driver,trade=false,list
  return {next(live=v){
    if(!driver){
      const s=M.v4Visible(live)
      if(!trade&&spec.buy){
        trade=true
        const q=material(M,s,spec)
        if(q){
          const e={round:v.round,stage:'sentry',reason:'sustain',...q}
          ctx.notify(e);log.push(e)
          return e.action
        }
      }
      list=spec.hold?anchor(M,front(M,s),spec.reach,spec.range).map(u=>u.id):[]
    }
    const view=list.reduce((t,id)=>reserve(t,{round:v.round,id}),live)
    driver??=prior(view)
    const a=driver.next(view)
    if(!list.length||list.every(id=>accepts(M,live,a,id))&&
      !(a.kind==='order'&&a.order==='march'&&!M.recipients(live,a.id,a.order).length))return a
    // Do not use a refill or a march that exists only on a masked view.
    list=[]
    driver=ctx.fallback(live)
    return driver.next(live)
  }}
}
export function recover(M,ctx,model,{controller,start,spec},log){
  const prior=finish(M,ctx,model,controller.attack,log)
  const ordinary=command(M,ctx,model,controller.attack.controller.raid.controller.guard,log)
  let killed=null,target
  return v=>{
    if(v.round<start)return prior(v)
    let driver
    const attack=killed?null:prior(v)
    return {next(live=v){
      if(!killed){
        const s=M.v4Visible(live)
        if(target&&!s.units.some(t=>t.id===target&&t.hp>0))killed=v.round
        else{
          const a=attack.next(live)
          target=a.kind==='attack'&&s.units.some(t=>t.id===a.target&&t.type==='leader')?a.target:null
          return a
        }
      }
      driver??=detain(M,ctx,ordinary,live,{...spec,hold:v.round-killed<spec.span,buy:v.round-killed<12?spec.buy:0},log)
      return driver.next(live)
    }}
  }
}
export function run(opts={}){
  const roots=follow('angle')
  const plans=[['camp',4,1,15,3],['reserve',6,0,18,5],['stand',4,3,13,0],['screen',8,3,15,1]]
  const choices=plans.map(([arm,span,reach,range,buy])=>({id,arm,start:36,spec:{span,reach,range,buy,sell:true}}))
  return experiment(design(roots,choices,revision),recover,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
