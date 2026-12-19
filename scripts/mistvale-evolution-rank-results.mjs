// Paired, retrospective comparisons on one immutable generation. No output
// of a candidate can affect the eligibility of a board or its assignment.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {cohorts} from './mistvale-evolution-rank-panel.mjs'
import {dir} from './mistvale-evolution-rank-games.mjs'
import {compare} from './mistvale-evolution-rank-stats.mjs'

export const arms=['ranked','random','guided']
export function merge(group,plan,pair,guide,results){
  assert.equal(plan.cohort,group)
  assert.equal(guide.group,group)
  assert.equal(guide.key,plan.key)
  assert.deepEqual(Object.keys(guide.sources).sort(),['45','6',...cohorts].filter(k=>k!==group).sort())
  assert.ok(!Object.values(guide.sources).includes(plan.key))
  assert.equal(digest(plan),pair.key)
  assert.equal(digest(guide),results.key)
  const n=plan.schedule.length
  for(const set of [guide.schedule,pair.rows,results.games])assert.equal(set.length,n)
  return plan.schedule.map(({ranked,random,draw,...info},i)=>{
    const {choice,program,...other}=guide.schedule[i]
    const {ranked:a,random:b,...meta}=pair.rows[i]
    assert.deepEqual(info,other)
    assert.deepEqual({...info,draw},meta)
    assert.equal(info.stage+'-'+info.i,info.id)
    assert.ok(group.includes(String(info.stage)))
    assert.ok(info.origin&&info.menu)
    for(const k of [draw,choice.index])assert.ok(Number.isSafeInteger(k)&&k>=0&&k<info.count)
    const guided=[results.games[i]]
    const row={...info,group,draw,prediction:choice.index,ranked:a,random:b,guided}
    for(const [arm,expected] of Object.entries({ranked:ranked.program,random:random.program,guided:program})){
      assert.equal(row[arm].length,1)
      const t=row[arm][0]
      assert.equal(t.stream,0)
      assert.deepEqual(t.program,expected)
    }
    return row
  })
}
export function analyze(rows){
  const stats={}
  for(const [left,right] of [['ranked','random'],['guided','random'],['guided','ranked']]){
    const report=compare(rows.map(t=>({...t,ranked:t[left],random:t[right]})))
    stats[left+'Vs'+right[0].toUpperCase()+right.slice(1)]={left,right,...report}
  }
  const ids={},unique={}
  for(const a of arms){
    ids[a]=rows.filter(t=>t[a][0].win).map(t=>t.id)
    unique[a]=rows.filter(t=>t[a][0].win&&arms.every(k=>k===a||!t[k][0].win)).map(t=>t.id)
  }
  const won=[...new Set(arms.flatMap(k=>ids[k]))]
  const union={ids,unique,won,remaining:rows.length-won.length,
    actions:rows.reduce((n,t)=>n+arms.reduce((m,k)=>m+t[k][0].actions,0),0),
    candidates:rows.reduce((n,t)=>n+t.count,0)}
  return {stats,union}
}
export function summarize(verify=false){
  const inputs={},rows=[]
  for(const group of cohorts){
    const load=(arm,name)=>read(join(dir,arm,group,name+'.json'))
    const plan=load('paired','plan'),pair=load('paired','outcomes')
    const guide=load('guided','plan'),results=load('guided','outcomes')
    inputs[group]={paired:digest(pair),guided:digest(results),excluded:plan.excluded}
    rows.push(...merge(group,plan,pair,guide,results))
  }
  const result={key:digest(inputs),inputs,...analyze(rows),rows}
  write(dir,'summary',result,verify)
  return result
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'}}})
  const {key,stats,union}=summarize(v.verify)
  console.log(JSON.stringify({key,union,stats:Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,v.all]))}))
}
