// A three-unit order can be cast around the middle unit. Bring a third
// shooter inside its radius without sacrificing projected reach after the
// pending refill. The real cast and later shots all recheck the live view.
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {design,id,experiment,branch} from './mistvale-evolution-relief-hard-games.mjs'
import {run as last,second} from './mistvale-evolution-relief-hard-second.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {options} from './mistvale-evolution-expedition-end-policy.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
const revision=version([import.meta.url,...['relief-hard-games','relief-hard-second','rally-field-policy',
  'contact-field','expedition-end-policy'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function cluster(M,c){
  const {s,range}=c,pool=s.commands?.[0],d=M.distance
  if(!pool||pool.used||pool.points<M.commandTypes.charge.cost)return
  const target=c.foes.find(t=>t.type==='leader')
  if(!target)return
  const reach=u=>range.get(u).mp+range.get(u).reach
  const group=c.line.filter(u=>u.hp>0&&!u.acted&&!u.guard&&!u.z&&!u.transport&&
    d(u,target)<=u.mp+reach(u))
  const hits=x=>group.filter(u=>d(u,x)<=1)
  const count=Math.max(0,...c.units.map(t=>hits(t).length))
  let best
  for(const center of c.units.filter(t=>hits(t).length===count)){
    for(const u of group.filter(t=>d(t,center)>1&&t.mp>=d(t,center)-1)){
      for(const p of landings(M,s,u.id,{root:true})){
        if(p.hold||p.special||p.z||d(p,center)!==1||d(p,target)>u.mp-p.cost+reach(u))continue
        const score=count*10-p.cost-d(p,target)*.2
        if(!best||score>best.score)best={action:{kind:'move',id:u.id,x:p.x,y:p.y,z:0},center:center.id,score}
      }
    }
  }
  return best
}
export function coordinated(M,ctx,model,{controller,start,spec},log){
  const old=second(M,ctx,model,controller.source,log)
  return v=>{
    if(v.round!==start)return old(v)
    let checked=false,leader,driver,firing=false,pending
    const issued=new Set()
    const send=(action,reason,more)=>{
      const e={action,reason,stage:'sentry',round:v.round,...more}
      ctx.notify(e);log.push(e)
      return action
    }
    return {next(live=v){
      if(!checked){
        checked=true
        const q=cluster(M,front(M,M.v4Visible(live)))
        if(q){leader=q.center;return send(q.action,'join',{center:leader})}
      }
      if(leader){
        const id=leader,s=M.v4Visible(live)
        leader=null
        const group=M.recipients(s,id,'charge').map(t=>t.id)
        if(group.length>=3)return send({kind:'order',order:'charge',id},'group',{group})
      }
      if(firing){
        const s=M.v4Visible(live)
        if(pending){
          const a=pending
          pending=null
          if(M.preview(s,a.id,a.target,a.attack))return send(a,'repeat-fire')
        }
        const c=front(M,s),t=c.foes.find(u=>u.type==='leader')
        if(t){
          const score=r=>r.out+Math.min(2,(r.u.hp-r.counter)*.09)
          const r=options(M,live,c,t,{risk:0,position:0}).filter(q=>!issued.has(q.u.id))
            .sort((a,b)=>score(b)-score(a))[0]
          if(r){
            const hit={kind:'attack',id:r.u.id,target:t.id,attack:r.attack}
            issued.add(r.u.id)
            if(r.here)return send(hit,'repeat-fire')
            pending=hit
            return send({kind:'move',id:r.u.id,x:r.from.x,y:r.from.y,z:0},'prioritize')
          }
        }
        firing=false
      }
      driver??=old(live)
      const a=driver.next(live)
      if(a.kind==='use'&&a.item==='tailwind'&&spec.reorder)firing=true
      return a
    }}
  }
}
export function run(opts={}){
  const roots={[id]:branch(last({verify:true}),id,'line','source')}
  const choices=['triad','order'].map(arm=>({id,arm,start:37,spec:{reorder:arm==='order'}}))
  return experiment(design(roots,choices,revision),coordinated,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
