import assert from 'node:assert/strict'
import {M} from './mistvale-v1312-runtime.mjs'
import {archives} from './audit-mistvale-v1310.mjs'
import {panel as ten} from './mistvale-v1310-data.mjs'
import {panel as eleven} from './mistvale-v1311-data.mjs'
import {panel,json,write} from './mistvale-v1312-data.mjs'
import {ranked} from './ranks-mistvale-v1312.mjs'
import {assess,regression} from './assess-mistvale-v1312.mjs'
import {usage} from './arena-mistvale-v1311.mjs'
import {summary} from './mistvale-v138-maps.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {schedule,load} from './arena-mistvale-v1312.mjs'
import {sha,src} from './mistvale-parallel.mjs'
const result=t=>t.result.winner===t.seat?'win':t.result.reason==='timeout'?'timeout':'loss'
function study(base,final){
  const transition={},changes=[]
  const status=t=>result(t)!=='timeout'?result(t):t.result.outAt[t.seat]==null?'alive':'out'
  const stats=rows=>({...summary(rows),usage:usage(rows),
    losses:rows.reduce((n,t)=>n+t.result.losses[t.seat],0),
    winningRounds:rows.filter(t=>result(t)==='win').map(t=>t.result.rounds)})
  for(const [i,t] of final.entries()){
    const pair=result(base[i])+'->'+result(t)
    transition[pair]=(transition[pair]??0)+1
    if(status(base[i])!==status(t))changes.push({seed:t.config.seed,seat:t.seat,sides:t.config.sides,
      prior:status(base[i]),current:status(t),oldOut:base[i].result.outAt[t.seat],newOut:t.result.outAt[t.seat]})
  }
  return {base:stats(base),final:stats(final),transition,changes,paired:paired(final,base)}
}
export function isolation(){
  const historic={},registry=archives(historic)
  const add=(key,rows)=>registry.register(key,rows.map(t=>({...t,seat:t.seat??0})))
  for(const k of ['train/1','train/2','school','holdout','confirmation','head/base','transfer/base'])
    add('q-v1310/'+k,ten(k).filter(r=>!k.endsWith('/base')||!r.seat))
  for(const k of ['train','school','holdout','exam','head/base','transfer/base'])
    add('q-v1311/'+k,eleven(k).filter(r=>!k.endsWith('/base')||!r.seat))
  for(const k of ['train','exam','extra','confirmation','head/base','transfer/base'])
    add('q-v1312/'+k,panel(k).filter(r=>!k.endsWith('/base')||!r.seat))
  return registry.summary
}
export async function audit(){
  const files={}
  for(const key of ['train','exam','extra','confirmation','features/train','features/holdout','ranks/original','ranks/train','ranks/previous','ranks/exam']){
    files[key]=json(key).sha
    panel(key)
  }
  const fit=json('fit')
  assert.deepEqual(fit.weights,M.v1312Weights)
  assert.equal(fit.sha,sha(src(new URL('../games/mistvale/v1312-weights.js',import.meta.url))))
  const previous=regression(ranked('previous')),exam=assess(ranked('exam'))
  const pilot=assess(ranked('exam'),json('pilot').weights)
  const confirmation=assess(panel('confirmation'))
  assert.equal(previous.final.negative,previous.newLosses.length+previous.cases.filter(k=>k.current<0).length)
  const losses=json('losses'),timeout=json('timeout')
  assert.equal(losses.losses.length,previous.cases.length)
  for(const r of losses.losses){
    const item=previous.cases.find(t=>t.map===r.map&&t.seat===r.seat&&t.round===r.turn)
    assert.ok(item&&item.cast===r.cast.id&&Math.abs(item.previous-r.delta.score)<.001)
  }
  for(const key of ['losses','timeout'])files[key]=sha(JSON.stringify(json(key)))
  const inventory=isolation()
  const combined=()=>({base:[],pilot:[],final:[]})
  const overall={fresh:combined(),history:combined()},league={},interim={}
  const recovered=[]
  for(const key of ['head','transfer','old-head','old-transfer']){
    const legacy=key.startsWith('old-'),id=key.replace('old-','')
    const get=async arm=>{
      if(legacy&&arm==='base')return eleven(id+'/final')
      const path=key+'/'+arm,meta=json(path)
      const rows=panel(path)
      assert.equal(meta.digest,await load(arm))
      assert.deepEqual(rows.map(({i,config,seat})=>({i,config,seat})),schedule(key))
      assert.deepEqual(meta.usage,usage(rows))
      files[path]=meta.sha
      return rows
    }
    const base=await get('base'),first=await get('pilot'),final=await get('final')
    const all=legacy?overall.history:overall.fresh
    all.base.push(...base);all.pilot.push(...first);all.final.push(...final)
    league[key]=study(base,final)
    interim[key]=study(base,first)
    if(legacy)for(const g of timeout.games.filter(c=>c.league===id)){
      const t=final.find(u=>u.config.seed===g.seed&&u.seat===g.seat)
      recovered.push({seed:g.seed,seat:g.seat,prior:g.all.end.status,current:result(t),out:t.result.outAt[t.seat]})
    }
  }
  assert.equal(recovered.length,6)
  for(const [k,v] of Object.entries(overall)){
    league[k]=study(v.base,v.final)
    interim[k]=study(v.base,v.pilot)
  }
  return {weights:fit.sha,files,inventory,previous,pilot,exam,confirmation,interim,league,recovered}
}
if(import.meta.main){
  const a=await audit()
  write('audit',a)
  console.log('Fresh',a.league.fresh.paired.all)
  const c=a.confirmation
  console.log('Buffs',c.prior.n,c.prior.raw,c.final.n,c.final.raw,c.delta,c.ci)
}
