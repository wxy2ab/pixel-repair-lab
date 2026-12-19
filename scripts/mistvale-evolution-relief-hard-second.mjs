// Position the next salvo's bonus before the three allies fan out.
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {design,id,branch,experiment} from './mistvale-evolution-relief-hard-games.mjs'
import {boost} from './mistvale-evolution-relief-hard-aim.mjs'
import {run as split,divide} from './mistvale-evolution-relief-hard-divide.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
const revision=version([import.meta.url,...['relief-hard-games','relief-hard-divide','relief-hard-aim',
  'rally-field-policy'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function second(M,ctx,model,{controller,start,spec},log){
  const prior=divide(M,ctx,model,controller.second,log)
  return v=>{
    if(v.round!==start)return prior(v)
    let driver,checked=false
    const swapped=new Set()
    const send=(action,reason)=>{
      const e={stage:'sentry',round:v.round,action,reason}
      log.push(e);ctx.notify(e)
      return action
    }
    return {next(live=v){
      if(!driver){
        const c=front(M,M.v4Visible(live)),{s}=c
        const goal=c.foes.find(t=>t.type==='leader')
        if(goal){
          const ready=c.line.filter(u=>!u.acted&&!u.guard&&!u.z&&u.mp>0&&
            M.distance(u,goal)<=u.mp*2+c.range.get(u).reach)
          if(spec.buff&&!checked){
            checked=true
            const a=boost(M,s,c,ready.map(u=>({u,attack:0})))
            if(a)return send(a.action,'rally')
          }
          if(spec.magic)for(const u of ready.filter(u=>u.hero&&!swapped.has(u.id))){
            const b=M.heroBonds(s,u).find(t=>!t.reason&&!t.type&&t.attacks.some(w=>w.magic&&
              M.distance(u,goal)<=u.mp*2+w.reach))
            if(b){
              swapped.add(u.id)
              return send({kind:'bond',id:u.id,type:b.type,branch:b.branch},'spells')
            }
          }
        }
        driver=prior(live)
      }
      return driver.next(live)
    }}
  }
}
export function run(opts={}){
  const roots={[id]:branch(split({verify:true}),id,'swing','second')}
  const plans=[['rally',true,false],['magic',false,true],['line',true,true]]
  const choices=plans.map(([arm,buff,magic])=>({id,start:37,arm,spec:{magic,buff}}))
  return experiment(design(roots,choices,revision),second,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
