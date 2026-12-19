// A follow-up to a regrouping phase. Select a public target, count
// distinct firing positions, allocate a charge, then ask the original
// driver to plan the remainder of the current turn from the new state.
import {version} from './mistvale-evolution-jobs.mjs'
import {trials,options} from './mistvale-evolution-sequence-hard-games.mjs'
import {restricted} from './mistvale-evolution-sequence-hard-menu.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {plan,graph} from './mistvale-evolution-detach-hard-planner.mjs'
import {boost} from './mistvale-evolution-relief-hard-aim.mjs'
const revision=version([import.meta.url,...['sequence-hard-games','sequence-hard-menu','rally-field-policy',
  'detach-hard-planner','relief-hard-aim','expedition-end-policy'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function attack(M,v,spec,focus){
  const s=M.v4Visible(v),c=front(M,s)
  const targets=c.foes.filter(t=>t.type==='leader'&&(!focus||t.id===focus)&&c.units.some(u=>
    !u.acted&&M.distance(u,t)<=u.mp+c.range.get(u).reach))
  const choices=targets.map(lord=>({lord,p:plan(M,v,s,lord,2,48,spec.short)})).filter(x=>x.p.choice)
  choices.sort((a,b)=>b.p.total-a.p.total||a.lord.hp-b.lord.hp)
  if(!choices.length)return
  const {lord,p}=choices[0],t=p.choice
  const meta={goal:lord.id,hp:lord.hp,count:p.total,slots:p.slots,out:t.out}
  if(spec.charge){
    const shots=graph(M,v,s,lord)
    const buff=boost(M,s,c,shots)
    if(buff)return {a:buff.action,reason:'charge',info:{...meta,group:buff.group}}
  }
  const hit={kind:'attack',id:t.u.id,target:lord.id,attack:t.attack}
  if(t.here)return {a:hit,reason:'shoot',info:meta}
  const a={kind:'move',id:t.u.id,x:t.from.x,y:t.from.y,z:t.from.z??0}
  return {a,reason:'slot',pending:hit,info:meta}
}
export function breach(M,ctx,model,task,log){
  const prior=restricted(M,ctx,model,task,log),{spec,start}=task
  return live=>{
    const dt=live.round-start-spec.delay
    if(dt<0||dt>=spec.fire)return prior(live)
    let driver,pending,focus,count=0
    return {next(v=live){
      if(!driver){
        if(pending){
          const a=pending
          pending=null
          if(M.preview(M.v4Visible(v),a.id,a.target,a.attack))return send(ctx,log,v.round,a,'shoot')
        }
        if(count++<10){
          const row=attack(M,v,spec,focus)
          if(row){
            focus=row.info.goal
            pending=row.pending
            return send(ctx,log,v.round,row.a,row.reason,row.info)
          }
        }
        driver=prior(v)
      }
      return driver.next(v)
    }}
  }
}
export const jobs=[
 ['1-125',1,3,5,1,false,false],['1-125',1,3,5,3,false,true],['1-125',1,3,6,2,false,true],
 ['1-125',1,3,6,2,true,false],['1-125',1,3,6,2,true,true],
 ['4-65',0,4,5,5,false,true],['4-65',0,4,5,5,true,false]]
export function run(opts={}){
  return trials(breach,jobs.map(([id,offset,span,delay,fire,short,charge],i)=>({id,offset,arm:'breach-'+i,
    spec:{radius:5,span,delay,fire,short,charge}})),revision,opts)
}
if(import.meta.main)run(options())
