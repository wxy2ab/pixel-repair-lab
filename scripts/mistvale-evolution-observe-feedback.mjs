// Replay each complete rotation with the previous policy and search model.
// A game policy may only accept its first profitable offer. Search can use
// the archived defeat, then condition the next trial on earlier failures.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as source} from './mistvale-evolution-observe-search.mjs'
import {disjoint} from './mistvale-evolution-observe-data.mjs'
import {apply,fitAction} from './mistvale-evolution-observe-action-fit.mjs'
import {vector,order} from './mistvale-evolution-observe-order.mjs'
import {predict} from './mistvale-evolution-observe-learn.mjs'

const revision=version([import.meta.url,...['observe-action-fit','observe-order','observe-search',
  'observe-learn','fork-learn'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(source,'feedback',revision)
const load=(folder,name)=>read(join(folder,name+'.json'))

// Smooth joint failures toward the independent success rate. Each terrain
// contributes at most one observation per ordered pair, including rotations.
export function afterMiss(rows){
  const counts={}
  for(const group of Map.groupBy(rows,r=>r.id).values()){
    const local={}
    for(const {original,cases} of group){
      if(original.win)continue
      const arms=cases.flatMap(({point,results})=>Object.keys(point.options).map(arm=>[arm,results[arm].win]))
      for(const [a,win] of arms)for(const [b,other] of arms){
        if(a===b)continue
        const c=local[a+'/'+b]??=[0,0,0,0]
        c[0]++
        c[1]+=win
        if(!other){c[2]++;c[3]+=win}
      }
    }
    for(const [k,values] of Object.entries(local)){
      const c=counts[k]??=[0,0,0,0]
      values.forEach((v,i)=>c[i]+=v/values[0])
    }
  }
  return Object.fromEntries(Object.entries(counts).map(([k,[n,w,m,both]])=>
    [k,(both-m*w/n)/(m+10)]))
}

export function schedule(model,gate,adjust,cases){
  const candidates=order(model,false,cases).map(c=>{
    const {point,x}=cases.find(t=>Object.hasOwn(t.point.options,c.arm)&&t.point.offset===c.offset)
    const direct=predict(gate.heads[c.arm],vector(point,c.arm,x))
    return {arm:c.arm,offset:c.offset,score:c.score,priority:c.priority,direct,
      value:(c.score+direct+c.priority)/3}
  })
  const sequence=[]
  while(candidates.length){
    for(const t of candidates){
      // The next branch is needed only if every earlier one failed.
      const bias=sequence.reduce((s,m)=>s+(adjust[t.arm+'/'+m.arm]??0),0)
      t.estimated=t.value+bias/Math.max(1,sequence.length)
    }
    candidates.sort((a,b)=>b.estimated-a.estimated)
    sequence.push(candidates.shift())
  }
  return sequence
}

export function assess({model,gate,adjust},rows){
  return rows.map(({id,seat,players,cases,original})=>{
    const publicCases=cases.map(({point,x})=>({point,x}))
    assert.ok(publicCases.every(({point:p},i)=>!i||p.offset>=publicCases[i-1].point.offset))
    const picked=apply(gate,publicCases)
    const plan=original.win?[]:schedule(model,gate,adjust,publicCases)
    function outcome(t){
      return cases.find(c=>c.point.offset===t.offset&&Object.hasOwn(c.point.options,t.arm)).results[t.arm]
    }
    const result=picked?outcome(picked):original
    const first=plan.findIndex(t=>outcome(t).win)
    return {id,seat,players,picked,plan,first:first<0?null:first+1,base:original.win,win:result.win,
      timeout:result.timeout,baseTimeout:original.timeout,link:result.link??original.hash}
  })
}

export function summarize(data){
  const total=f=>data.reduce((s,t)=>s+Number(f(t)),0)
  return {seats:data.length,changed:total(t=>!!t.picked),base:total(t=>t.base),wins:total(t=>t.win),
    gained:total(t=>t.win&&!t.base),lost:total(t=>!t.win&&t.base),timeoutDelta:total(t=>t.timeout-t.baseTimeout),
    budget:[1,2,3,4].map(k=>({k,recovered:total(t=>t.first!==null&&t.first<=k),
      spent:total(t=>Math.min(k,t.plan.length,t.first??Infinity))}))}
}

export async function feedback({count=8,follow=false,verify=false}={}){
  assert.ok(Number.isInteger(count)&&count>0&&count<=8)
  const ready=async name=>{
    if(follow&&!verify)while(!existsSync(join(source,name+'.json')))await wait(15000)
    return load(source,name)
  }
  const history=[],rows=[],lineage=[]
  for(let j=0;j<=count;j++){
    const frozen=await ready('before-'+j)
    assert.equal(frozen.hash,digest(frozen.model))
    const {model:{gate},summary}=fitAction(j,verify)
    if(!j)for(const t of frozen.training){
      rows.push(...load(join(source,'input'),t.group+'-'+t.block).rows)
      lineage.push(t)
    }
    assert.deepEqual(frozen.training,lineage)
    assert.equal(disjoint(rows),summary.maps)
    assert.equal(rows.length,summary.seats)
    const adjust=afterMiss(rows)
    const pair={revision,j,source:summary.source,policy:summary.model,search:frozen.hash,adjust}
    write(dir,'before-'+j,pair,verify)
    console.log(JSON.stringify({dir,j,maps:summary.maps,pair:digest(pair)}))
    if(j===count)break
    const audit=await ready('through-'+j)
    const key='search-'+Math.floor(j/4)+'-'+j%4
    const batch=load(join(source,'input'),key)
    assert.equal(audit.input,digest(batch))
    assert.equal(audit.model,frozen.hash)
    assert.equal(batch.group+'-'+batch.block,key)
    assert.equal(disjoint(rows,batch.rows),summary.maps+9)
    assert.equal(batch.rows.length,27)
    const trials=assess({model:frozen.model,gate,adjust},batch.rows)
    history.push(...trials)
    const total=summarize(history)
    assert.equal(total.budget[3].recovered,audit.total.possible)
    const entry={pair:digest(pair),audit:digest(audit),trials,block:summarize(trials),total}
    write(dir,'through-'+j,entry,verify)
    console.log(JSON.stringify({j,total}))
    rows.push(...batch.rows)
    const {rows:fresh,...meta}=batch
    lineage.push({...meta,features:digest(fresh)})
  }
}

if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'}}})
  await feedback({...v,count:Number(v.count??8)})
}
