// One new map at a time. Freeze both routes before opening any results.
// All arms and seats are paid for independently of the predictions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {actor,menu} from './mistvale-evolution-inlet-grid.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {queue} from './mistvale-evolution-inlet-variety-bank.mjs'
import {context,learn,compare} from './mistvale-evolution-inlet-variety-learn.mjs'

function playMap(M,mask,map,model,config,dir,key,verify){
  const group=domain(map.config)
  const base=runOne(M,mask,map,null,'base',dir,key,null,verify,verify)
  const rows=map.seats.map(seat=>({seat,results:{base:terminal(base.one.data,seat)},links:{base:base.link}}))
  for(const a of model.order){
    if(a==='base')continue
    for(const row of rows){
      const {seat}=row
      const {one,link}=runOne(M,mask,map,seat,a,dir,key,actor(group,a,config),verify,verify)
      assert.deepEqual([one.data.combat,one.data.repairs],[base.one.data.combat,[]])
      for(const t of one.orders[seat])assert.deepEqual(one.data.trace[t.offset],[seat,t.round,t.action])
      row.results[a]=terminal(one.data,seat)
      row.links[a]=link
    }
    console.log(JSON.stringify({i:map.i,a,wins:rows.map(r=>r.results[a].win)}))
  }
  return rows
}
export async function run(limit,mode){
  assert.ok(['run','verify','follow'].includes(mode)&&Number.isSafeInteger(limit)&&limit>0&&limit<=1080)
  const verify=mode==='verify'
  const pending=join(home,'..','inlet-variety-bank','verified.json')
  while(mode==='follow'&&!existsSync(pending))await wait(10000)
  const revision=version([...sources('mistvale-evolution-inlet-variety.mjs'),'mistvale-evolution-inlet-continuation-bank.mjs'])
  const root=join(home,'variety',revision)
  const bank=await queue(),past=stages(184,197),history=new Map(),config=past.at(-1).plan.config
  const add=(map,rows)=>{
    const g=domain(map.config)
    assert.deepEqual(rows.map(t=>t.seat),map.seats)
    assert.ok(rows.every(t=>Object.keys(t.results).length===menu(g).length&&menu(g).every(a=>t.results[a])))
    if(!history.has(g))history.set(g,[])
    history.get(g).push({i:map.i,x:context(map.config),results:rows.map(t=>t.results)})
  }
  validate([...past.flatMap(t=>t.plan.maps),...bank.maps],'search')
  for(const {plan,rows} of past)for(const map of plan.maps)add(map,rows.filter(t=>t.i===map.i))
  const spec={revision,bank:bank.key,old:past.map(t=>t.stamp),split:'search',config}
  write(root,'plan',spec,verify)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),release=verify?()=>{}:lock(root)
  try{
    let chain=digest(spec)
    const totals={}
    console.log(JSON.stringify({revision,chain,limit,mode}))
    for(const [j,map] of bank.maps.slice(0,limit).entries()){
      const g=domain(map.config),name='map-'+(j+1)
      const model=learn(history.get(g),context(map.config),menu(g))
      const plan={chain,group:g,model,map,split:'search'},key=digest(plan),dir=join(root,String(map.i))
      const closed=existsSync(join(root,name+'.json'))
      write(dir,'plan',plan,closed||verify)
      if(!closed)console.log(JSON.stringify({j,i:map.i,g,player:model.player,order:model.order}))
      const rows=closed&&!verify?get(dir,'rows'):playMap(M,mask,map,model,config,dir,key,verify)
      const stats=compare(model,rows.map(t=>t.results))
      for(const [k,n] of Object.entries(stats))totals[k]=(totals[k]??0)+n
      const report={j,i:map.i,key,chain,hash:digest(rows),stats,totals}
      write(dir,'rows',rows,closed||verify)
      write(root,name,report,closed||verify)
      chain=digest(report)
      add(map,rows)
      console.log(JSON.stringify({j,i:map.i,stats,totals}))
    }
  }finally{mask.close();undo();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??1080),process.argv[3]?.replace(/^--/,'')??'run')
