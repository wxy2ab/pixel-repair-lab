// Dedicated DEV trial. The complete panel and the deterministic recipe
// for fitting the challenger are registered before even the controls run.
// Until all four arms close, progress pages contain only receipt links.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent,validate} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home,digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {queue} from './mistvale-evolution-inlet-advance-panel.mjs'
import {readModel,liveModel,projected} from './mistvale-evolution-inlet-purse-frozen.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {look} from './mistvale-evolution-inlet-grid-view.mjs'
import {launch} from './mistvale-evolution-inlet-outlook-rank.mjs'
import {root as pilot,previous} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {root as fit,load} from './mistvale-evolution-inlet-advance-fit.mjs'
import {player} from './mistvale-evolution-inlet-advance-policy.mjs'
import {choose} from './mistvale-evolution-inlet-advance-value.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-advance-match.mjs')])
const bank='fb6d6a9d65c6765b2c39d1d5f9efb9a80209b3225b319c1dd5fffb3ac65ef891'
const names=['base','purse','outlook','advance']
const exists=(d,k)=>existsSync(join(d,k+'.json'))
export function setup(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {maps,key}=queue(),purse=readModel(),heads=previous(),source=get(pilot,'plan')
  validate(maps,'dev')
  eq([key,maps.length,source.split,source.candidate,source.jobs.length],[bank,256,'search',digest(heads),91])
  const choices=maps.flatMap(m=>m.seats.map(seat=>projected(purse,m.config,seat)))
  assert.ok(choices.every(k=>['base','foundry','caravan','guild','line'].includes(k)))
  eq(choices.filter(k=>k!=='base').length,113)
  const plan={revision,split:'dev',bank,engine:environment(),opponent,names,old:digest(heads),purse:digest(purse),
    projected:digest(choices),pilot:digest(source),training:'All 91 paired SEARCH opportunities. No DEV tuning.',
    primary:'advanceVsBase, all 512 seats; timeouts count as non-wins. 10000 paired whole-map draws.',
    secondary:['advanceVsPurse','advanceVsOutlook','outlookVsBase'],maps:256,seats:512,physical:1393}
  const id=digest(plan),dir=join(home,'../inlet-advance-match',id)
  return {plan,id,dir,purse,heads,maps}
}
export function statistics(maps,rows){
  eq([maps.length,rows.length],[256,512])
  eq(rows.map(t=>[t.i,t.seat,t.players]),maps.flatMap(m=>m.seats.map(s=>[m.i,s,m.players])))
  const all=report(rows,names).all,subsets={}
  for(const [name,f] of Object.entries({
    strict:c=>c.townLimits.actions===1,more:c=>c.townLimits.actions>1,
    city:c=>c.mode==='city',war:c=>c.mode==='war',fog:c=>c.fog==='all'
  })){
    const ids=new Set(maps.filter(m=>f(m.config)).map(m=>m.i))
    if(ids.size)subsets[name]=report(rows.filter(t=>ids.has(t.i)),names).all
  }
  return {all,subsets}
}
function inspect(t,m,seat,base,arm,choice){
  const {data,observations,orders}=t.one
  eq([t.receipt.repairs,data.repairs,data.combat],[0,[],base.one.data.combat])
  for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
  if(arm==='purse'){
    const a=observations.filter(t=>t.value.stage==='purse')
    eq(a.map(t=>[t.value.arm,t.value.race,t.value.victory]),[[choice,m.config.races[seat],'leaders']])
    eq(data.trace[a[0].offset].slice(0,2),[seat,1])
  }else{
    const start=observations.find(t=>['advance','choice','warning'].includes(t.value.stage))
    if(!start)eq(data.hash,base.one.data.hash)
    else{
      eq(data.trace.slice(0,start.offset),base.one.data.trace.slice(0,start.offset))
      eq(data.trace[start.offset].slice(0,2),[seat,start.value.round])
    }
  }
}
function caseFor(M,mask,s,m,j,phase,chain,mode,model){
  const {dir,heads,purse,id}=s,name=phase+'-'+(j+1)
  const verify=mode!=='--run',closed=exists(dir,name),read=mode==='--read'||(!verify&&closed)
  function play(seat,k,driver){
    return read?verified(dir,id,m,seat,k):runOne(M,mask,m,seat,k,dir,id,driver,verify||closed,mode==='--again')
  }
  const base=phase==='controls'?play(null,'base',null):verified(dir,id,m,null,'base'),links=[]
  let physical=Number(phase==='controls')
  const seats=[]
  for(const seat of m.seats){
    const choice=projected(purse,m.config,seat)
    const results={base:terminal(base.one.data,seat)}
    const menu=phase==='controls'?['purse','outlook']:['advance']
    for(const arm of menu){
      if(arm==='purse'&&choice==='base'){
        results.purse=results.base;links.push(base.link)
        continue
      }
      const driver=arm==='purse'?liveModel(purse,look,a=>actor('leaders/limited/2',a,{})):
        arm==='outlook'?launch(heads):player(heads,x=>choose(model,x))
      const t=play(seat,arm,driver)
      inspect(t,m,seat,base,arm,choice)
      links.push(t.link);physical++
      results[arm]=terminal(t.one.data,seat)
    }
    seats.push({i:m.i,players:2,seat,results})
  }
  const page={id,chain,i:m.i,base:base.link,links,physical}
  save(dir,name,page,verify||closed)
  return {seats,page,closed}
}
export function run(mode){
  assert.ok(['--run','--verify','--again','--plan'].includes(mode))
  const s=setup(),{plan,id,dir,maps}=s,verify=mode!=='--run'&&mode!=='--plan'
  const release=verify?()=>{}:lock(dir)
  let undo,mask
  try{
    console.log(dir)
    save(dir,'plan',plan,verify)
    if(mode==='--plan')return
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=id,physical=0,model
    const rows=[]
    for(const phase of ['controls','candidate']){
      if(phase==='candidate'){
        assert.ok(exists(fit,'seal'),'SEARCH fit incomplete, all controls retained')
        const data=load(),p=get(pilot,'summary')
        eq([p.key,p.totals.n,data.result.heads],[plan.pilot,91,plan.old])
        model=data.model
        const frozen={chain,source:digest(data.result),model}
        save(dir,'frozen',frozen,verify)
        chain=digest(frozen)
      }
      for(const [j,m] of maps.entries()){
        if(!verify&&existsSync(join(dir,'STOP')))return
        const t=caseFor(M,mask,s,m,j,phase,chain,mode,model)
        chain=digest(t.page);physical+=t.page.physical
        if(!t.closed||j%32===31)console.log(JSON.stringify({phase,closed:j+1,physical,chain}))
      }
    }
    eq(physical,plan.physical)
    // Only after both phases are complete, link all paired receipts.
    let parent=id
    for(const phase of ['controls','candidate']){
      if(phase==='candidate')parent=digest(get(dir,'frozen'))
      for(const [j,m] of maps.entries()){
        const t=caseFor(null,null,s,m,j,phase,parent,'--read',model)
        parent=digest(t.page)
        for(const row of t.seats){
          if(phase==='controls')rows.push(row)
          else{
            const prior=rows[2*j+row.seat]
            eq([prior.i,prior.seat,prior.results.base],[m.i,row.seat,row.results.base])
            Object.assign(prior.results,row.results)
          }
        }
      }
    }
    eq(chain,parent)
    const summary={id,chain,physical,hash:digest(rows),...statistics(maps,rows)}
    save(dir,'rows',rows,verify);save(dir,'summary',summary,verify)
    console.log('complete',digest(summary))
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(process.argv[2])
