// Pairwise, game-level fitted policy iteration. All labels come from the
// same complete game before and after replacing a decision, never a map ID.
import assert from 'node:assert/strict'
import {M} from './mistvale-v13-auto-search.mjs'
import {rng} from './mistvale-v138-maps.mjs'

const round=x=>Math.round(x*1e6)/1e6
const kinds=['strategy','opening','assist']
export const windowLength=6
export function examples(rows){
  return rows.flatMap(t=>{
    let parent=-1
    const data=t.trials.map((r,i)=>{
      assert.equal(parent,r.parent)
      const before=parent<0?t.root:t.trials[parent].after
      assert.equal(before.score,r.before)
      assert.ok(Math.abs(r.after.score-r.before-r.gain)<1e-6)
      assert.equal(r.accepted,r.gain>0)
      assert.equal(r.changed,before.hash!==r.after.hash)
      if(r.accepted)parent=i
      assert.ok(kinds.includes(r.kind))
      for(const x of [r.a.x,r.b.x])assert.ok(Object.values(x).every(Number.isFinite))
      return {seed:t.config.seed,kind:r.kind,a:r.a.x,b:r.b.x,gain:r.gain}
    })
    assert.equal(parent,t.best)
    return data
  })
}
function forest(data,id){
  if(data.length<8)return []
  const random=rng(['forest13',id])
  const names=[...new Set(data.flatMap(t=>[...Object.keys(t.a),...Object.keys(t.b)]))].sort()
  const keys=names.flatMap(k=>['d'+k,'a'+k,'b'+k])
  const favored=keys.filter(k=>k.includes('choice_')||k.endsWith('parentValue'))
  const rows=data.flatMap(({seed,a,b,gain})=>{
    // A switch in outcome must dominate small changes to timing or material.
    const y=Math.sign(gain)*(.8*Math.min(1,Math.abs(gain)/.55)+.2*Math.min(1,Math.abs(gain)/.09))
    return [{a,b,y,seed},{a:b,b:a,y:-y,seed}]
  })
  const columns=keys.map(k=>Float64Array.from(rows,t=>M.v13AutoFeature(t.a,t.b,k)))
  const focus=favored.map(k=>keys.indexOf(k))
  const ids=rows.map((_,i)=>i)
  const boards=[...new Set(data.map(r=>r.seed))]
  const min=Math.max(4,Math.min(16,Math.floor(Math.sqrt(data.length)*.6)))
  function grow(set,level){
    const n=set.length,sum=set.reduce((s,i)=>s+rows[i].y,0)
    const leaf=round(sum/(n+min))
    if(n<min*2||level===5)return leaf
    let best=0,node
    for(let k=0;k<48;k++){
      const col=k<14&&focus.length?random.pick(focus):Math.floor(random.u()*keys.length)
      const x=columns[col],threshold=x[random.pick(set)]
      let m=0,total=0
      for(const i of set)if(x[i]<=threshold){m++;total+=rows[i].y}
      if(m<min||n-m<min)continue
      const change=(total-sum*m/n)**2*n/(m*(n-m))
      if(change>best){best=change;node={col,threshold}}
    }
    if(!node)return leaf
    const {col,threshold}=node,left=[],right=[]
    for(const i of set)(columns[col][i]<=threshold?left:right).push(i)
    return [keys[col],threshold,grow(left,level+1),grow(right,level+1)]
  }
  return Array.from({length:36},()=>{
    const used=new Set(boards.filter(()=>random.u()<.82))
    return grow(ids.filter(i=>used.has(rows[i].seed)),0)
  })
}
function fitHead(data,kind,stage){
  const boards=[...new Set(data.map(r=>r.seed))]
  // Hold out whole maps, including all alternative paths from one match.
  const fold=new Map(rng(['folds',stage,kind]).shuffle(boards).map((s,i)=>[s,i%4]))
  const predicted=[]
  for(let k=0;k<4;k++){
    const trees=forest(data.filter(t=>fold.get(t.seed)!==k),[kind,stage,k])
    for(const t of data)if(fold.get(t.seed)===k)
      predicted.push({...t,q:trees.length?M.v13AutoEdge(trees,t.a,t.b):0})
  }
  // This selects exploration strength on training folds only. The league
  // never contributes labels, calibration examples, or tree splits.
  const curve=[.005,.015,.03,.05,.08,.12].map(margin=>{
    const totals=new Map(boards.map(k=>[k,0]))
    let picks=0
    for(const r of predicted)if(r.q>margin){
      totals.set(r.seed,totals.get(r.seed)+r.gain)
      picks++
    }
    const values=[...totals.values()],n=values.length
    const mean=values.reduce((v,a)=>v+a,0)/n
    const se=Math.sqrt(values.reduce((v,a)=>v+(a-mean)**2,0)/(n*Math.max(1,n-1)))
    return {margin,picks,value:round(mean-.75*se)}
  })
  const eligible=curve.filter(r=>r.picks>=Math.max(3,.06*data.length))
  const chosen=eligible.sort((p,q)=>q.value-p.value)[0]??curve[0]
  const trees=forest(data,[kind,stage,'all'])
  return {policy:{trees,margin:chosen.margin},stats:{count:data.length,boards:boards.length,curve}}
}
export function fit(stage,batches){
  assert.ok(batches.length&&batches.length<=windowLength)
  const rows=batches.flat()
  const heads={},stats={}
  for(const k of kinds){
    const data=rows.filter(r=>r.kind===k)
    if(data.length<12)continue
    const {policy,stats:info}=fitHead(data,k,stage)
    stats[k]=info
    heads[k]=policy
  }
  return {model:{schema:1,stage,heads},stats,examples:rows.length}
}
