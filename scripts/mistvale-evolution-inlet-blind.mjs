import assert from 'node:assert/strict'
import {isMainThread} from 'node:worker_threads'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {sealed} from './mistvale-evolution-inlet-maps.mjs'
import {comparison} from './mistvale-evolution-tideline-bench.mjs'
import {mode,baseline} from './mistvale-evolution-tideline-base.mjs'
import {incumbent} from './mistvale-evolution-tideline-race.mjs'
import {fit} from './mistvale-evolution-inlet-fit.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {control} from './mistvale-evolution-inlet-field.mjs'
import {choose} from './mistvale-evolution-inlet-model.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'

const url=new URL(import.meta.url)
function drive(M,ctx,base,record,q,{model,player}){
  return control(M,ctx,base,record,player,x=>q.adaptive?choose(model,x):'prior')
}
const run=comparison(url,drive)
if(import.meta.main&&isMainThread){
  const {maps:pool,key:bank}=sealed(),maps=pool.filter(m=>mode(m)==='leaders-open')
  const {key:source,model}=fit(174,true)
  const verify=process.argv.includes('--verify'),again=process.argv.includes('--rerun')
  const revision=version([...sources('mistvale-evolution-inlet-blind.mjs')])
  assert.deepEqual([maps.length,maps.flatMap(t=>t.seats).length],[144,432])
  const parameters={player:incumbent(),model},options={prior:{adaptive:false},learned:{adaptive:true}}
  const plan={revision,source,bank,maps,model:digest(parameters),split:'dev',options,
    contrast:'learnedVsPrior',other:'learnedVsBase',unit:'all seats, whole terrain paired within player counts, timeout = non-win'}
  const key=digest(plan),dir=join(home,'blind',key)
  write(dir,'plan',plan,verify||again)
  console.log(JSON.stringify({key,source,bank}))
  const ref=await baseline(maps,'dev',verify,again)
  const test=await run({ref:ref.key,maps,parameters,options,verify,again})
  const csv=[['batch','map','players','seat','prior','learned','changed','event','round','offset','action','funds','free','gap','risk']]
  const counts={}
  for(const t of test.rows){
    const {i,seat,index,players,results:r}=t,m=maps.find(v=>v.i===i)
    function load(arm){
      const {one,link}=verified(test.dir,test.key,m,seat,arm)
      assert.equal(t.links[arm],link)
      const gate=one.observations.filter(v=>v.value.stage==='decision')
      assert.ok(gate.length<=1)
      return {d:one.data,gate:gate[0]}
    }
    const original=load('prior'),later=load('learned'),e=later.gate
    const arm=e?.value.arm??'none',x=e?.value.x
    if(e){
      assert.equal(arm,choose(model,x))
      assert.equal(original.gate.value.arm,'prior')
      assert.ok(players>2)
      assert.deepEqual({...e,value:{...e.value,arm:'prior'}},original.gate)
      assert.equal(later.d.trace[e.offset-1][2].kind,'attack')
      assert.deepEqual(original.d.trace.slice(0,e.offset),later.d.trace.slice(0,e.offset))
    }else assert.ok(!original.gate)
    if(!e||arm==='prior')assert.deepEqual(r.prior,r.learned)
    const z=counts[arm]??={n:0,wins:0,gained:0,lost:0}
    z.n++;z.wins+=Number(r.learned.win)
    z.gained+=Number(r.learned.win&&!r.prior.win)
    z.lost+=Number(!r.learned.win&&r.prior.win)
    csv.push([index,i,players,seat,+r.prior.win,+r.learned.win,+(r.prior.hash!==r.learned.hash),
      +!!e,e?.value.round??'',e?.offset??'',arm,x?.cash??'',x?.free??'',x?.next??'',x?.hit??''])
  }
  const summary={key,control:ref.key,compare:test.key,counts,csv:table(dir,'triggers',csv,verify||again),results:test.summary}
  write(dir,'summary',summary,verify||again)
  console.log(JSON.stringify({key,counts,primary:test.summary.all.pairs.learnedVsPrior}))
}
