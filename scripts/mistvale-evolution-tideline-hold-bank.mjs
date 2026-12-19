// Keep one round of liquid funds for multiple shots. The staging turn
// spends only on essential healing, sanctuary access or an exposed lord.
import {run} from './mistvale-evolution-tideline-hold.mjs'
import {originalTurn,order,branch} from './mistvale-evolution-tideline-hold-screen.mjs'
import {keys as before} from './mistvale-evolution-tideline-hold-initiative.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'
import {rush} from './mistvale-evolution-estuary-hard-charge.mjs'
import {redirect} from './mistvale-evolution-estuary-hard-trail.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {post} from './mistvale-evolution-estuary-scout.mjs'
import {monitor} from './mistvale-evolution-estuary-force.mjs'
import {styles} from './mistvale-evolution-estuary-contact.mjs'
import {rebuild,repairs} from './mistvale-evolution-cairn-rebuild.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'

export const keys=[...before,'41c239f321eb2f1c0d794418be5ae7919df603e26317d14b7cfe461a9eade72e']
export function menu(history){
  const first=order(history)[0]
  const kill=first.report.own.find(e=>e.removed).round
  const start=Math.max(4,Math.min(6,first.report.hit)-1)
  const plans=[]
  for(const shift of [0,1,2]){
    for(const policy of ['wing','rider','bow','team']){
      const after=!shift
      const at=after?kill:Math.min(kill,start+shift-1)
      plans.push({n:first.n,q:{mode:'bank-'+policy,after,start:at,fire:at+1,policy,move:policy!=='bow',
        spend:policy==='team'||policy==='rider',kind:policy,bias:0,delay:policy!=='rider'}})
    }
  }
  return plans.filter((t,j)=>plans.findIndex(a=>JSON.stringify(t)===JSON.stringify(a))===j)
}
export function save(M,ctx,record,q){
  const stage=live=>{
    let moved=false,n=0
    const round=live.round
    return {next(v=live){
      const b=situation(M,v)
      if(!b||n++>=12)return {kind:'end'}
      const {s,lord}=b,pool=s.commands?.[0]
      let a
      if(q.move&&!moved){
        moved=true
        const c=M.v7Context(s),home=c.map.spawns.find(t=>!t.side&&t.type==='leader')
        if(home)a=post(M,c,home,{radius:10})
      }
      if(!a&&pool&&!pool.used&&pool.points>=M.commandTypes.ward.cost&&M.recipients(s,lord.id,'ward').length&&b.direct)
        a={kind:'order',id:lord.id,order:'ward'}
      if(!a&&lord.hp+12<M.stats(lord).hp)a=M.usable(s,lord,'potion')?M.v11Orders.item(lord,'potion'):
        !s.bag.potion&&M.v11Orders.craft(s,'potion',42)
      if(!a&&q.spend)a=M.v11Orders.build(s,'sanctum',4,1,60)
      if(!a)return {kind:'end'}
      ctx.notify({stage:'bank',round,action:a})
      return a
    }}
  }
  return monitor(M,ctx,stage,record,{...styles.reserve.strike,minimum:.82})
}
export function drive(M,ctx,base,record,risk,p,q){
  const initial=originalTurn(M,ctx,base,record,risk,p),retired=new Set()
  const proxy=Object.create(M,{v7Context:{value:s=>redirect(M.v7Context(s),retired,q)}})
  const reserve=save(M,ctx,record,q)
  const team=['wing','team'].includes(q.policy)
  const plan=team?wings(proxy,ctx,base,{...q,size:q.spend?5:3,wind:true,axis:0}):
    rush(proxy,ctx,base,{...q,at:q.fire,save:0})
  const cover=rebuild(M,ctx,shelter(M,ctx,plan,risk,responses.brace,record),record,repairs.split)
  return branch(M,initial,v=>v.round<q.fire?reserve(v):cover(v),q,retired)
}
await run({url:new URL(import.meta.url),main:import.meta.main,keys,stage:'bank',menu,drive,stop:true})
