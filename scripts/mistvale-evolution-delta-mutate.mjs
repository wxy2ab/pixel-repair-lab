// Failure-guided mutation of complete executable plans. Prioritize distinct
// trajectories. Only the offline scheduler sees the completed game.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {policy} from './mistvale-evolution-delta-policy.mjs'
import {acquire} from './mistvale-evolution-delta-equip.mjs'

const roles={
  aim:{aim:true},horn:{horn:true},plate:{armor:true},
  shield:{guard:true},medic:{guard:true,medic:true}
}
export const styles=['spear','pair','funded','bulwark','veil','ward']
export const budget=24
export function execute(M,ctx,base,record,q){
  const P=masked(visible(M))
  const start=policy(M,ctx,base,record,()=>q.arm)
  return live=>{
    const age=live.round-q.start
    if(age<0||age>=5)return start(live)
    let driver,steps=0
    const role=age<q.delay?q.first:q.next
    return {next(v=live){
      if(!driver&&steps++<18){
        const action=acquire(P,v,roles[role])
        if(action){
          ctx.notify({stage:'sequence',round:v.round,role,action})
          return action
        }
      }
      driver??=start(v)
      return driver.next(v)
    }}
  }
}
export const reason=r=>r.won?'win':r.kills?'hold':r.own.length?'finish':'reach'
const pairs={
  reach:[['horn','aim'],['aim','horn'],['shield','horn']],
  finish:[['aim','horn'],['horn','aim'],['plate','horn']],
  hold:[['plate','medic'],['aim','shield'],['horn','plate']],
  win:[['aim','horn'],['horn','medic'],['plate','aim']]
}
const openers={
  reach:['pair','spear','funded','veil','ward','bulwark'],
  finish:['funded','veil','pair','spear','bulwark','ward'],
  hold:['ward','bulwark','veil','pair','funded','spear'],
  win:styles
}
function rating(t){
  const r=t.report
  if(r.won)return 10-.018*r.rounds-.007*t.result.losses
  const damage=Math.max(0,...r.own.map(u=>Math.max(0,u.hp-u.left)/Math.max(1,u.hp)))
  return 1.1*r.kills+.2*damage+.1*Number(r.hit!==null)+.015*Math.min(15,r.alive)-.1*Number(r.timeout)
}
export function propose(prior,paid){
  const seen=new Map(),names=new Set(paid.map(t=>JSON.stringify(t.q)))
  for(const t of [...prior,...paid])if(!seen.has(t.result.hash))seen.set(t.result.hash,t)
  const distinct=[...seen.values()].sort((a,b)=>rating(b)-rating(a))
  const top=distinct[0],mode=reason(top.report)
  const j=paid.length
  const collision=j>0&&seen.get(paid.at(-1).result.hash)!==paid.at(-1)
  const parent=collision?distinct[j%distinct.length]:distinct[j%Math.min(4,distinct.length)]
  const ref=parent.q,source=parent.result.hash
  const order=openers[mode],arms=[...new Set([ref.arm,...order])]
  const pool=[]
  function add(arm,start,first,next,delay){
    const q={arm,start,first,next,delay}
    if(!names.has(JSON.stringify(q)))pool.push(q)
  }
  // Exploit a useful precursor on two of three attempts. On the third
  // attempt or after a collision, diversify the opener and the schedule.
  const explore=collision||j%3===2
  const starts=explore?[2,1,4,3]:[3,4,2,1]
  const doses=pairs[mode]
  for(let k=0;k<6;k++)for(let p=0;p<3;p++)for(let a=0;a<4;a++){
    const arm=explore?order[(j+k)%6]:arms[k]
    let [first,next]=doses[(p+Math.floor(j/3))%3]
    if(!explore&&ref.first&&p===0&&ref.first!==next)first=ref.first
    add(arm,starts[(a+j)%4],first,next,2+(j+a)%2)
  }
  if(!pool.length)throw Error('Exhausted plans')
  return {q:pool[0],mode,source,explore,collision}
}
