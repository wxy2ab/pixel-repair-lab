// One process, one assigned physical seat per SEARCH board. Entry n is
// scored against the prediction committed before its first native order.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {runOne,opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,save,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {queue} from './mistvale-evolution-inlet-advance-bank.mjs'
import {names,fixed,crossed,timing,choose,opening,example} from './mistvale-evolution-inlet-ground-transfer-learn.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-ground-transfer-play.mjs')])
const bank='6f907dc3ea00350f61682b952493b21209c0754ef248f9b36352e6c1b5e07a33'
const limited=m=>!!m.config.townLimits?.actions
export function assignments(maps){
  validate(maps,'search')
  assert.equal(maps.length,48)
  const counts=new Map()
  const schedule=maps.map(m=>{
    const {i,seat,players,config:c}=m
    assert.ok([3,4].includes(players)&&m.seats.includes(seat))
    assert.ok(c.mode==='city'&&c.victory==='eliminate'&&[3,4].includes(c.size))
    const group=[players,limited(m)?'limited':'open',c.size,c.fog].join('/')
    const rep=(counts.get(group)??0)+1
    counts.set(group,rep)
    return {i,seat,group,rep}
  })
  assert.equal(counts.size,24)
  for(const n of counts.values())assert.equal(n,2)
  // Two rounds of 24, one per stratum. Preserve bank order within a round.
  return schedule.sort((a,b)=>a.rep-b.rep)
}
export function setup(){
  const {groups:maps,key:source}=queue()
  eq(source,bank)
  const schedule=assignments(maps)
  const plan={revision,bank,split:'search',engine:environment(),opponent,maps,schedule,names,fixed,crossed,
    open:names.slice(1).map(k=>timing(k,false)),limited:names.slice(1).map(k=>timing(k,true)),
    study:'first public frame, prior complete boards only; live 1 of 5, search 2 of 4; immutable order'}
  const key=digest(plan),dir=join(home,'..','inlet-ground-transfer','series',key)
  return {key,dir,plan}
}
export function assess(pages){
  const stats={maps:pages.length,trials:0,unique:0,wins:0,base:0,live:0,search:0,fixed:0,crossed:0,
    gained:0,dropped:0,vsFixed:0,missFixed:0,rescued:0,unwon:0,byArm:Object.fromEntries(names.map(k=>[k,0]))}
  for(const {rows,pick} of pages){
    const unique=rows.filter(t=>!t.alias)
    const hit=set=>rows.some(t=>t.y.win&&set.includes(t.arm))
    const base=hit(['base']),live=hit([pick.live]),search=hit(pick.search.slice(0,2)),control=hit(fixed)
    stats.trials+=rows.length
    stats.unique+=unique.length
    stats.wins+=unique.filter(t=>t.y.win).length
    stats.base+=+base;stats.live+=+live;stats.search+=+search;stats.fixed+=+control;stats.crossed+=+hit(crossed)
    stats.gained+=+(live&&!base);stats.dropped+=+(!live&&base)
    stats.vsFixed+=+(search&&!control);stats.missFixed+=+(!search&&control)
    stats.rescued+=+(!base&&hit(names));stats.unwon+=+!hit(names)
    for(const t of rows)stats.byArm[t.arm]+=+t.y.win
  }
  return stats
}
function label(item,map,arm,prior,rows){
  const {one,link,receipt}=item,{data,orders,observations}=one,{seat}=map
  verifyTrace(data)
  const y=terminal(data,seat),commands=orders[seat]
  eq([receipt.n,receipt.hash,receipt.repairs],[data.trace.length,y.hash,0])
  for(const e of commands)eq(data.trace[e.offset],[seat,e.round,e.action])
  const diff=prior?difference(data.trace,prior.trace):null
  if(prior){
    eq(data.combat,prior.combat)
    if(diff){
      eq([diff.was[0],diff.now[0]],[seat,seat])
      assert.ok(diff.now[1]>=timing(arm,limited(map)).start)
    }
    eq(!diff,y.hash===prior.hash)
  }
  const alias=rows.find(t=>t.y.hash===y.hash)?.arm??null
  const paid=commands.filter(t=>['recruit','hireHero'].includes(t.action.kind))
  const mark=stage=>observations.filter(t=>t.value.stage===stage).map(t=>t.value)
  return {arm,link,y,alias,diff,combat:data.combat,recomputed:y.win&&!alias,orders:commands.length,
    purchases:paid.map(t=>[t.round,t.action.hero??t.action.type]),switchAt:mark('decision').find(e=>e.decision!=='gather')??null,
    handoff:mark('handoff').find(e=>e.stop)?.round??null,screen:mark('screen').length,reservations:mark('reservation').length}
}
export function run(mode='--audit',limit=48){
  assert.ok(['--prepare','--run','--audit','--verify','--rerun'].includes(mode))
  assert.ok(Number.isSafeInteger(limit)&&limit>0&&limit<=48)
  const {key,dir,plan}=setup(),write=['--run','--prepare'].includes(mode),audit=mode==='--audit'
  const release=write?lock(dir):()=>{},pages=[],model=[]
  const exists=k=>existsSync(join(dir,k+'.json'))
  const stopped=()=>write&&existsSync(join(dir,'STOP'))
  let undo,mask,M,chain=key
  try{
    save(dir,'plan',plan,!write)
    console.log(JSON.stringify({dir,key,pid:process.pid,mode,limit}))
    if(mode==='--prepare')return
    if(!audit){M=native();undo=installKnownForts(M);mask=protectedView(M)}
    for(const assignment of plan.schedule.slice(0,limit)){
      const n=pages.length+1,{i,seat}=assignment,map=plan.maps.find(t=>t.i===i)
      const sealed=exists('sealed-'+n),pending=[]
      if(stopped())break
      const before=digest(model)
      const freeze=(x,pick)=>{
        eq([x.players,x.limited,pick.trained],[map.players,limited(map),n-1])
        eq(pick,choose(model,x))
        save(dir,'pick-'+n,{chain,assignment,before,x,pick},!write||sealed)
      }
      let base,x,pick
      for(const arm of names){
        const stamp='trial-'+n+'-'+arm,logged=exists(stamp)
        if(audit&&!sealed&&!logged||stopped())break
        const call=(verify,again)=>runOne(M,mask,map,seat,arm,dir,key,opening(model,arm,freeze),verify,again)
        const item=audit||mode==='--run'&&logged?verified(dir,key,map,seat,arm):
          call(!write||sealed||logged,mode==='--rerun')
        const {one}=item,event=one.observations[0]
        eq([event.value.stage,event.offset],['opening',one.data.trace.findIndex(t=>t[0]===seat)])
        if(arm==='base'){
          x=event.value.x;pick=event.value.pick
          // A finished native receipt must always have a prior frozen pick.
          assert.ok(exists('pick-'+n))
        }
        eq(event.value,{stage:'opening',x,pick})
        freeze(x,pick)
        const row=label(item,map,arm,base,pending)
        base??=one.data
        if(write&&!logged&&row.recomputed)eq(call(true,true).link,row.link)
        save(dir,stamp,{chain,n,i,seat,before,row},!write||sealed)
        pending.push(row)
        if(!logged||audit&&!sealed)console.log(JSON.stringify({n,i,seat,arm,win:row.y.win,rounds:row.y.rounds,
          alias:row.alias,paid:row.purchases.length,switched:row.switchAt?.x?.round,link:row.link}))
      }
      if(pending.length<names.length||audit&&!sealed)break
      model.push(example(x,pending))
      const after=digest(model)
      const page={chain,n,...assignment,before,x,pick,rows:pending,after}
      pages.push(page)
      save(dir,'model-'+n,model,!write||sealed)
      const seal={page,stats:assess(pages)}
      save(dir,'sealed-'+n,seal,!write)
      chain=digest(seal)
      if(!sealed)console.log(JSON.stringify({chain,n,live:pick.live,top2:pick.search.slice(0,2),...seal.stats}))
    }
    const summary={key,chain,model:digest(model),all:assess(pages),
      open:assess(pages.filter(t=>!t.x.limited)),limited:assess(pages.filter(t=>t.x.limited))}
    if(pages.length===48&&(!audit||exists('summary')))save(dir,'summary',summary,!write)
    console.log(JSON.stringify(summary))
    return {dir,key,pages,model,summary}
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(process.argv[2],Number(process.argv[3]??48))
