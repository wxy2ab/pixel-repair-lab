// Preserve a proven attack, intervene for one turn and resume the old
// policy from the resulting board. A confirmed elimination is required
// for a post-kill intervention. A miss never triggers it.
import {run} from './mistvale-evolution-inlet-retry.mjs'
import {drive as pair} from './mistvale-evolution-inlet-retry-pair.mjs'
import {drive as horn,previous as one} from './mistvale-evolution-inlet-retry-horn.mjs'
import {drive as capital,withPrerequisites,previous as two} from './mistvale-evolution-inlet-retry-capital.mjs'
import {drive as handoff,previous as three} from './mistvale-evolution-inlet-retry-handoff.mjs'
import {value} from './mistvale-evolution-tideline-hold-timed.mjs'
import {redirect} from './mistvale-evolution-estuary-hard-trail.mjs'
import {rush} from './mistvale-evolution-estuary-hard-charge.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {monitor} from './mistvale-evolution-estuary-force.mjs'
import {styles} from './mistvale-evolution-estuary-contact.mjs'
export const previous='8a944a3f3707f43209df7c84e239c84c8289ba5dde6a4b75f6aa99d7d83223b7'
export const source=new Map([[one,pair],[two,horn],[three,capital],[previous,handoff]])
export function menu(history,paid){
  const best=paid.filter(t=>!t.duplicate).sort((a,b)=>value(b)-value(a))[0]
  const {report:r}=best,kills=r.own.filter(e=>e.removed)
  if(!kills.length){
    const late=Math.min(6,Math.max(4,(r.early??r.alive)-2))
    return ['cloak','mist','ward','strike','horn'].map((kind,j)=>({
      mode:'early-'+kind,source:best.key,origin:best.link,opening:best.q,kind,
      at:j===3?Math.max(4,(r.hit??late)-1):j===4?3:late,count:0
    }))
  }
  return ['cloak','mist','ward','strike','horn','bow'].map((kind,j)=>({
    mode:'brief-'+kind,source:best.key,prior:best.link,opening:best.q,kind,
    cut:kills[0].offset+1,through:kills.at(-1).offset+1,count:kills.length,at:kills.at(-1).round+Number(j===5)
  }))
}
export function protection(M,v,kind){
  const b=situation(M,v)
  if(!b)return
  const {s,lord}=b,{item,lesson,craft,build}=M.v11Orders
  const buy=(k,equip=false)=>M.usable(s,lord,k)?item(lord,k,equip?'equip':'use'):!s.bag[k]&&craft(s,k)
  if(kind==='horn')return !s.bag.skyhorn&&(craft(s,'skyhorn')||build(s,'sanctum',4)||build(s,'capital',2))
  if(kind==='ward'){
    const pool=s.commands?.[0]
    if(pool&&!pool.used&&pool.points>=M.commandTypes.ward.cost&&M.recipients(s,lord.id,'ward').length)
      return {kind:'order',id:lord.id,order:'ward'}
    return lesson(s,lord,'vigor')||lesson(s,lord,'ironhide')
  }
  if(kind==='mist')return !lord.tonic&&buy('veilmist')||lesson(s,lord,'footwork')
  return !lord.gear&&buy('cloak',true)||lord.gear==='cloak'&&lesson(s,lord,'temper')||
    lord.hp+10<M.stats(lord).hp&&buy('potion')
}
export function relay(M,ctx,initial,burst,retired,q){
  let watch,active=false
  return live=>{
    let driver,count=0,intercept=false
    return {next(v=live){
      if(watch){
        if(!M.v4Visible(v).units.some(t=>t.id===watch.id&&t.hp>0))retired.add(watch.side)
        watch=null
      }
      if(!active&&v.round>=q.at&&retired.size>=q.count){
        active=true
        driver=null
        intercept=true
      }
      if(intercept&&!driver){
        if(['strike','bow'].includes(q.kind))driver=burst(v)
        else if(count++<18){
          const a=protection(M,v,q.kind)
          if(a){ctx.notify({stage:'brief',round:v.round,action:a,why:q.kind});return a}
        }
      }
      driver??=initial(v)
      const a=driver.next(v)
      if(a.kind==='attack')watch=M.v4Visible(v).units.find(t=>t.side&&t.type==='leader'&&t.id===a.target)
      return a
    }}
  }
}
export function drive(M,ctx,base,record,risk,q){
  const initial=source.get(q.source)(M,ctx,base,record,risk,q.opening)
  const retired=new Set(),P=withPrerequisites(M)
  const proxy=Object.create(P,{v7Context:{value:s=>redirect(M.v7Context(s),retired,{delay:false,bias:0})}})
  const push=rush(proxy,ctx,base,{kind:q.kind==='bow'?'bow':'rider',at:q.at,save:0})
  const burst=monitor(M,ctx,push,record,{...styles.contact.strike,start:q.at,minimum:.22,keep:0})
  return relay(P,ctx,initial,burst,retired,q)
}
await run({url:new URL(import.meta.url),main:import.meta.main,stage:'brief',menu,drive,previous,stop:true})
