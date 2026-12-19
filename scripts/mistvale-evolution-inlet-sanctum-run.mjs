import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne,validate,opponent} from './mistvale-evolution-tideline-base.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {prefix} from './mistvale-evolution-inlet-finish-origin.mjs'

import {baseline} from './mistvale-evolution-inlet-sanctum-origin.mjs'
import {guard,methods} from './mistvale-evolution-inlet-sanctum-policy.mjs'
function inspect(M,map,seat,one,report){
  const game=open(map.config),hits=[],attacks=[],positions=[]
  let last
  const events=new Map(report.incoming.map(e=>[e.offset,e]))
  const proposals=new Map(one.observations.filter(t=>t.value.stage==='shieldnet').map(t=>[t.offset,t.value]))
  try{
    for(const [i,[k,r,a]] of one.data.trace.entries()){
      const units=game.s.units,unit=id=>units.find(t=>t.id===id)
      if(proposals.has(i))last=proposals.get(i)
      if(k===seat&&a.kind==='attack')attacks.push({i,r,id:a.id,target:a.target})
      if(k===seat&&a.kind==='end'&&last&&last.round===r){
        const lord=units.find(t=>t.id===report.lord)
        positions.push({round:r,planned:last.assigned.length,onPost:last.assigned.filter(t=>{
          const u=unit(t.id)
          return u?.x===t.x&&u?.y===t.y
        }).length,lordStationary:lord&&lord.x===last.origin.x&&lord.y===last.origin.y})
      }
      if(events.has(i)){
        const e=events.get(i),u=unit(a.id),l=unit(a.target),w=M.stats(u).attacks[a.attack]
        const distance=M.distance(u,l),kind=w.magic?'magic':distance===1?'close':'physical'
        const protectors=kind==='physical'?units.filter(g=>M.canScreen(u,l,g)).map(g=>g.id):[]
        const matches=last?.sites.filter(t=>t.x===u.x&&t.y===u.y&&t.type===kind)??[]
        hits.push({ordinal:i+1,r,side:k,id:u.id,kind,distance,protectors,refills:e.refills,horns:e.horns,
          from:[u.x,u.y],target:[l.x,l.y],hp:e.hp,left:e.left,matched:matches.length>0,
          predicted:matches.some(t=>t.id===u.id),forecastRound:last?.round??null})
      }
      game.act(a)
    }
    assert.equal(hits.length,report.incoming.length)
  }finally{game.dispose()}
  return {positions,attacks,hits,physical:hits.filter(x=>x.kind==='physical').length,
    protected:hits.filter(x=>x.protectors.length).length}
}

export function assess(M,mask,dir,key,entry,map,seat,arm,drive,verify){
  const {one,link,receipt}=runOne(M,mask,map,seat,arm,dir,key,drive,verify,false)
  const data=one.data,prior=entry.one.data,common=prefix(prior.trace,data.trace)
  assert.deepEqual([data.combat,data.repairs,data.hash,data.trace.length],[prior.combat,[],receipt.hash,receipt.n])
  if(common<Math.min(data.trace.length,prior.trace.length))assert.equal(data.trace[common][0],seat)
  const orders=one.orders[seat]
  for(const e of orders)assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
  const result=terminal(data,seat),report=metrics(M,map,data,seat,arm)
  const audit=inspect(M,map,seat,one,report)
  const alerts=one.observations.filter(t=>t.value.stage==='sanctum').map(({value:v})=>v)
  for(const a of alerts){
    assert.ok(a.after.cost<=a.before.cost)
    assert.equal(new Set(a.posts.map(t=>t.id)).size,a.posts.length)
  }
  const preflights=one.observations.filter(t=>t.value.stage==='refill-preflight')
  for(const {offset,value:v}of preflights)assert.deepEqual(data.trace[offset],[seat,v.round,v.action])
  const labeled=orders.filter(t=>t.stage.startsWith('command/sanctum'))
  const row={i:map.i,seat,arm,link,control:entry.link,common,first:data.trace[common],changed:data.hash!==prior.hash,
    orders:orders.length,any:labeled.length,issued:labeled,alerts,preflights,report,result,...audit}
  console.log(JSON.stringify({i:map.i,seat,arm,common,first:row.first,any:row.any,pre:preflights.length,guards:alerts.filter(t=>t.posts.length>0).map(t=>t.round),screened:row.protected,physical:row.physical,kills:report.kills,out:report.alive,win:result.win,losses:result.losses}))
  return row
}
export function run(verify=false){
  const seat=1,{map,trial}=baseline(1,'base',seat),guild=baseline(1,'guild',seat).trial
  const plan={revision:version([...sources('mistvale-evolution-inlet-sanctum-run.mjs')]),map,seat,split:'search',engine:environment(),opponent,methods,base:trial.link,guild:guild.link}
  const key=digest(plan),dir=join(home,'../inlet-sanctum-run',key)
  write(dir,'plan',plan,verify)
  console.log(key)
  const M=native(),restore=installKnownForts(M),mask=protectedView(M),rows=[]
  try{
    for(const [entry,role] of [[trial,null],[guild,seat]])assert.deepEqual(check(M,map,entry.one,role),entry.receipt)
    for(const [arm,q]of Object.entries(methods)){
      const drive=(...args)=>guard(...args,q)
      const row=assess(M,mask,dir,key,q.guild?guild:trial,map,seat,arm,drive,verify)
      rows.push(row)
      write(dir,arm,row,verify)
    }
    const summary={key,hash:digest(rows),n:rows.length,unique:new Set(rows.map(t=>t.result.hash)).size,
      wins:rows.filter(t=>t.result.win).length,commands:rows.reduce((n,t)=>n+t.result.actions,0)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(summary)
  }finally{mask.close();restore()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
