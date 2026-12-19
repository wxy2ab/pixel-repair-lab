// Fit a continuation when the new lines made a kill. Otherwise use
// the earlier incoming-fire deadlines to plan a fresh mounted attack.
import {run} from './mistvale-evolution-inlet-retry.mjs'
import {drive as pair} from './mistvale-evolution-inlet-retry-pair.mjs'
import {drive as horn,save,previous as one} from './mistvale-evolution-inlet-retry-horn.mjs'
import {drive as capital,withPrerequisites,previous as two} from './mistvale-evolution-inlet-retry-capital.mjs'
import {value} from './mistvale-evolution-tideline-hold-timed.mjs'
import {branch} from './mistvale-evolution-tideline-hold-screen.mjs'
import {redirect} from './mistvale-evolution-estuary-hard-trail.mjs'
import {rush} from './mistvale-evolution-estuary-hard-charge.mjs'
import {monitor} from './mistvale-evolution-estuary-force.mjs'
import {styles} from './mistvale-evolution-estuary-contact.mjs'
import {responses,shelter} from './mistvale-evolution-cairn-shelter.mjs'
import {repairs,rebuild} from './mistvale-evolution-cairn-rebuild.mjs'

export const previous='bca2831f8cb07091db2c873147f8beeef1e667ccd3cb4a5aff2d5fc9d0d49372'
const source=new Map([[one,pair],[two,horn],[previous,capital]])
export function menu(history,paid){
  const recent=paid.filter(a=>!a.duplicate)
  const kill=recent.filter(t=>t.report.kills).sort((a,b)=>value(b)-value(a))
  if(kill.length){
    const next=(t,kind,delay,bank)=>{
      const first=t.report.own.find(e=>e.removed)
      return {mode:'relay-'+kind+(bank?'-stock':''),prior:t.link,opening:t.q,source:t.key,
        cut:first.offset+1,after:true,kind,delay,bank,start:first.round,fire:first.round+Number(bank),budget:1}
    }
    const best=kill[0],other=kill.find(t=>t.report.own.find(e=>e.removed).target!==best.report.own.find(e=>e.removed).target)??kill[1]??best
    return [next(best,'bow',false,false),next(best,'rider',true,true),next(other,'far',false,false),next(other,'single',false,true)]
  }
  const hit=recent.map(t=>t.report.early??t.report.alive).sort((a,b)=>a-b)
  const fire=Math.max(5,Math.min(7,hit[Math.floor(hit.length/2)]-2))
  return [
    {mode:'horse',kind:'rider',start:2,fire,budget:1,after:'counter'},
    {mode:'griffin',kind:'single',hero:'orik',start:3,fire,budget:1,after:'wings'},
    {mode:'edge',kind:'bow',start:3,fire,budget:1,edge:true,after:'wings'},
    {mode:'rush',kind:'single',start:3,fire:Math.max(4,fire-1),budget:1,after:'counter'}
  ]
}
export function drive(M,ctx,base,record,risk,q){
  if(!q.prior)return capital(M,ctx,base,record,risk,q)
  const initial=source.get(q.source)(M,ctx,base,record,risk,q.opening)
  const retired=new Set()
  const P=withPrerequisites(M)
  const proxy=Object.create(P,{v7Context:{value:s=>redirect(M.v7Context(s),retired,{delay:q.delay,bias:0})}})
  const fire=rush(proxy,ctx,base,{kind:q.kind,at:q.start,save:0})
  const shot=monitor(M,ctx,fire,record,{...styles.contact.strike,start:q.start,minimum:.40,keep:0})
  const advance=q.bank?save(P,ctx,base,shot,q):shot
  const cover=shelter(M,ctx,advance,risk,responses.brace,record)
  const follow=rebuild(M,ctx,cover,record,{...repairs.split,start:q.start+2})
  return branch(M,initial,follow,q,retired)
}
await run({url:new URL(import.meta.url),main:import.meta.main,stage:'handoff',menu,drive,previous,stop:true})
