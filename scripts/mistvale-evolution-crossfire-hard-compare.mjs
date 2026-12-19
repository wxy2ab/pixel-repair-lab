// Consolidate all four preselected arms and the later contact ablation.
// Report both actual first contact and fixed windows, including unchanged games.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {inspect} from './mistvale-evolution-sentry-hard-games.mjs'
import {previous,home,replay} from './mistvale-evolution-crossfire-hard-source.mjs'
import {sources,key as baseline} from './mistvale-evolution-crossfire-hard-games.mjs'
import {keys,delta,sealed} from './mistvale-evolution-crossfire-hard-review.mjs'
const revision=version([import.meta.url,...['source','games','gate','policy','review','link']
 .map(t=>'mistvale-evolution-crossfire-hard-'+t+'.mjs')])
export const reports={
  "battery": "7b4b487367c89f1b110dd1b7dd565f4ed8e731e2c79ba0aa347c9620e97746d5",
  "gate": "5b0f11e79793dff296d4167e2880f50d14b2dc77a8e4e24bc34faa39d9fe7003",
  "hold": "69239d3c68950c5ec835a29a05f5718b025bc061188fe5a4c8f71879dce59773",
  "look": "362b7a156a0f862203d7a462f4873b78b7ed589291917e3fbece3da34db39aab"
}
export const link='cb547bb63e31bc6fdd117bb0a90ec23de8bda751f7f92cc1883ee05d2a7ea2b3'
export function compare(verify=false){
  const {roots}=sources()
  const prior=join(home,'source',baseline),observed=read(join(prior,'rows.json'))
  const details=Object.fromEntries(observed.map(t=>[t.id,read(join(prior,t.id+'.json'))]))
  const source={previous,baseline,revision,keys,reports,link}
  const hash=digest(source),dir=join(home,'combined',hash),rows=[]
  write(dir,'plan',source,verify)
  function record(group,sample,row,data){
    const {id,arm,actual,link,start,split}=row,base=details[id]
    assert.equal(data.link,link)
    assert.deepEqual(data.result,sample.data.result)
    const window=Math.max(base.first,start),before=delta(base,window),after=delta(data,window)
    const turn=delta(data,data.first),original=delta(base,base.first)
    const deltaNet=after.net-before.net
    const events=sample.data.events,custom=events.filter(t=>t.stage==='sentry')
    const paired=custom.filter(t=>t.crew?.length>=2).length
    const scout=custom.find(t=>t.reason==='scout')
    const chain=scout?custom.filter(t=>t.reason==='fire').length:0
    const unavailable=events.filter(t=>t.stage==='shift-unavailable').length
    rows.push({id,arm,group,link,key:row.key,start,first:split?.offset??null,changed:!!split,
      trace:sample.data.hash,replay:digest(data),window,before,after,deltaNet,original,turn,
      parentContact:base.first,contact:data.first,paired,chain,unavailable,
      initial:row.baseline.survived,survived:actual.survived,from:row.baseline.rank,rank:actual.rank,
      win:actual.result.win,improved:actual.survived>row.baseline.survived,
      score:actual.survived-row.baseline.survived,controls:custom.length})
  }
  for(const [group,report] of Object.entries(reports)){
    const {games}=sealed(group,roots),d=join(home,'review',report)
    const stats=read(join(d,'rows.json'))
    assert.equal(read(join(d,'summary.json')).hash,digest(stats))
    assert.equal(stats.length,games.length)
    for(const [i,{row,sample}] of games.entries()){
      const data=read(join(d,row.id+'-'+row.arm+'.json'))
      assert.equal(digest(data),stats[i].hash)
      record(group,sample,row,data)
    }
  }
  const root=join(home,link),plan=read(join(root,'plan.json')),summary=read(join(root,'summary.json')),list=read(join(root,'rows.json'))
  assert.equal(link,digest(plan));assert.equal(summary.key,link)
  assert.equal(plan.driver.previous,previous)
  assert.equal(digest(list),summary.hash)
  assert.equal(list.length,plan.targets.length)
  const M=runtime(),undo=installKnownForts(M)
  try{
    for(const [i,task] of plan.targets.entries()){
      const {arm,id}=task,src=roots[id],job=src.job
      const file=join(root,arm,id+'.json.gz'),sample=packed(file)
      assert.equal(src.link,task.parent)
      assert.deepEqual(task.controller,src.controller)
      assert.deepEqual(src.data.trace.slice(0,task.prefix.n),sample.data.trace.slice(0,task.prefix.n))
      const row=inspect({roots},{job,task,file,key:digest([link,task])})
      assert.deepEqual(row,list[i])
      if(row.actual.result.win)assert.deepEqual(read(join(root,'proof-'+arm+'-'+id+'.json')),{key:row.key,link:row.link})
      const tag=id+'-'+arm
      if(!existsSync(join(dir,tag+'.json')))write(dir,tag,replay(M,{job,...sample}),verify)
      record('link',sample,row,read(join(dir,tag+'.json')))
    }
  }finally{undo()}
  write(dir,'rows',rows,verify)
  const actual=rows.filter(t=>t.changed)
  const count=f=>actual.filter(f).length
  const outcome={hash,n:rows.length,changed:actual.length,wins:count(t=>t.win),proof:digest(rows),
    distinct:new Set(rows.map(t=>t.trace)).size,betterNet:count(t=>t.deltaNet>0),
    laterContact:count(t=>t.contact>t.parentContact),earlierContact:count(t=>t.contact<t.parentContact),
    lastsLonger:count(t=>t.score>0),earlierEnd:count(t=>t.score<0),
    betterNetYetEarlierEnd:count(t=>t.deltaNet>0&&t.score<0),rankImproved:count(t=>t.rank<t.from),
    shifted:count(t=>t.unavailable>0)}
  write(dir,'summary',outcome,verify)
  console.log(JSON.stringify(outcome))
  return {dir,outcome,rows}
}
if(import.meta.main)compare(process.argv.includes('--verify'))
