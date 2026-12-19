// Only consume sealed offline runs. The previous benchmark is opened last,
// after predictions, for an exact independent comparison of the 5,184 picks.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {modes,evaluate} from './mistvale-evolution-bay-schedule.mjs'
import {measure,methods,all,family} from './mistvale-evolution-delta-rank-policy.mjs'
import {saved,dir,key,plan} from './mistvale-evolution-delta-rank-search.mjs'
import {benchmark,anchor,grouped,maps,compare,envelope,retry} from './mistvale-evolution-delta-rank-stats.mjs'

const revision=version([import.meta.url,'mistvale-evolution-delta-rank-stats.mjs',
  'mistvale-evolution-delta-rank-policy.mjs','mistvale-evolution-delta-rank-search.mjs'])
const oldKey='49baae0d505fdf1fc865b5241179b58a870974a12167dd95094b49f57ad413c8'
function original(rows){
  assert.equal(rows.length,216)
  const prior=join(root,'training/mistvale/evolution/bay/schedule',oldKey)
  const source=get(prior,'rows'),summary=get(prior,'summary')
  assert.deepEqual([digest(get(prior,'plan')),summary.key,digest(source)],[oldKey,oldKey,summary.hash])
  assert.equal(source.length,rows.length)
  let picks=0
  for(const [j,t] of rows.entries()){
    const b=source[j]
    assert.deepEqual([t.i,t.index,t.players,t.seat],[b.i,b.index,b.players,b.seat])
    assert.equal(anchor(t).hash,b.base.hash)
    for(const method of modes){
      const done=[anchor(t)]
      for(const [k,step] of t.paths[method].path.entries()){
        done.push(t.record.byArm[step.arm])
        assert.deepEqual(step,b.paths[method][k].option)
        assert.deepEqual(evaluate({done}),b.paths[method][k].summary)
        picks++
      }
    }
  }
  assert.equal(picks,5184)
  return {key:oldKey,hash:summary.hash,picks}
}
function collect(last){
  assert.ok(Number.isInteger(last)&&last>=44&&last<=63)
  assert.deepEqual(get(dir,'plan'),plan)
  const rows=[],history=[],folds=[],seen=new Set()
  let previous=key
  for(let index=43;index<=last;index++){
    const batch=saved(index)
    assert.deepEqual(batch.training,{first:43,last:index-1,n:history.length,hash:digest(history),previous})
    const keys=new Set(batch.rows.map(t=>t.terrain))
    assert.equal(keys.size,6)
    for(const k of keys){assert.ok(!seen.has(k));seen.add(k)}
    for(const t of batch.rows){
      assert.equal(t.index,index)
      if(index>43){
        for(const m of methods)for(const n of plan.budgets)
          assert.deepEqual(measure(t.record.byArm,t.paths[m].path.slice(0,n)),t.paths[m].stats[n])
      }else assert.equal(Object.keys(t.paths).length,0)
    }
    previous=digest(batch)
    folds.push({index,hash:previous,training:batch.training.hash,rows:batch.hash})
    rows.push(...batch.rows)
    history.push(...batch.rows.map(t=>t.record))
  }
  const seal={key,folds,hash:digest(history),seats:history.length,maps:seen.size,trials:history.length*all.length}
  if(last===63)assert.deepEqual(get(dir,'verified'),seal)
  return {rows,seal}
}
function table(output,name,rows,verify){
  const file=join(output,name+'.csv')
  assert.ok(rows.every(row=>row.length===rows[0].length&&row.every(x=>!/[",\n\r]/.test(x))))
  const text=rows.map(r=>r.join(',')).join('\n')+'\n'
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8').replaceAll('\r\n','\n'),text)
  else writeFileSync(file,text,{flag:'wx'})
  return {hash:digest(text),rows:rows.length-1}
}
function csv(output,rows,verify){
  const ids=['index','map','players','seat','baseWon']
  const trials=[[...ids,'arm','family','signal','win','timeout','rounds','casualties','actions',
    'duplicateOf','hash','sourceLink']]
  const paths=[[...ids,'method','attempt','arm','family','signal','won','timeout','rounds','casualties',
    'actions','duplicate','prior','accepted','after','score','hash']]
  const summaries=[[...ids,'method','budget','best','steps','accepted','improved','rescued','refined',
    'multi','won','savedRounds','savedCasualties','unique','duplicate','actions']]
  for(const t of rows){
    const id=[t.index,t.i,t.players,t.seat,+anchor(t).win],pool=t.record.byArm
    const first=new Map()
    for(const a of ['base',...all]){
      const e=pool[a]
      trials.push([...id,a,family[a]??'base',e.signal,+e.win,+e.timeout,e.rounds,e.losses,e.actions,
        first.get(e.hash)??'',e.hash,t.links[a]])
      if(!first.has(e.hash))first.set(e.hash,a)
    }
    for(const [m,v] of Object.entries(t.paths)){
      for(const [j,event] of v.stats[6].attempts.entries()){
        const a=event.arm,e=pool[a]
        paths.push([...id,m,j+1,a,family[a],e.signal,+e.win,+e.timeout,e.rounds,e.losses,e.actions,
          +event.duplicate,event.prior,+event.better,event.after,v.path[j].value,e.hash])
      }
      for(const n of plan.budgets){
        const e=v.stats[n]
        summaries.push([...id,m,n,e.best,e.steps,e.accepted.join('|'),e.improved,e.rescued,e.refined,
          e.repeated,e.won,e.rounds,e.losses,e.unique,e.duplicates,e.trialActions])
      }
    }
  }
  return {trials:table(output,'trials',trials,verify),paths:table(output,'paths',paths,verify),
    scores:table(output,'scores',summaries,verify)}
}
function field(rows,intervals){
  return {...benchmark(rows),envelope:envelope(rows),maps:maps(rows),retry:retry(rows),
    contrasts:intervals?compare(rows):null}
}
export function run(last=63,verify=false){
  const {rows,seal}=collect(last),forward=rows.filter(t=>t.index>43)
  const main=rows.filter(t=>t.index>=52)
  const prior=last===63?original(main):null
  const report={revision,source:key,seal:digest(seal),prior,through:last,
    draws:10000,primary:'rank18 vs adaptive, original Bay evaluation window 52..63'}
  const receipt=digest(report),output=join(dir,'report-'+receipt)
  write(output,'plan',report,verify)
  const tables=csv(output,rows,verify)
  const summary={receipt,tables,full:{maps:maps(rows),envelope:envelope(rows)},
    forward:field(forward,last===63),main:main.length?field(main,last===63):null,
    players:grouped(main,t=>t.players,g=>field(g,false)),
    blocks:grouped(main,t=>52+3*Math.floor((t.index-52)/3),g=>field(g,false)),
    batches:grouped(forward,t=>t.index,g=>field(g,false))}
  write(output,'summary',summary,verify)
  const proof={receipt,hash:digest(summary),through:last,prior}
  write(output,'verified',proof,verify)
  const q=summary.main??summary.forward
  const compare=Object.fromEntries(methods.map(m=>[m,plan.budgets.map(n=>{
    const {improved,rescued,preserved,repeated,duplicates}=q.per[m][n]
    return [improved,rescued,preserved,repeated,duplicates]
  })]))
  console.log(JSON.stringify({proof,base:q.base,compare}))
  return {output,summary}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'}}})
  run(Number(v.through??63),v.verify)
}
