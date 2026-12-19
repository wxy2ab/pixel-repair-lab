// Continue the successful opening, then select a few engagements in a
// new window. Re-read visible ranges, spent actions, forecasts, and who
// still needs to protect the commander after each real order.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {parents,design,experiment,run as opening} from './mistvale-evolution-sentry-hard-games.mjs'
import {command} from './mistvale-evolution-sentry-hard-policy.mjs'
import {turn} from './mistvale-evolution-beacon-hard-continuity.mjs'
import {squad} from './mistvale-evolution-circuit-relief-initiative.mjs'
import {front,order,support} from './mistvale-evolution-rally-field-policy.mjs'
import {supply} from './mistvale-evolution-beacon-hard-policy.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {options,mark} from './mistvale-evolution-expedition-end-policy.mjs'
const revision=version([import.meta.url,...['sentry-hard-games','sentry-hard-policy',
  'circuit-relief-initiative','rally-field-policy','beacon-hard-policy','outrider-wing',
  'expedition-end-policy','contact-field'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function detachment(M,c,goal,used){
  const d=M.distance
  const near=c.line.filter(t=>d(t,c.chief)<=6)
  const attackers=c.foes.filter(t=>d(t,c.chief)<=c.range.get(t).reach+c.range.get(t).mp+2)
  const keep=new Set(near.sort((a,b)=>d(a,c.chief)-d(b,c.chief))
    .slice(0,Math.max(3,attackers.length+1)))
  const candidates=c.line.filter(t=>!used.has(t.id)&&!keep.has(t)&&!t.acted&&t.mp>0&&!t.z&&
    !t.transport&&!t.guard&&t.hp>=c.range.get(t).hp*.55&&!c.meta.get(t)?.reach)
  const eta=t=>(d(t,goal)-c.range.get(t).reach)/Math.max(1,c.range.get(t).mp)
  return candidates.sort((a,b)=>eta(a)-eta(b))
}
export function pressure(M,ctx,model,task,log){
  const {controller,start,spec}=task
  const prior=controller.phase?command(M,ctx,model,controller.phase,log):turn(M,ctx,model,controller,[])
  return v=>{
    if(v.round<start||v.round>=start+spec.span)return prior(v)
    let driver,pending,focus,store=0,checked=false,tagged=false
    const moved=new Set(),taken=new Set(),served=new Set()
    const send=(action,reason)=>{
      const e={action,round:v.round,stage:'sentry',reason}
      log.push(e);ctx.notify(e)
      return action
    }
    return {next(live=v){
      if(!driver){
        const s=M.v4Visible(live),c=front(M,s)
        if(pending){
          const a=pending
          pending=null
          if(M.preview(s,a.id,a.target,a.attack))return send(a,'strike')
        }
        if(spec.care&&store<4){
          const a=supply(M,s,c,48)
          if(a){store++;return send(a,'nurse')}
        }
        if(spec.morale){
          if(!checked){
            checked=true
            const a=order(M,s,c,1)
            if(a)return send(a.action,'orders')
          }
          if(served.size<3){
            const a=support(M,s,c,served)
            if(a){served.add(a.id);return send(a,'buff')}
          }
        }
        const d=M.distance
        const dist=t=>Math.min(100,...c.line.map(u=>d(u,t)))
        const lord=c.foes.filter(t=>t.type==='leader').sort((a,b)=>dist(a)-dist(b))[0]
        if(lord&&spec.wing&&taken.size<7){
          const hits=options(M,live,c,lord,{risk:.3,position:.4}).filter(t=>!taken.has(t.u.id))
          if(hits.length){
            if(!tagged){
              tagged=true
              const a=mark(M,live,c,lord,hits)
              if(a)return send(a,'designate')
            }
            const {u,from,attack,here}=hits[0]
            const a={kind:'attack',id:u.id,target:lord.id,attack}
            taken.add(u.id)
            if(here)return send(a,'duel')
            pending=a
            return send({kind:'move',id:u.id,x:from.x,y:from.y,z:0},'breach')
          }
        }
        if(taken.size<(spec.hit??0)){
          const plan=squad(M,s,c,taken,focus)
          if(plan){
            const {first}=plan
            focus=first.hit.target
            taken.add(first.id)
            if(first.move)pending=first.hit
            return send(first.move??first.hit,'volley')
          }
        }
        if(lord&&moved.size<spec.wing){
          for(const u of detachment(M,c,lord,moved)){
            const a=approach(M,live,c,u,lord,0,spec.axis)
            if(a){moved.add(u.id);return send(a,'flank')}
          }
        }
        driver=prior(live)
      }
      return driver.next(live)
    }}
  }
}
export function follow(){
  const roots=parents(),before=opening({verify:true})
  const n=before.rows.findIndex(t=>t.id==='8-92'&&t.arm==='salvo')
  const r=before.rows[n],{data,link}=packed(before.all[n].file)
  assert.equal(r.link,link);assert.ok(r.actual.survived>r.baseline.survived)
  const phase={controller:r.controller,start:r.start,spec:r.spec}
  roots[r.id]={...roots[r.id],controller:{phase},actual:r.actual,data,link}
  return roots
}
const optionsByName={
  flank:{wing:5,axis:1,hit:1,span:10},recover:{care:true,morale:true,span:16},
  clash:{hit:3,wing:0,span:5},strike:{wing:3,axis:-1,hit:2,morale:true,span:8},
}
export function run(options={}){
  const roots=follow()
  const choices=[['8-92',34,'recover'],['1-74',21,'strike'],['8-92',32,'clash'],
    ['2-52',21,'flank'],['1-125',29,'strike'],['8-92',37,'strike'],
    ['1-74',23,'recover'],['2-52',18,'clash']]
  return experiment(design(roots,choices.map(([id,start,arm])=>({id,start,arm,spec:optionsByName[arm]})),
    revision),pressure,options)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
