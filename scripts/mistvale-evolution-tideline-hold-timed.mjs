// Reopen an actual line where the last living target stayed just out
// of reach. Replicate the previous opening, hand-off and execution, then
// modify only the command budget or formation near the next encounter.
import {run} from './mistvale-evolution-tideline-hold.mjs'
import {drive as screen} from './mistvale-evolution-tideline-hold-screen.mjs'
import {drive as wave} from './mistvale-evolution-tideline-hold-wave.mjs'
import {drive as relay} from './mistvale-evolution-tideline-hold-relay.mjs'
import {rush} from './mistvale-evolution-estuary-hard-charge.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'
import {redirect} from './mistvale-evolution-estuary-hard-trail.mjs'
import {budget} from './mistvale-evolution-delta-mobile.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {rebuild,repairs} from './mistvale-evolution-cairn-rebuild.mjs'
export const keys=['f14a92d1d757ad165cae824172a6630350ff3e0a774a15c931875144ee4bcfdd','520e59e71b9ff87966c8a12365df51426e54971faaa4b5f65643197b72ea05c9','896a38658e75fd473d588df6b8f41843e0b2e772d53eba89c5136ee4f094b949']
const byKey=[screen,wave,relay]
export function value(t){
  const r=t.report
  const groups=[...Map.groupBy(r.own,e=>e.target).values()]
  const score=groups.reduce((a,g)=>a+Math.max(0,...g.map(e=>1-e.left/Math.max(...g.map(e=>e.hp)))),0)
  return 28*r.kills+19*score+8*groups.length+Math.min(20,r.alive)-.5*t.result.losses
}
export function menu(history,paid){
  const list=paid.filter(t=>t.report.kills).sort((a,b)=>value(b)-value(a))
  const best=list[0],other=list.find(t=>t.n!==best.n)??list[1]
  function modify(t,mode,lead=0){
    const r=t.report,last=r.own.filter(e=>e.removed).at(-1)
    const shot=r.own.find(e=>e.offset>last.offset)?.round??last.round+1
    const at=mode==='haven'?Math.max(3,Math.min(last.round,r.early??r.alive)-lead):Math.max(3,shot-lead)
    const start=Math.min(t.q.start,at,history.find(h=>h.n===t.n).report.own.find(e=>e.removed).round)
    const parent=keys.indexOf(t.key)
    return {n:t.n,q:{mode,at,parent,p:t.q,start,after:false,prior:t.link,shot,needed:r.kills}}
  }
  return [modify(best,'power',1),modify(best,'turn'),modify(best,'haven',1),modify(best,'duo'),
    modify(other,'turn'),modify(other,'haven',2),modify(other,'power',1),modify(other,'duo')]
}
export function drive(M,ctx,base,record,risk,p,q){
  const original=byKey[q.parent](M,ctx,base,record,risk,p,q.p)
  const retired=new Set()
  const proxy=Object.create(M,{v7Context:{value:s=>redirect(M.v7Context(s),retired,{bias:0,delay:false})}})
  const fresh=wings(proxy,ctx,base,{start:q.at,fire:q.at,wind:true,axis:-1,size:2})
  const turn=rush(proxy,ctx,base,{at:q.at,save:0,kind:'bow'})
  const relocate=budget(M,ctx,original,{start:q.at,span:4,lane:'lateral',role:'right',mode:'march'})
  const mobile=rebuild(M,ctx,relocate,record,{...repairs.return,start:q.at+3})
  let watch
  return live=>{
    let driver,used=false
    return {next(v=live){
      if(watch){
        if(!M.v4Visible(v).units.some(u=>u.id===watch.id&&u.hp>0))retired.add(watch.side)
        watch=null
      }
      let play=original,view=v
      if(v.round>=q.at){
        if(q.mode==='power'){
          if(v.round<q.shot){
            const commands=v.commands.slice()
            commands[0]={...commands[0],used:true};view={...v,commands}
          }else if(!used&&v.round===q.shot){
            const b=situation(M,v)
            used=true
            if(b){
              const s=b.s,c=M.v7Context(s),pool=s.commands[0]
              const goal=c.ranked.find(t=>t.goal&&!retired.has(t.side))?.goal
              const value=u=>M.stats(u).reach*3+M.stats(u).mp-M.distance(u,goal)
              const u=goal&&c.line.filter(t=>!t.acted&&t.hp>0&&!t.guard).sort((a,b)=>value(b)-value(a))[0]
              if(u&&!pool.used&&pool.points>=M.commandTypes.charge.cost&&M.recipients(s,u.id,'charge').length){
                const action={kind:'order',order:'charge',id:u.id}
                ctx.notify({stage:'timed',action,round:v.round})
                return action
              }
            }
          }
        }else if(q.mode==='haven')play=mobile
        else if(retired.size>=q.needed)play=q.mode==='duo'?fresh:turn
      }
      driver??=play(view)
      const a=driver.next(view)
      if(a.kind==='attack')watch=M.v4Visible(v).units.find(t=>t.side&&t.type==='leader'&&t.id===a.target)
      return a
    }}
  }
}
await run({url:new URL(import.meta.url),main:import.meta.main,keys,stage:'timed',menu,drive,stop:true})
