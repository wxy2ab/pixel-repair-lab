// Transfer unchanged slot planning to any archived commander's position
// with at least three forecast firing opportunities at opening or refill.
import {parseArgs} from 'node:util'
import {version} from './mistvale-evolution-jobs.mjs'
import {resume} from './mistvale-evolution-circuit-relief-origin.mjs'
import {drive} from './mistvale-evolution-compass-hard-drive.mjs'
import {compass} from './mistvale-evolution-compass-hard-policy.mjs'
import {schedule} from './mistvale-evolution-beacon-hard-arsenal.mjs'
import {boost} from './mistvale-evolution-relief-hard-aim.mjs'
import {front,design,experiment} from './mistvale-evolution-detach-hard-salvo.mjs'
import {plan,graph} from './mistvale-evolution-detach-hard-planner.mjs'
import {survey} from './mistvale-evolution-detach-hard-survey.mjs'
const revision=version([import.meta.url,...['detach-hard-planner','detach-hard-survey','detach-hard-salvo',
  'compass-hard-drive','compass-hard-policy','beacon-hard-arsenal','relief-hard-aim'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function ranked(rows){
  const bySeat=new Map()
  for(const t of rows){
    const w=t.best
    if(!w||w.total<3||!['open','refill'].includes(w.phase))continue
    const hp=Math.min(w.hp,...t.hits.filter(q=>q.round===w.round&&q.goal===w.goal).map(q=>q.after))
    const score=w.total*100-hp
    if((bySeat.get(t.id)?.score??-Infinity)<score)bySeat.set(t.id,{...t,score})
  }
  return [...bySeat.values()].sort((a,b)=>b.score-a.score)
}
function parent(M,ctx,model,{kind,task}){
  const prior=resume(M,ctx,model,task.controller)
  if(kind==='transfer')return schedule(M,ctx,prior,task.blocks,[])
  if(kind==='drive')return drive(M,ctx,prior,task,[])
  if(kind==='flank')return compass(M,ctx,prior,task,[])
  return prior
}
export function position(M,ctx,model,{controller,start,spec},log){
  const old=parent(M,ctx,model,controller)
  return v=>{
    const base=old(v)
    if(v.round!==start)return base
    let active=spec.phase==='open',used=false,done=false,focus,pending,finish,issued=false
    const send=(action,reason,detail={})=>{
      const e={stage:'sentry',round:v.round,action,reason,...detail}
      ctx.notify(e);log.push(e)
      return action
    }
    return {next(live=v){
      if(!done&&active){
        const s=M.v4Visible(live),c=front(M,s)
        if(pending){
          const a=pending
          pending=null
          if(M.preview(s,a.id,a.target,a.attack))return send(a,'impact')
        }
        const targets=c.foes.filter(t=>t.type==='leader'&&(focus===undefined||t.id===focus))
        const best=targets.map(t=>({t,...plan(M,live,s,t,2,60,spec.shortFirst)}))
          .sort((a,b)=>b.total-a.total||a.t.hp-b.t.hp)[0]
        if(best?.choice&&(used||best.total>=3)){
          const {t,choice:q,scores,slots,total,expanded}=best
          used=true;focus=t.id
          if(!issued){
            issued=true
            const b=boost(M,s,c,graph(M,live,s,t))
            if(b)return send(b.action,'support',{group:b.group})
          }
          const extra={goal:t.id,hp:t.hp,scores,slots,total,expanded}
          const hit={kind:'attack',id:q.u.id,target:t.id,attack:q.attack}
          if(q.here)return send(hit,'volley',extra)
          pending=hit
          return send({kind:'move',id:q.u.id,x:q.from.x,y:q.from.y,z:q.from.z??0},'slot',extra)
        }
        if(used)done=true
        else active=false
      }
      // A precomputed queue can be stale after units have attacked.
      if(done){finish??=ctx.fallback(live);return finish.next(live)}
      const a=base.next(live)
      if(a.item==='tailwind'||a.order==='march'||a.item==='elixir')active=true
      return a
    }}
  }
}
export function setup(){
  const {pool,rows,summary}=survey({verify:true}),roots={},choices=[]
  for(const row of ranked(rows)){
    const source=pool.find(t=>t.link===row.link)
    const {kind,task}=source.controller
    const {controller,blocks,start,bold,from,size,axis,mode,span}=task
    const clean=JSON.parse(JSON.stringify({kind,task:{controller,blocks,start,bold,from,size,axis,mode,span}}))
    roots[row.id]={...source,controller:clean}
    for(const arm of ['output','reach'])choices.push({id:row.id,start:row.best.round,arm,
      spec:{phase:row.best.phase,shortFirst:arm==='reach'}})
  }
  return design(roots,choices,{revision,scan:summary})
}
export function run(opts={}){
  return experiment(setup(),position,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
