// Before the shared movement refill, dispatch units too far from the
// primary lord to take part in the impending volley. The same incense
// then serves two fronts. After actual contact recompute legal attacks.
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {design,id,experiment} from './mistvale-evolution-relief-hard-games.mjs'
import {follow} from './mistvale-evolution-relief-hard-rest.mjs'
import {finish,chooseShot,boost} from './mistvale-evolution-relief-hard-aim.mjs'
import {destination} from './mistvale-evolution-relief-hard-rush.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {options} from './mistvale-evolution-expedition-end-policy.mjs'
const revision=version([import.meta.url,...['relief-hard-games','relief-hard-rest','relief-hard-rush',
  'relief-hard-aim','expedition-end-policy','rally-field-policy','outrider-wing'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function route(M,c,goal,primary,sent,delay){
  const distance=M.distance
  const eta=(t,u)=>(distance(t,u)-c.range.get(t).reach)/Math.max(1,c.range.get(t).mp)
  const free=u=>!u.acted&&!u.z&&!u.guard&&!u.transport&&u.hp>0&&u.mp>0&&!sent.has(u.id)
  const choices=c.line.filter(u=>free(u)&&eta(u,primary)>delay&&eta(u,goal)<eta(u,primary)+1)
  return choices.sort((a,b)=>eta(a,goal)-eta(b,goal))
}
export function divide(M,ctx,model,{controller,start,spec},log){
  const parent=finish(M,ctx,model,controller.attack,log)
  return v=>{
    if(v.round<start||v.round>=start+3)return parent(v)
    let driver,active=false,checked=false,pending
    const sent=new Set(),used=new Set()
    const send=(action,reason,extra={})=>{
      const e={stage:'sentry',round:v.round,reason,action,...extra}
      ctx.notify(e);log.push(e)
      return action
    }
    return {next(live=v){
      if(!driver&&v.round===start&&sent.size<spec.n){
        const c=front(M,M.v4Visible(live)),primary=destination(M,c,'large')?.lord
        const goal=c.foes.filter(t=>t.type==='leader'&&t!==primary)
          .sort((a,b)=>M.distance(c.chief,a)-M.distance(c.chief,b))[0]
        if(primary&&goal){
          for(const u of route(M,c,goal,primary,sent,spec.delay)){
            const a=approach(M,live,c,u,goal,0,spec.axis)
            if(a){
              sent.add(u.id)
              return send(a,'split',{goal:goal.id,other:primary.id})
            }
          }
        }
      }
      driver??=parent(live)
      if(active&&v.round>start){
        const s=M.v4Visible(live),c=front(M,s)
        if(pending){
          const a=pending
          pending=null
          if(M.preview(s,a.id,a.target,a.attack))return send(a,'fire')
        }
        const targets=c.foes.filter(t=>t.type==='leader')
        const shots=targets.flatMap(t=>options(M,live,c,t,{risk:.1,position:0})
          .filter(r=>!used.has(r.u.id)).map(r=>({...r,enemy:t.id})))
        if(shots.length){
          if(!checked&&spec.buff){
            checked=true
            const q=boost(M,s,c,shots)
            if(q)return send(q.action,'raise',{group:q.group})
          }
          const p=chooseShot(shots,0)
          used.add(p.u.id)
          const a={kind:'attack',id:p.u.id,target:p.enemy,attack:p.attack}
          if(p.here)return send(a,'fire')
          pending=a
          return send({kind:'move',id:p.u.id,x:p.from.x,y:p.from.y,z:0},'aim',{enemy:p.enemy})
        }
        active=false
      }
      const a=driver.next(live)
      if(a.kind==='use'&&a.item==='tailwind')active=true
      return a
    }}
  }
}
export function run(opts={}){
  const roots=follow('burst')
  const plans=[['swing',8,2,1,true],['concert',8,2,-1,true],
    ['swift',4,2.5,1,false],['forward',10,2.9,-1,false]]
  const choices=plans.map(([arm,n,delay,axis,buff])=>({id,arm,start:36,spec:{n,delay,axis,buff}}))
  return experiment(design(roots,choices,revision),divide,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
