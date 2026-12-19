// Offline retries may learn from selected defeats, the deployable player
// may not. Compare complete executions and count support by independent map.
import assert from 'node:assert/strict'
import {branches,choose} from './mistvale-evolution-inlet-breach-policy.mjs'

const sum=(xs,f)=>xs.reduce((n,t)=>n+f(t),0)
const val=y=>+y.win-.2*Number(y.timeout)
export function fit(past,index){
  assert.ok(past.every(t=>t.index<index))
  const panel=past.filter(t=>t.kind==='panel'&&t.x)
  const player={},evidence={}
  for(const key of ['all','ready','low']){
    const sample=panel.filter(t=>key==='all'||t.x.charge===(key==='ready'))
    const days=Map.groupBy(sample,t=>t.index)
    const table=evidence[key]={}
    let best=0
    for(const k of branches){
      const gains=Array.from(days.values(),ts=>sum(ts,t=>val(t.result[k])-val(t.result.old)))
      const winDelta=sum(sample,t=>Number(t.result[k].win)-Number(t.result.old.win))
      const margin=sum(gains,n=>n)-Math.sqrt(sum(gains,n=>n*n))
      const positive=gains.filter(n=>n>0).length
      table[k]={n:sample.length,days:days.size,positive,margin,winDelta}
      if(days.size>=3&&positive>=2&&winDelta>0&&margin>best){best=margin;player[key]=k}
    }
    if(key!=='all'&&!player[key]&&player.all&&table[player.all].days>=3&&table[player.all].winDelta<0)
      player[key]='old'
  }
  const fail=past.filter(t=>t.kind==='rescue')
  const stalled=new Set(fail.filter(t=>t.index>=index-3).map(t=>t.index)).size===3&&
    !fail.filter(t=>t.index>=index-3).some(t=>t.result[t.first].win)
  const score={}
  for(const k of branches){
    const hits=sum(fail,t=>Number(t.result[k].win))
    const diff=sum(fail,t=>Number(t.result[k].hash!==t.result.old.hash))
    // Revive a route whose few trials produced new trajectories even
    // when recent attempts using the leading execution failed.
    score[k]=(hits+.1*diff+.5)/(fail.length+2)
    if(stalled)score[k]+=1/(1+fail.slice(-6).filter(t=>t.first===k).length)
  }
  const priority=['focus','fire','order']
  const first=priority.slice().sort((a,b)=>score[b]-score[a])[0]
  const lost=fail.filter(t=>!t.result[first].win)
  const backup=k=>sum(lost,t=>Number(t.result[k].win)+.08*Number(t.result[k].hash!==t.result[first].hash))
  const second=priority.filter(k=>k!==first).sort((a,b)=>backup(b)-backup(a))[0]
  return {index,player,evidence,search:{first,second,score,stalled}}
}
export function summarize(rows){
  const report={}
  for(const kind of ['panel','rescue']){
    const sample=rows.filter(t=>t.kind===kind),n=fn=>sample.filter(fn).length
    const outcomes={}
    for(const k of ['old',...branches,'selected']){
      const get=t=>t.result[k==='selected'?(kind==='panel'?choose(t.model,t.x):t.first):k]
      outcomes[k]={wins:n(t=>get(t).win),lost:n(t=>!get(t).win&&t.result.old.win),
        gained:n(t=>get(t).win&&!t.result.old.win),timeout:n(t=>get(t).timeout),
        changed:n(t=>get(t).hash!==t.result.old.hash)}
    }
    report[kind]={seats:sample.length,reached:n(t=>t.x),outcomes,
      two:kind==='rescue'?n(t=>t.result[t.first].win||t.result[t.second].win):null,
      additional:n(t=>!t.known&&branches.some(a=>t.result[a].win)),
      covered:n(t=>Object.values(t.result).some(y=>y.win)),distinct:n(t=>t.result.focus.hash!==t.result.fire.hash)}
  }
  return report
}
