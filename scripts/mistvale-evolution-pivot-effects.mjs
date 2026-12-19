// Direction is a priority over opponents. A handoff with no issued
// order is a different intervention from an actual recruitment.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {home,get} from './mistvale-evolution-pivot-source.mjs'
const revision=version([import.meta.url,...['pivot-zero','pivot-direction','pivot-policy','council-games',
  'pivot-source','campaign-stats','fork-play'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export function issued(t,data,k){
  const stage=k==='muster'?'pivot-reinforce':'pivot-drive'
  const events=data.events.filter(e=>e.stage===stage)
  const count=name=>events.filter(e=>e.action.kind===name).length
  for(const e of events)assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
  return {orders:events.length,heals:count('skill'),recruits:count('recruit'),moves:count('move'),
    wind:events.filter(e=>e.action.kind==='use'&&e.action.item==='tailwind').length}
}
export function effect(r){
  if(r.cut===null)return 'unchanged'
  const a=r.issued.muster
  if(!a.orders)return 'handoff'
  if(a.recruits)return a.heals?'both':'recruit'
  return a.heals?'heal':'economy'
}
function readTrial(key,fetch){
  assert.match(key,/^[a-f0-9]{64}$/)
  const dir=join(home,'direction',key),rows=get(dir,'rows'),s=get(dir,'summary')
  assert.equal(digest(get(dir,'plan')),key)
  assert.equal(s.hash,digest(rows))
  const list=get(dir,'trials')
  assert.equal(s.trials,digest(list))
  for(const t of rows){
    const {proof,env}=fetch(t)
    const orders={}
    let observed
    for(const arm of ['muster','counter','weak']){
      if(t.players===2&&arm==='weak')continue
      const {game,link,request}=packed(join(dir,arm,t.i+'-'+t.seat+'.json.gz'))
      assert.equal(request,digest([key,proof,env.config.policy,arm]))
      assert.equal(link,digest([request,game]))
      assert.equal(link,list.find(r=>r.i===t.i&&r.seat===t.seat&&r.arm===arm).link)
      assert.deepEqual(terminal(game.data,t.seat),t.results[arm])
      const a=game.log[0]
      assert.equal(a?.round??null,t.cut)
      const first=(a?.aims??[]).toSorted((a,b)=>a.side-b.side)
      observed??=first
      assert.deepEqual(observed,first)
      orders[arm]=issued(t,game.data,arm)
    }
    t.issued=orders
    t.observed=observed
    t.effect=effect(t)
    const p=observed.map(f=>f.press)
    t.spread=p.length>1?Math.max(...p)-Math.min(...p):null
  }
  return rows
}
export function run(keys,verify=false){
  const fetch=input(),rows=keys.flatMap(k=>readTrial(k,fetch))
  const names=['stay','counter','weak','muster']
  const multi=rows.filter(t=>t.players>2)
  const result=t=>t.results
  const by=(xs,fn)=>Object.fromEntries(Object.entries(Object.groupBy(xs,fn)).map(([name,g])=>{
    const wins=Object.fromEntries(names.map(k=>[k,g.filter(t=>result(t)[k].win).length]))
    const flips=(a,b)=>g.filter(t=>t.results[a].win&&!t.results[b].win).length
    return [name,{n:g.length,wins,plus:flips('muster','stay'),minus:flips('stay','muster'),
      counterOnly:flips('counter','weak'),weakOnly:flips('weak','counter')}]
  }))
  const plan={revision,keys},key=digest(plan),dir=join(home,'effects',key)
  const search=report(rows.map(t=>({...t,results:t.retry})),['pressure',...names.slice(1)])
  const summary={key,hash:digest(rows),play:report(rows,names),multi:report(multi,['stay','weak','counter','muster']),search,
    switches:by(rows,t=>t.effect),spread:by(multi,t=>t.spread===null?'none':t.spread<.05?'close':'apart')}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  const {switches,spread}=summary
  console.log(JSON.stringify({key,switches,spread,retry:search.all.arms,head:summary.multi.all.pairs.counterVsWeak}))
}
if(import.meta.main)run(process.argv[2].split(','),process.argv.includes('--verify'))
