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
import {methods,shieldnet} from './mistvale-evolution-inlet-shieldnet-garrison-policy.mjs'

import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'

const revision=version([...sources('mistvale-evolution-inlet-shieldnet-garrison.mjs')])
const archive='55b77f9e722c796ed3aeb9f6534601fc703294c79ba4ca285832ce89a22cbe39'
export function picks(cohort){
  const list=cohort.filter(t=>t.uncovered&&!t.decision).sort((a,b)=>a.index-b.index||a.i-b.i||a.seat-b.seat)
  return [...Map.groupBy(list,t=>t.index).values()].map(a=>a[0])
}
function setup(){
  const src=join(home,'../inlet-harbor-rescue',archive),original=get(src,'plan')
  assert.deepEqual([digest(original),original.engine,original.opponent,original.split],[archive,environment(),opponent,'search'])
  const eligible=original.cohort.filter(t=>t.uncovered&&!t.decision)
  const tasks=picks(original.cohort),plans=new Map()
  assert.deepEqual([eligible.length,tasks.map(t=>t.index)],[26,[184,185,186,187,188,189,190,191]])
  for(const t of tasks){
    const {index,i,seat}=t,{key}=original.grids.find(g=>g.index===index),dir=join(root,String(index),key)
    const p=get(dir,'plan'),g=get(root,'batch-'+index),rows=get(dir,'rows')
    assert.deepEqual([digest(p),g.grid,digest(rows),p.config.engine,p.config.opponent,p.parent],
      [key,key,g.hash,original.engine,opponent,parent])
    const r=rows.find(y=>y.i===i&&y.seat===seat)
    assert.equal(r.links.prior,t.link)
    assert.equal(domain(p.maps.find(m=>m.i===i).config),t.group)
    assert.deepEqual(Object.keys(r.results),menu(t.group))
    assert.ok(Object.values(r.results).every(a=>!a.win))
    plans.set(index,{p,r})
  }
  const old={station:'b0d172d116d990c81dbd3c4d855e2e58d84723a752e5d9c851fa246fdc1fc48f',strict:'37354431316572936aaf9138bce9c8f6b5265140141caea17610abe423278f19',renew:'cf50e2746cc5331fbad22a817bb8d0471b817656ddf38dca22a779f7b4f3fe3b',live:'d04bf9f3ef0ff3ec53835dac778c1d2cd0ec04af18d07e4ae7aa27bd702f2cac'}
  const archives=new Map()
  for(const [arm,k] of Object.entries(old)){
    const dir=join(home,'../inlet-shieldwatch-'+(arm==='live'?'renew-live':arm),k)
    const rows=get(dir,'rows'),previous=get(dir,'plan')
    assert.equal(digest(previous),k)
    assert.equal(digest(rows),get(dir,'summary').hash)
    archives.set(arm,{dir,rows,key:k})
  }
  const compare='4cd2659608440a2ebaff857166e8ab52b8f36660e0aa3d7f8ba807e06e00e88b',path=join(home,'../inlet-shieldnet-run',compare)
  const baselines=get(path,'rows')
  assert.equal(digest(get(path,'plan')),compare)
  assert.equal(digest(baselines),get(path,'summary').hash)
  for(const arm of ['pivot','pair'])archives.set(arm,{dir:path,rows:baselines.filter(t=>t.arm===arm),key:compare})
  const anchors=[187,190]
  const plan={revision,archive,old,anchors,compare,split:'search',tasks,methods,engine:original.engine,opponent,eligible:eligible.length,
    selection:'First map/seat per index where all archived grid arms lost and prior had no kill decision.'}
  const key=digest(plan),dir=join(home,'../inlet-shieldnet-garrison',key)
  return {plan,key,plans,dir,archives}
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
  const {plan,key,plans,dir,archives}=setup()
  console.log(key)
  write(dir,'plan',plan,verify)
  const M=native(),restore=installKnownForts(M),mask=protectedView(M),rows=[],controls=[]
  try{
    function play(t){
      const {i,index,seat,ref}=t,{p,r}=plans.get(index),map=p.maps.find(m=>m.i===i)
      const control=verified(join(t.fromResume?source:root,String(index),ref),ref,map,seat,'prior')
      assert.equal(control.link,t.link)
      assert.deepEqual(check(M,map,control.one,seat),control.receipt)
      const report=metrics(M,map,control.one.data,seat,'prior')
      controls.push(priorRow(M,map,t,control,'prior',{link:t.link,result:t.prior,report}))
      for(const [arm,arc] of archives){
        const row=arc.rows.find(a=>a.index===index)
        if(!row)continue
        assert.deepEqual([row.i,row.seat,row.priorLink],[i,seat,t.link])
        const old=verified(arc.dir,arc.key,map,seat,row.arm)
        controls.push(priorRow(M,map,t,old,arm,row))
      }
      const pair=methods.map(arm=>trial(M,mask,dir,key,t,control.one,report,p,r,map,arm,verify))
      rows.push(...pair)
      write(dir,'batch-'+index,pair,verify)
    }
    for(const t of plan.tasks.filter(t=>plan.anchors.includes(t.index)))play(t)
    const proceed=methods.every(arm=>rows.some(t=>t.arm===arm&&t.changed&&t.alerts.some(a=>a.sites>1&&a.assigned.length>=2)))&&rows.some(t=>t.protected||t.alerts.some(a=>a.after.peak<a.before.peak))
    const checkpoint={key,checked:rows.length,proceed,hash:digest(rows),byMethod:methods.map(arm=>[arm,tally(rows.filter(t=>t.arm===arm))])}
    write(dir,'anchors',checkpoint,verify)
    console.log('Anchor check',proceed)
    if(proceed)for(const t of plan.tasks.filter(t=>!plan.anchors.includes(t.index)))play(t)
    const all=[...controls,...rows].sort((a,b)=>a.index-b.index)
    const byArm=Object.fromEntries([...Map.groupBy(all,t=>t.arm)].map(([arm,items])=>[arm,tally(items)]))
    const summary={key,hash:digest(rows),controls:digest(controls),table:exportTable(dir,all),proceed,byArm,
      different:[...Map.groupBy(rows,t=>t.index).values()].filter(a=>a[0].result.hash!==a[1].result.hash).length,
      unique:new Set(rows.map(t=>t.result.hash)).size}
    write(dir,'controls',controls,verify);write(dir,'rows',rows,verify);write(dir,'summary',summary,verify)
    console.log(summary)
  }finally{mask.close();restore()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
