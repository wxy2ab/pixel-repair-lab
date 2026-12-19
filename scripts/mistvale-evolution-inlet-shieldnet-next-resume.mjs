import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {prefix} from './mistvale-evolution-inlet-finish-origin.mjs'
import {root,source,parent,menu} from './mistvale-evolution-inlet-grid.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {shieldnet} from './mistvale-evolution-inlet-shieldnet-garrison-policy.mjs'

import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'


const revision=version([...sources('mistvale-evolution-inlet-shieldnet-next.mjs')])
const indices=[192,193],groups=['leaders/open/3','leaders/open/4']
function setup(){
  const byBatch=new Map(),tasks=[]
  for(const index of indices){
    const {grid}=get(root,'batch-'+index),dir=join(root,String(index),grid),p=get(dir,'plan')
    assert.deepEqual([digest(p),p.index,p.config.engine,p.config.split,p.config.opponent,p.parent],[grid,index,environment(),'search',opponent,parent])
    byBatch.set(index,{grid,p,dir})
    for(const group of groups){
      const map=p.maps.filter(m=>domain(m.config)===group).sort((a,b)=>a.i-b.i)[0]
      assert.deepEqual(map.seats,Array.from({length:map.players},(_,i)=>i))
      for(const seat of map.seats){
        const prior=p.tasks.find(t=>t.i===map.i&&t.seat===seat).items.find(t=>t.arm==='prior')
        assert.equal(prior.from,'prior')
        tasks.push({index,grid,group,map,i:map.i,seat,players:map.players,ref:prior.link?p.stamp.key:grid,fromResume:!!prior.link})
      }
    }
  }
  assert.equal(tasks.length,14)
  const plan={arm:'keep',revision,split:'search',tasks,selection:'Minimum map ID in each of leaders/open/3 and leaders/open/4, full rotation in #192 and #193 independently of any result.',engine:environment(),opponent}
  const key=digest(plan),dir=join(home,'../inlet-shieldnet-next',key)
  return {dir,key,plan,byBatch}
}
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
function trial(M,mask,dir,key,t,old,report,p,r,map,arm,verify){
  const {i,index,seat,players}=t
  const drive=(...args)=>shieldnet(...args,p.config.player,arm)
  const {one,receipt,link}=runOne(M,mask,map,seat,arm,dir,key,drive,verify,false)
  const d=one.data,prior=old.data,common=prefix(prior.trace,d.trace),changed=d.hash!==prior.hash
  assert.deepEqual([d.repairs,d.combat,d.hash,receipt.n],[[],prior.combat,receipt.hash,d.trace.length])
  const orders=one.orders[seat].filter(t=>t.stage==='command/shieldnet')
  for(const e of one.orders[seat])assert.deepEqual(d.trace[e.offset],[seat,e.round,e.action])
  const cut=one.observations.find(t=>t.value.stage==='decision')?.offset??Infinity
  assert.ok(orders.every(t=>t.offset<cut))
  const alerts=one.observations.filter(t=>t.value.stage==='shieldnet').map(({offset,value:v})=>{
    const {sites,...rest}=v
    assert.ok(offset<cut&&v.before.cost>=v.after.cost&&v.assigned.length<=(6))
    assert.equal(new Set(v.assigned.map(z=>z.id)).size,v.assigned.length)
    assert.equal(new Set(v.assigned.map(z=>z.x+'/'+z.y)).size,v.assigned.length)
    assert.ok(sites.every(t=>Number.isFinite(t.value)&&Number.isFinite(t.screened)))
    const kinds=Object.fromEntries([...Map.groupBy(sites,t=>t.type)].map(([k,a])=>[k,a.length]))
    return {offset,...rest,sites:sites.length,kinds,paths:sites.filter(t=>t.source==='path').length,
      refills:Math.max(0,...sites.map(t=>t.refills??0))}
  })
  if(changed)assert.ok((alerts.some(t=>t.assigned.length&&t.offset<=common)||orders.some(t=>t.offset<=common))&&d.trace[common]?.[0]===seat)
  const result=terminal(d,seat),next=metrics(M,map,d,seat,arm)
  const observed=inspect(M,map,seat,one,next)
  const novel=Object.values(r.results).every(o=>o.hash!==d.hash)
  console.log(index,i,seat,arm,common,orders.length,observed.protected,observed.physical,next.kills,result.win,next.alive)
  return {index,i,seat,players,arm,mode:map.config.mode,fog:map.config.fog,priorLink:t.link,link,common,changed,novel,
    alerts,actions:orders.length,decision:cut===Infinity?null:cut,orders,old:report,result,report:next,...observed}
}
function tally(rows){
  const total=f=>rows.reduce((n,r)=>n+f(r),0)
  return {n:rows.length,wins:total(r=>+r.result.win),alive:total(r=>r.report.alive),assigned:total(r=>+(r.alerts?.some(a=>a.assigned.length)??false)),
    orders:total(r=>r.actions??0),actions:total(r=>r.result.actions),changed:total(r=>+!!r.changed),novel:total(r=>+!!r.novel),
    attacked:total(r=>+(r.report.own.length>0)),attacks:total(r=>r.attacks.length),kills:total(r=>r.report.kills),
    incoming:total(r=>r.hits.length),physical:total(r=>r.physical),screened:total(r=>r.protected),
    matched:total(r=>r.hits.filter(t=>t.matched).length),predicted:total(r=>r.hits.filter(t=>t.predicted).length)}
}
function priorRow(M,map,t,entry,arm,r){
  assert.equal(entry.link,r.link)
  assert.equal(entry.one.data.hash,r.report.hash)
  return {index:t.index,i:t.i,seat:t.seat,arm,link:r.link,result:r.result,report:r.report,...inspect(M,map,t.seat,entry.one,r.report)}
}
function exportTable(dir,rows){
  const headers=['批次','图','座次','策略','胜','主将存活至','主动攻击','击杀敌将','主将受击','其中非魔法远射','满足实际屏护',
    '有站位轮数','实际调位','预测射位与类别命中','射手与射位均命中','完整指令摘要']
  const table=[headers,...rows.map(r=>[r.index,r.i,r.seat,r.arm,+r.result.win,r.report.alive,r.attacks.length,r.report.kills,
    r.hits.length,r.physical,r.protected,r.alerts?.filter(t=>t.assigned.length).length??'',r.actions??'',
    r.alerts?r.hits.filter(t=>t.matched).length:'',r.alerts?r.hits.filter(t=>t.predicted).length:'',r.report.hash])]
  const file=join(dir,'paired.csv'),body='\ufeff'+table.map(x=>x.join(',')).join('\r\n')+'\r\n'
  if(existsSync(file))assert.equal(readFileSync(file,'utf8'),body)
  else writeFileSync(file,body,{encoding:'utf8',flag:'wx'})
  return digest(body)
}

