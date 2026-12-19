import assert from 'node:assert/strict'
import {boost} from './mistvale-evolution-inlet-harbor-pair-forest.mjs'
import {candidates} from './mistvale-evolution-inlet-ford-policy.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
import {core,forecast,decide} from './mistvale-evolution-inlet-lookout-contact-policy.mjs'

export const options={seed:841,depth:2,rounds:44,step:.11,prior:7}
export const margins=[0,.01,.03,.06,.10]
const engines=['core','lookout']
const sum=(a,f)=>a.reduce((s,t)=>s+f(t),0)
export function train(rows){
  const data=rows.filter(t=>t.seen&&t.x)
  function samples(ts,labels){
    assert.ok(ts.length>0)
    return boost(ts.map(t=>({x:core(t.x),w:3/t.players,y:labels(t.results)})),options)
  }
  const model={base:samples(data,r=>[+r.base.win])},counts={}
  for(const k of ['focus','paired','early']){
    const eligible=data.filter(t=>candidates(t.x).includes(k))
    model[k]={};counts[k]={}
    for(const [tag,won] of [['lost',false],['won',true]]){
      const part=eligible.filter(t=>t.results.base.win===won)
      counts[k][tag]={n:part.length,flips:sum(part,t=>+(t.results[k].win!==won))}
      model[k][tag]=samples(part,r=>[+(r[k].win!==won),+(r[k].timeout&&!r.base.timeout)])
    }
  }
  return {model,counts}
}

export function score(data,model,board){
  return data.map(({i,terrain,seat,players,opening,offset,seen,x,results})=>({
    i,terrain,seat,players,opening,offset,round:x?.round??null,point:seen?.offset??null,
    observed:seen?.x.round??null,pred:forecast(model,board,x,seen?.x),results
  }))
}

export function apply(predictions,margin){
  return predictions.map(t=>{
    const routes={base:'base'}
    for(const k of engines){
      routes[k]=decide(t.pred,k,margin)
      routes[k+'Raw']=decide(t.pred,k,0)
    }
    return {...t,routes}
  })
}

export function tune(predictions){
  const grid=margins.map(margin=>{
    let score=0
    const arms={}
    for(const k of engines){
      let gain=0,loss=0,extraTimeout=0,changed=0
      const maps=new Map()
      for(const t of predictions){
        const a=t.results[decide(t.pred,k,margin)],b=t.results.base
        gain+=+(a.win&&!b.win);loss+=+(!a.win&&b.win);extraTimeout+=+(a.timeout&&!b.timeout)
        changed+=+(a.hash!==b.hash)
        maps.set(t.terrain,(maps.get(t.terrain)??0)+Number(a.win)-Number(b.win))
      }
      const penalty=.25*Math.sqrt(sum([...maps.values()],v=>v*v))
      const value=gain-1.1*loss-.25*extraTimeout-penalty
      score+=value
      arms[k]={gain,loss,extraTimeout,changed,value}
    }
    return {margin,score,arms}
  }).sort((a,b)=>b.score-a.score||b.margin-a.margin)
  return {margin:grid[0].margin,grid}
}

function reliability(rows,k){
  const sample=rows.filter(t=>t.pred),n=sample.length
  if(!n)return null
  const brier=sum(sample,t=>(t.pred.p[k]-Number(t.results.base.win))**2)/n
  const yes=sample.filter(t=>t.results.base.win),no=sample.filter(t=>!t.results.base.win)
  const auc=yes.length&&no.length?sum(yes,t=>sum(no,u=>t.pred.p[k]>u.pred.p[k]?1:t.pred.p[k]===u.pred.p[k]?.5:0))
    /(yes.length*no.length):null
  const bins=Array.from({length:4},(_,j)=>{
    const part=sample.filter(t=>Math.min(3,Math.floor(t.pred.p[k]*4))===j)
    let expected=0,actual=0,gain=0,loss=0
    for(const t of part){
      const b=t.results.base,a=t.results[t.routes[k]]
      expected+=t.pred.p[k];actual+=+b.win;gain+=+(a.win&&!b.win);loss+=+(b.win&&!a.win)
    }
    return {from:j/4,n:part.length,expected,actual,gain,loss}
  })
  return {n,brier,auc,bins}
}
function pair(rows,k,ref){
  const stats=compare(rows,k,ref)
  const changed=sum(rows,t=>+(t.routes[k]!==t.routes[ref]))
  const played=sum(rows,t=>+(t.results[t.routes[k]].hash!==t.results[t.routes[ref]].hash))
  const commands=sum(rows,t=>t.results[t.routes[k]].actions-t.results[t.routes[ref]].actions)
  return {...stats,changed,played,commands}
}
export function report(rows){
  const seen=rows.filter(t=>t.pred)
  return {n:rows.length,maps:new Set(rows.map(t=>t.terrain)).size,
    contact:rows.filter(t=>t.round!==null).length,observed:seen.length,
    sameOffset:seen.filter(t=>t.point===t.offset).length,
    lagRounds:seen.length?sum(seen,t=>t.round-t.observed)/seen.length:null,
    opportunities:sum(rows,t=>+(!t.results.base.win&&Object.values(t.results).some(r=>r.win))),
    core:pair(rows,'core','base'),lookout:pair(rows,'lookout','base'),contrast:pair(rows,'lookout','core'),
    coreRaw:pair(rows,'coreRaw','base').all,lookoutRaw:pair(rows,'lookoutRaw','base').all,
    probability:{core:reliability(rows,'core'),lookout:reliability(rows,'lookout')}}
}
