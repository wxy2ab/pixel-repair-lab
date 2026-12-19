// Do not change real command points. A reserved order means that only
// discretionary prior orders see an already-allocated town command.
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {raid} from './mistvale-evolution-relief-hard-rush.mjs'
import {options} from './mistvale-evolution-expedition-end-policy.mjs'
export function conserve(v){
  if(!v.commands?.[0]||v.commands[0].used)return v
  return {...v,commands:v.commands.map((t,i)=>i?t:{...t,used:true})}
}
export function boost(M,s,c,shots){
  const pool=s.commands?.[0]
  if(!pool||pool.used||pool.points<M.commandTypes.charge.cost)return
  const value=new Map()
  for(const t of shots){
    const strikes=c.range.get(t.u).attacks[t.attack].strikes
    value.set(t.u.id,Math.max(strikes,value.get(t.u.id)??0))
  }
  let best
  for(const u of c.units){
    const group=M.recipients(s,u.id,'charge').filter(t=>value.has(t.id))
    const score=group.reduce((n,t)=>n+value.get(t.id),0)
    if(group.length>=2&&score>(best?.score??0)){
      best={action:{kind:'order',order:'charge',id:u.id},score,group:group.map(t=>t.id)}
    }
  }
  return best
}
export function chooseShot(candidates,penalty){
  const score=t=>t.out-penalty*t.counter+.01*t.here
  return candidates.toSorted((a,b)=>score(b)-score(a)||a.u.id-b.u.id)[0]
}
export function finish(M,ctx,model,{controller,start,spec},log){
  const original=ctx.fallback
  const fallback=(v,...args)=>{
    if(!spec.save||v.round!==start)return original(v,...args)
    const driver=original(conserve(v),...args)
    return {next(live=v){return driver.next(conserve(live))}}
  }
  const prior=raid(M,{...ctx,fallback},model,controller.raid,log)
  return v=>{
    const driver=prior(v)
    if(v.round!==start+spec.delay)return driver
    let ready=false,done=false,checked=false,pending,focus
    const attackers=new Set()
    const send=(action,reason,details)=>{
      const e={round:v.round,action,reason,stage:'sentry',...details}
      ctx.notify(e);log.push(e)
      return action
    }
    return {next(live=v){
      if(ready&&!done){
        const s=M.v4Visible(live)
        if(pending){
          const a=pending
          pending=null
          if(M.preview(s,a.id,a.target,a.attack))return send(a,'burst')
        }
        const c=front(M,s)
        const choices=[]
        for(const t of c.foes.filter(t=>t.type==='leader'&&(!focus||t.id===focus))){
          const shots=options(M,live,c,t,{risk:.2,position:0}).filter(t=>!attackers.has(t.u.id))
          if(shots.length)choices.push({target:t,shots})
        }
        const row=choices.sort((a,b)=>b.shots.length-a.shots.length)[0]
        if(row){
          const {target,shots}=row
          focus=target.id
          if(spec.save&&!checked){
            checked=true
            const buff=boost(M,s,c,shots)
            if(buff){
              const {action,...detail}=buff
              return send(action,'charge',detail)
            }
          }
          if(spec.max){
            const t=chooseShot(shots,spec.risk??0)
            const hit={kind:'attack',id:t.u.id,target:target.id,attack:t.attack}
            attackers.add(t.u.id)
            const q={goal:target.id,hp:target.hp,forecast:t.out}
            if(t.here)return send(hit,'burst',q)
            pending=hit
            return send({kind:'move',id:t.u.id,x:t.from.x,y:t.from.y,z:0},'angle',q)
          }
        }
        done=true
      }
      const a=driver.next(live)
      if(a.kind==='use'&&a.item==='tailwind')ready=true
      return a
    }}
  }
}
