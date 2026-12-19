// Account for the continuations each method selected, even if a loss was
// discarded by preferred() or another arm already computed the same game.
// No controllers, replays or training are run.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs,isDeepStrictEqual} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version,root} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {weights} from './mistvale-evolution-mandate-arena.mjs'
import {inspect} from './mistvale-evolution-mandate-play.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'

const revision=version([import.meta.url,...['mandate-arena','mandate-play','mandate-learn',
  'mandate-league','routing-games','fork-play','joint-compare'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const count=(xs,f)=>xs.filter(f).length
const sum=(xs,f)=>xs.reduce((v,t)=>v+f(t),0)
const methods=['fixed','retry']

export function charge({base,original,proof},data,results){
  const {seat}=proof.row
  function receipt(g){
    assert.equal(g.terrain,base.terrain)
    assert.equal(g.combat,base.combat)
    const t=terminal(g,seat)
    return {result:t,own:g.result.commands[seat]}
  }
  const common=receipt(base)
  assert.deepEqual(common.result,results.shared)
  const out={common}
  for(const method of methods){
    const arm=data.picks[method]
    if(!arm){
      assert.deepEqual(results[method],common.result)
      out[method]=null
      continue
    }
    assert.equal(common.result.win,false)
    const game=arm===3?original:data.played[arm]
    const attempt=receipt(game)
    assert.deepEqual(preferred(common.result,attempt.result),results[method])
    const offer=data.events.find(t=>t.arms.includes(arm))
    assert.ok(offer&&Number.isSafeInteger(offer.offset)&&offer.offset>=0)
    let prefix=0
    while(prefix<Math.min(base.trace.length,game.trace.length)&&
      isDeepStrictEqual(base.trace[prefix],game.trace[prefix]))prefix++
    assert.ok(prefix>=offer.offset)
    // The engine's archival hash preserves property insertion order.
    // {id,order} and {order,id} still represent one identical order.
    const unchanged=prefix===base.trace.length&&prefix===game.trace.length
    const identicalHash=attempt.result.hash===common.result.hash
    if(identicalHash)assert.ok(unchanged)
    if(unchanged)assert.deepEqual(game.result,base.result)
    else {
      assert.equal(base.trace[prefix][0],seat)
      assert.equal(game.trace[prefix][0],seat)
      assert.equal(base.trace[prefix][1],game.trace[prefix][1])
    }
    out[method]={...attempt,arm,source:arm===3?'original':'played',
      matchesLive:arm===data.picks.live,matchesEntry:arm===data.picks.previous,
      offer:offer.offset,prefix,unchanged,identicalHash}
  }
  assert.equal(!!out.fixed,!!out.retry)
  if(out.fixed?.arm===out.retry?.arm)assert.deepEqual(out.fixed,out.retry)
  const trace=t=>(t.arm===3?original:data.played[t.arm]).trace
  if(out.fixed)out.sameTrace=isDeepStrictEqual(trace(out.fixed),trace(out.retry))
  return out
}

export function summarize(rows){
  const base={games:rows.length,actions:sum(rows,t=>t.common.result.actions),
    own:sum(rows,t=>t.common.own),wins:count(rows,t=>t.common.result.win),
    timeouts:count(rows,t=>t.common.result.timeout)}
  const attempted=rows.filter(t=>t.fixed)
  const compare={both:attempted.length,sameArm:count(attempted,t=>t.fixed.arm===t.retry.arm),
    sameTrace:count(attempted,t=>t.sameTrace),
    gained:count(attempted,t=>!t.fixed.result.win&&t.retry.result.win),
    lost:count(attempted,t=>t.fixed.result.win&&!t.retry.result.win)}
  function bill(k){
    const a=attempted.map(t=>t[k])
    const actions=sum(a,t=>t.result.actions),own=sum(a,t=>t.own),wins=count(a,t=>t.result.win)
    return {attempts:a.length,actions,own,extra:wins,timeouts:count(a,t=>t.result.timeout),
      unchanged:count(a,t=>t.unchanged),unchangedActions:sum(a,t=>t.unchanged?t.result.actions:0),
      identicalHash:count(a,t=>t.identicalHash),serializationOnly:count(a,t=>t.unchanged&&!t.identicalHash),
      knownOriginal:count(a,t=>t.source==='original'),matchesLive:count(a,t=>t.matchesLive),
      matchesEntry:count(a,t=>t.matchesEntry),prefix:sum(a,t=>t.prefix),
      games:base.games+a.length,totalActions:base.actions+actions,totalOwn:base.own+own,
      covered:base.wins+wins,byArm:Object.fromEntries([1,2,3,4].map(arm=>{
        const subset=a.filter(t=>t.arm===arm)
        return [arm,{n:subset.length,extra:count(subset,t=>t.result.win),unchanged:count(subset,t=>t.unchanged),
          actions:sum(subset,t=>t.result.actions),own:sum(subset,t=>t.own)}]
      }))}
  }
  const fixed=bill('fixed'),retry=bill('retry')
  assert.equal(retry.covered-fixed.covered,compare.gained-compare.lost)
  return {base,fixed,retry,compare}
}

function group(w,index){
  const folder=join(w.home,'dev-'+index),get=k=>read(join(folder,k+'.json'))
  const plan=get('plan'),summary=get('summary'),records=get('rows')
  const {env,book}=readPanel('dev',index)
  assert.deepEqual(plan,{index,id:w.id,source:book.hash,model:w.key})
  assert.equal(summary.key,digest(plan))
  assert.equal(summary.hash,digest(records))
  assert.equal(records.length,108)
  const rows=env.input.tasks.map((task,j)=>{
    const {row,data}=load(env,task)
    assert.deepEqual(row,book.rows[j])
    assert.ok(!w.used.has(row.terrain))
    const job={base:data.shared??data.base,original:data.base,proof:env.input.load(task)}
    const file=packed(join(folder,'games',j+'.json.gz'))
    const key=digest([summary.key,j,row.link])
    assert.equal(file.link,digest([key,file.data]))
    const checked=inspect(job,file.data,w)
    assert.deepEqual({...checked,j,link:file.link},records[j])
    return {index,...task,terrain:row.terrain,control:row.link,link:file.link,
      ...charge(job,file.data,checked.results)}
  })
  const stats=summarize(rows)
  for(const k of methods){
    assert.equal(stats[k].covered,summary.result.all.arms[k].wins)
    assert.equal(stats[k].attempts,summary.brief.cost)
  }
  return {rows,stats,source:digest(summary)}
}
export function audit(indices=[22],verify=false){
  assert.ok(indices.length&&indices.every((k,i)=>[22,23].includes(k)&&(!i||k>indices[i-1])))
  const w=weights(),sources=[],rows=[],groups={}
  for(const index of indices){
    const r=group(w,index)
    sources.push(r.source)
    rows.push(...r.rows)
    groups[index]=r.stats
  }
  assert.equal(new Set(rows.map(t=>t.terrain)).size,36*indices.length)
  const plan={revision,id:w.id,model:w.key,indices,sources,method:[
    'Each method is charged the full shared game plus its selected retry on the same eligible lost seats, even when the retry loses or exactly reproduces the shared commands.',
    'Actions count all seats. Own counts commands by the tested seat. Prefix counts all common commands before divergence, including the whole trace for an unchanged game.',
    'Unchanged compares ordered command arrays with object field order ignored and confirms the final state. IdenticalHash requires the original order-sensitive archival hash.',
    'Arm 3 uses the precomputed original. Other retries use the selected played trace. Match counts with live and Entry can overlap. Reuse saves work in the experiment but never discounts one arm.',
    'Costs are full-game command counts, not CPU or wall time. No post-hoc arm selection or equal-action-budget claim.'
  ]}
  const key=digest(plan),folder=join(root,'training/mistvale/evolution/mandate-cost',key)
  const summary={key,hash:digest(rows),groups,stats:summarize(rows)}
  write(folder,'plan',plan,verify)
  write(folder,'rows',rows,verify)
  write(folder,'summary',summary,verify)
  return {folder,summary}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{indices:{type:'string',default:'22'},verify:{type:'boolean'}}})
  const {folder,summary}=audit(v.indices.split(',').map(Number),v.verify)
  console.log(folder)
  console.log(JSON.stringify(summary.stats))
}
