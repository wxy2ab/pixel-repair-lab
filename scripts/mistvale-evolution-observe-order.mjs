// Train a search priority from differences among alternatives on the SAME
// board. An archived outcome is allowed only for the original trajectory.
// Never give a trial's outcome, its seed or its record ID to the ranker.
import assert from 'node:assert/strict'
import {attributes,examples,fit,predict as prior} from './mistvale-evolution-fork-learn.mjs'
import {learn,predict} from './mistvale-evolution-observe-learn.mjs'

export function vector(point,arm,x){
  const flags=Object.fromEntries(attributes(point,arm).map(name=>['local/'+name,.5]))
  return {bias:1,...flags,...x}
}
export function fitOrder(rows){
  const old=[],arms={}
  for(const {id,seat,cases,original} of rows){
    const choices=[]
    for(const {point,results,x} of cases){
      assert.deepEqual(original,results.original)
      const labels=examples(id,point,results)
      assert.equal(labels.length,Object.keys(point.options).length)
      old.push(...labels)
      for(const t of labels)choices.push({arm:t.arm,value:t.value,x:vector(point,t.arm,x)})
    }
    if(choices.length<2)continue
    // Subtract the map's mean return so easy boards don't make every
    // candidate look good and hopeless boards don't teach a preference.
    const mean=choices.reduce((s,t)=>s+t.value,0)/choices.length
    for(const t of choices){
      const k=t.arm+'/'+Number(original.win)
      ;(arms[k]??=[]).push({id,seat,x:t.x,target:t.value-mean})
    }
  }
  const models={},metrics={}
  for(const [key,samples] of Object.entries(arms)){
    if(new Set(samples.map(t=>t.id)).size<5)continue
    const {gate,metrics:info}=learn(samples)
    models[key]=gate
    metrics[key]=info
  }
  return {model:{table:fit(old),models},metrics}
}

// Suitable for a new search even when none of its results are known.
export function order(model,won,cases){
  const choices=[]
  for(const {point,x} of cases)for(const arm of Object.keys(point.options)){
    const {priority}=prior(model.table,won,point,arm)
    const gate=model.models[arm+'/'+Number(won)]
    const score=gate?predict(gate,vector(point,arm,x)):priority
    assert.ok(Number.isFinite(score)&&Number.isFinite(priority))
    choices.push({arm,offset:point.offset,priority,score,index:choices.length})
  }
  return choices.sort((a,b)=>b.score-a.score||b.priority-a.priority)
}

export function compare(model,rows){
  return rows.map(({id,seat,players,cases,original})=>{
    const ranked=order(model,original.win,cases)
    const old=ranked.toSorted((a,b)=>b.priority-a.priority||a.index-b.index)
    const result=t=>cases.find(c=>c.point.offset===t.offset&&c.results[t.arm])?.results[t.arm]
    const count=ranked.filter(t=>result(t).win).length
    const tries=[1,2,3,4].map(budget=>{
      const play=list=>{
        let spent=0
        for(const t of list.slice(0,budget)){
          spent++
          if(result(t).win)return {win:true,spent}
        }
        return {win:false,spent}
      }
      let miss=1
      for(let j=0;j<Math.min(budget,ranked.length);j++)
        miss*=Math.max(0,ranked.length-count-j)/(ranked.length-j)
      return {budget,old:play(old),observed:play(ranked),uniform:1-miss}
    })
    return {id,seat,players,original:original.win,count,ranked,tries}
  })
}
export function failures(rows){
  const set=rows.filter(t=>!t.original)
  return {seats:rows.length,failed:set.length,eligible:set.filter(t=>t.ranked.length).length,
    possible:set.filter(t=>t.count).length,byBudget:[1,2,3,4].map(k=>{
      const trials=set.map(t=>t.tries[k-1])
      const sum=f=>trials.reduce((s,t)=>s+Number(f(t)),0)
      return {k,old:sum(t=>t.old.win),observed:sum(t=>t.observed.win),
        gained:sum(t=>!t.old.win&&t.observed.win),lost:sum(t=>t.old.win&&!t.observed.win),
        spentOld:sum(t=>t.old.spent),spentObserved:sum(t=>t.observed.spent),uniform:sum(t=>t.uniform)}
    })}
}
