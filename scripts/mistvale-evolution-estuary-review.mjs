// External evaluation is read only. Outcomes never enter either fitter.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {home} from './mistvale-evolution-estuary-series.mjs'
import {setup} from './mistvale-evolution-estuary-league.mjs'
import {lookup} from './mistvale-evolution-estuary-choose.mjs'

const source='a98533ca40ab4339351a099640a4f079b1d5eba26ee1b1e540a93a7c90b1d320'
export function review(verify=false){
  const d=join(home,'series',source),p=get(d,'plan'),r=get(d,'rows'),s=get(d,'summary'),games=get(d,'games')
  const setupPlan=setup()
  assert.deepEqual([digest(p),s.key,s.hash,s.links,s.repairs,p.maps,p.model,p.split,p.source],
    [source,source,digest(r),digest(games),0,setupPlan.maps,digest(setupPlan.model),'dev',setupPlan.source])
  const plan={source,summary:digest(s),revision:version([import.meta.url,'mistvale-evolution-campaign-stats.mjs'])}
  const key=digest(plan),dir=join(home,'review',key)
  write(dir,'plan',plan,verify)
  const csv=[['batch','map','players','seat','fog','size','mode','strategy','before','after','newWin','lostWin',
    'baseRounds','policyRounds','baseTimeout','policyTimeout','baseLosses','policyLosses','baseTrace','policyTrace']]
  const groups={}
  const tapes=new Map()
  for(const t of r){
    const {i,index,seat,players,fog,results:{base:b,policy:a}}=t
    const map=p.maps.find(t=>t.i===i),{config}=map
    assert.deepEqual([index,players,fog],[map.index,map.players,config.fog])
    const pick=lookup(config,setupPlan.model.policy)
    const fetch=(arm,k)=>{
      const path=i+'/'+k+'/'+arm
      if(!tapes.has(path)){
        const {one,receipt,link}=verified(d,source,map,k,arm)
        assert.deepEqual([one.data.hash,one.data.trace.length,one.data.repairs],[receipt.hash,receipt.n,[]])
        const selections=one.observations.filter(t=>t.value.stage==='select')
        if(k!==null&&one.data.trace.some(t=>t[0]===seat)){
          assert.equal(selections.length,1)
          assert.equal(selections[0].value.arm,pick)
        }else assert.equal(selections.length,0)
        tapes.set(path,{hash:receipt.hash,n:receipt.n,link,combat:one.data.combat})
      }
      const tape=tapes.get(path)
      assert.equal(tape.link,t.links[arm])
      return tape
    }
    const x=fetch('base',null),y=fetch('policy',seat)
    assert.deepEqual([x.hash,y.hash,x.combat],[b.hash,a.hash,y.combat])
    csv.push([index,i,players,seat,fog,config.size,config.mode,pick,+b.win,+a.win,+(!b.win&&a.win),+(b.win&&!a.win),
      b.rounds,a.rounds,+b.timeout,+a.timeout,b.losses,a.losses,b.hash,a.hash])
  }
  assert.equal(tapes.size,1152)
  for(const [name,fn] of Object.entries({overall:()=>'all',players:t=>t.players,fog:t=>t.fog,cross:t=>t.players+'/'+t.fog,
    block:t=>Math.floor((t.index-14861)/12)+1,multiplayer:t=>t.players===2?'duel':'ffa/'+t.fog})){
    groups[name]={}
    for(const [k,x] of Map.groupBy(r,fn)){
      const {all}=report(x,['base','policy'])
      groups[name][k]={maps:all.maps,n:x.length,b:all.arms.base.wins,a:all.arms.policy.wins,
        baseTimeout:all.arms.base.timeouts,timeout:all.arms.policy.timeouts,...all.pairs.policyVsBase}
    }
  }
  const summary={key,groups,commands:[...tapes.values()].reduce((n,t)=>n+t.n,0),games:tapes.size,hash:table(dir,'paired',csv,verify)}
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({key,commands:summary.commands,overall:groups.overall,players:groups.players}))
  return summary
}
if(import.meta.main)review(process.argv.includes('--verify'))
