// Consolidate only complete rounds with independent confirmations. The
// intervention trial counts and the eight-stage map counts have distinct
// denominators. A shared discovery is counted exactly once.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-fork-panel.mjs'
import {benchmark} from './mistvale-evolution-fork-benchmark.mjs'
import {report} from './mistvale-evolution-fork-report.mjs'
import {initial} from './mistvale-evolution-fork-optimize.mjs'
import {examples,fit} from './mistvale-evolution-fork-learn.mjs'

const portfolio=join(home,'../portfolio/continuation'),retry=join(home,'retry')
const json=(dir,name)=>read(join(dir,name+'.json'))
const has=(dir,name)=>existsSync(join(dir,name+'.json'))
const item=g=>({hash:g.hash,rounds:g.rounds,losses:g.losses,actions:g.actions,win:g.win})
function line(t){
  return t.chain.map(({point,arm})=>({round:point.round,offset:point.offset,original:point.original,
    arm,orders:point.options[arm]}))
}
export function combine(ids,...sources){
  const pending=new Set(ids),solved={}
  assert.equal(pending.size,ids.length)
  for(const [name,list] of sources)for(const id of new Set(list)){
    if(!pending.delete(id)&&!Object.hasOwn(solved,id))continue
    ;(solved[id]??=[]).push(name)
  }
  return {solved,remaining:[...pending]}
}
export function current(){
  const stamps={},generations=[],retries=[]
  let prior=digest(json(portfolio,'config')),baseline,unresolved,last
  for(let step=1;has(portfolio,'round-'+step);step++){
    const b=json(portfolio,'round-'+step)
    assert.equal(b.parent,prior)
    assert.equal(b.step,step)
    const proof=json(portfolio,'confirmed-'+step)
    assert.equal(digest(proof),b.proof)
    assert.deepEqual(proof,b.trials.filter(t=>t.win).map(({id,link,hash})=>({id,hash,link})))
    assert.equal(b.plan,digest(json(portfolio,'plan-'+step)))
    assert.equal(b.summary.won+b.unresolved.length,1024)
    generations.push(b.summary)
    prior=digest(b)
    if(step===2){baseline=prior;unresolved=b.unresolved}
    last=b
  }
  assert.equal(baseline,'dc5d719c8cd0f0f5eda0e3fb7a27bcd43abd7e2b41a2ebeb5e629da8cf9b70ab')
  stamps.portfolio=prior
  const seen=unresolved.filter(id=>!last.unresolved.includes(id))
  const additions=[]
  if(has(retry,'config')){
    const cfg=json(retry,'config')
    assert.equal(cfg.source,baseline)
    assert.deepEqual(cfg.ids,unresolved)
    prior=digest(cfg)
    for(let n=0;;n++){
      const label=(1+Math.floor(n/11))+'-'+(n%11)
      if(!has(retry,'round-'+label))break
      const b=json(retry,'round-'+label)
      assert.equal(b.prior,prior)
      assert.equal(b.model,digest(json(retry,'model-'+label)))
      const wins=b.results.filter(t=>t?.result.win)
      assert.deepEqual(wins.map(t=>t.link),b.confirmed)
      for(const t of wins)additions.push({id:t.id,link:t.link,steps:line(t),...item(t.result)})
      retries.push(b.summary)
      prior=digest(b)
    }
    stamps.retry=prior
  }
  const study=join(home,'7'),pilot=join(study,'search/block-0')
  const first=json(study,'block-0'),entry=json(pilot,'entry')
  const changes=[],pilotWins=[],rounds=[],models=[]
  const {items,samples}=initial('7',first.rows)
  prior=digest(entry)
  for(let step=1;has(pilot,'round-'+step);step++){
    const b=json(pilot,'round-'+step)
    assert.equal(b.prior,prior)
    // The pilot JSON contains only pre-round examples. Its original round
    // digest was computed after appending the new pairs to the same array.
    // Rebuild and authenticate both stages, including the actual fit.
    const model=json(pilot,'model-'+step)
    assert.deepEqual(model,{prior,table:fit(samples),examples:samples})
    for(const [i,t] of b.results.entries())if(t){
      const {history,id}=items[i]
      const {point,arm}=t.chain.at(-1)
      samples.push(...examples(id,point,{original:history[t.parent].result,[arm]:t.result}))
      history.push(t)
    }
    const before=digest(model),after=digest({...model,examples:samples})
    assert.ok(b.model===after||b.model===before,'Changed pilot round')
    models.push({step,before,after})
    assert.deepEqual(b.confirmations,b.results.filter(t=>t?.result.win).map(t=>t.link))
    for(const [i,r] of b.details.entries()){
      const t=b.results[i]
      if(!t?.result.win)continue
      assert.equal(r.id,'7-'+first.rows[i].i)
      pilotWins.push(r.id)
      if(r.change)changes.push({step,id:r.id,change:r.change,steps:line(t),link:t.link,...item(t.result)})
    }
    rounds.push(b.summary)
    prior=digest(b)
  }
  stamps.pilot=prior
  const union=combine(unresolved,['portfolio',seen],['retry',additions.map(t=>t.id)],['pilot',pilotWins])
  const summary={won:1024-union.remaining.length,remaining:union.remaining.length,
    portfolio:generations.length,hardGroups:retries.length,pilot:rounds.length}
  return {stamps,summary,baseline,...union,generations,retries,additions,
    pilot:{original:entry.original,first:entry.won,models,rounds,changes}}
}

export function publish(){
  const result=current(),dir=join(home,'progress')
  const key=digest(result)
  write(join(dir,'history'),key,result)
  if(!has(dir,'latest')||digest(json(dir,'latest'))!==key){
    save(join(dir,'latest.json'),result)
    console.log(JSON.stringify({key,...result.summary}))
  }
  return result
}
export function complete(){
  for(let k=1;k<=4&&has(join(home,'7'),'block-'+(k-1));k++){
    if(!has(join(home,'7/bench'),'through-'+(k-1)))benchmark({count:k})
    if(!existsSync(join(home,'7','对局分叉-'+k+'.html')))report({count:k})
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{follow:{type:'boolean'}}})
  for(;;){
    complete()
    const {summary:s}=publish()
    if(!v.follow||s.portfolio>=8&&s.pilot>=4&&s.hardGroups>=44&&has(join(home,'7/bench'),'through-3'))break
    await wait(30000)
  }
}
