import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {branch,design as original,experiment,id} from './mistvale-evolution-relief-hard-games.mjs'
import {reinforce,run as stage} from './mistvale-evolution-relief-hard-fourth.mjs'
import {options} from './mistvale-evolution-expedition-end-policy.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
export {id,branch,experiment,reinforce,front}
export const home=join(root,'training/mistvale/evolution/detach-hard')
const revision=version([import.meta.url,...['relief-hard-fourth','relief-hard-games','sentry-hard-games','expedition-end-policy',
 'rally-field-policy'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function parent(arm='archer'){
  return {[id]:branch(stage({verify:true}),id,arm,'base')}
}
export function design(roots,plans,rev=revision){
  const db=original(roots,plans,{revision,rev})
  db.dir=join(home,db.key)
  for(const t of db.all)t.file=join(db.dir,t.task.arm,t.job.id+'.json.gz')
  return db
}
export function firingOrder(M,live,c,lord,spec){
  const shots=options(M,live,c,lord,{risk:0,position:0})
  const network=new Map()
  for(const q of shots){
    const id=q.u.id
    if(!network.has(id))network.set(id,new Set())
    network.get(id).add([q.from.x,q.from.y].join('/'))
  }
  // Use the least flexible lane first, or leave the direct lane open
  // for the next attacker. Rebuild the board after every counterattack.
  const score=t=>{
    const lane=Math.abs(t.from.x-lord.x),space=network.get(t.u.id).size
    const weak=M.stats(t.u).reach<4&&M.stats(t.u).attacks[t.attack].magic!==true
    return t.out+.01*t.here+spec.width*lane+(weak?spec.first:0)-(spec.tight||0)*space
  }
  const choice=shots.sort((a,b)=>score(b)-score(a)||a.u.id-b.u.id)[0]
  return {choice,lanes:[...network].map(([u,cells])=>[u,[...cells]])}
}
export function salvo(M,ctx,prior,round,spec,log){
  let firing=false,pending
  const send=(action,reason,more={})=>{
    const e={action,reason,stage:'sentry',round,...more}
    ctx.notify(e);log.push(e)
    return action
  }
  return {next(live){
    if(firing){
      const s=M.v4Visible(live)
      if(pending){
        const a=pending
        pending=null
        if(M.preview(s,a.id,a.target,a.attack))return send(a,'shot')
      }
      const c=front(M,s),lord=c.foes.find(u=>u.type==='leader')
      if(lord){
        const {choice:t,lanes}=firingOrder(M,live,c,lord,spec)
        if(t){
          const hit={kind:'attack',id:t.u.id,target:lord.id,attack:t.attack}
          const q={hp:lord.hp,lanes,expected:t.out}
          if(t.here)return send(hit,'shot',q)
          pending=hit
          return send({kind:'move',id:t.u.id,x:t.from.x,y:t.from.y,z:0},'lane',q)
        }
      }
      firing=false
    }
    const a=prior.next(live)
    if(a.kind==='use'&&a.item==='tailwind')firing=true
    return a
  }}
}
export function crossing(M,ctx,model,{controller,start,spec},log){
  const prior=reinforce(M,ctx,model,controller.base,log)
  return v=>v.round===start?salvo(M,ctx,prior(v),v.round,spec,log):prior(v)
}
export function run(opts={}){
  const plans=[['leave',1,0],['narrow',1,6],['weak',1,40]].map(([arm,width,first])=>({id,arm,start:37,spec:{width,first}}))
  return experiment(design(parent(),plans),crossing,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