export function run(verify=false){
  const {key:initial,dir:before,byBatch,plan:first}=setup()
  assert.equal(initial,'f7135a077561c9b4da81ffec598918443f084151f7aff575535b0dc43aa8e76a')
  assert.deepEqual(get(before,'plan'),first)
  const failure={index:192,i:6944,seat:3,round:9,command:{kind:'use',item:'elixir',id:24},error:'Illegal FFA command',origin:'Observed uncaught native error in first attempt, no issued repair, no terminal.'}
  const plan={...first,initial,resume:version([...sources('mistvale-evolution-inlet-shieldnet-next-resume.mjs')]),failure}
  const key=digest(plan),dir=join(home,'../inlet-shieldnet-next-resume',key)
  write(dir,'plan',plan,verify)
  console.log(key,plan.tasks.map(t=>[t.i,t.seat]))
  // Commit sample and the frozen controller before loading control outcomes.
  for(const [i,b] of byBatch){
    const rows=get(b.dir,'rows')
    assert.equal(digest(rows),get(root,'batch-'+i).hash)
    b.rows=rows
  }
  const M=native(),restore=installKnownForts(M),mask=protectedView(M),rows=[],controls=[]
  try{
    for(const input of plan.tasks){
      const {map,i,index,seat,ref}=input,{p,rows:gridRows}=byBatch.get(index),r=gridRows.find(z=>z.i===i&&z.seat===seat)
      assert.deepEqual(Object.keys(r.results),menu(input.group))
      const t={...input,link:r.links.prior}
      const control=verified(join(t.fromResume?source:root,String(index),ref),ref,map,seat,'prior')
      assert.equal(control.link,t.link)
      assert.deepEqual(check(M,map,control.one,seat),control.receipt)
      const report=metrics(M,map,control.one.data,seat,'prior')
      assert.deepEqual(terminal(control.one.data,seat),r.results.prior)
      controls.push(priorRow(M,map,t,control,'prior',{link:t.link,result:r.results.prior,report}))
      if(i===failure.i&&seat===failure.seat){
        write(dir,'failure',{...failure,prior:r.results.prior},verify)
      }else{
        const reuse=index===192
        const x=trial(M,mask,reuse?before:dir,reuse?initial:key,t,control.one,report,p,r,map,'keep',reuse||verify)
        rows.push({...x,prior:r.results.prior,origin:reuse?initial:key})
      }
      if(seat===map.players-1)write(dir,'map-'+i,rows.filter(t=>t.i===i),verify)
    }
    const matches=controls.filter(t=>rows.some(r=>r.i===t.i&&r.seat===t.seat))
    assert.equal(matches.length,13)
    const summary={key,hash:digest(rows),controls:digest(controls),priorAll:tally(controls),prior:tally(matches),keep:tally(rows),invalid:1,
      gained:rows.filter(t=>!t.prior.win&&t.result.win).map(t=>[t.i,t.seat]),lost:rows.filter(t=>t.prior.win&&!t.result.win).map(t=>[t.i,t.seat]),
      table:exportTable(dir,[...controls,...rows].sort((a,b)=>a.i-b.i||a.seat-b.seat))}
    write(dir,'rows',rows,verify)
    write(dir,'controls',controls,verify)
    write(dir,'summary',summary,verify)
    console.log(summary)
  }finally{mask.close();restore()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
