// Stage the second detachment before the first day of double movement.
// An actor who cannot contribute to the main two-day drive may use the
// refill with the other wing while the first commander continues.
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {design,id,experiment,branch} from './mistvale-evolution-relief-hard-games.mjs'
import {run as split,divide,route} from './mistvale-evolution-relief-hard-divide.mjs'
import {destination} from './mistvale-evolution-relief-hard-rush.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
const revision=version([import.meta.url,...['relief-hard-games','relief-hard-divide','relief-hard-rush',
  'rally-field-policy','outrider-wing'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function twin(M,ctx,model,{controller,start,spec},log){
  const prior=divide(M,ctx,model,controller.twin,log)
  return v=>{
    if(v.round!==start)return prior(v)
    const driver=prior(v)
    const first=new Set(),second=new Set()
    let again=false,finished=false
    return {next(live=v){
      const active=again?second:first
      if(!finished&&active.size<spec.n){
        const c=front(M,M.v4Visible(live)),leader=destination(M,c,'large')?.lord
        const goal=c.foes.find(t=>t.type==='leader'&&t!==leader)
        if(leader&&goal){
          for(const u of route(M,c,goal,leader,active,spec.delay)){
            if(again&&!first.has(u.id))continue
            if(M.distance(u,c.chief)>spec.gate)continue
            const a=approach(M,live,c,u,goal,0,spec.axis)
            if(a){
              active.add(u.id)
              const e={round:v.round,stage:'sentry',reason:again?'repeat':'early',action:a,goal:goal.id}
              ctx.notify(e);log.push(e)
              return a
            }
          }
        }
        finished=true
      }
      const a=driver.next(live)
      if(spec.twice&&a.kind==='use'&&a.item==='tailwind'){
        again=true;finished=false
      }
      return a
    }}
  }
}
export function run(opts={}){
  const roots={[id]:branch(split({verify:true}),id,'swing','twin')}
  const plans=[['close',4,4,1,true,10],['line',7,4,-1,false,14],
    ['early',6,4.5,-1,true,18],['steer',3,4.5,1,false,12]]
  const choices=plans.map(([arm,n,delay,axis,twice,gate])=>({id,arm,start:35,spec:{n,delay,axis,twice,gate}}))
  return experiment(design(roots,choices,revision),twin,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
