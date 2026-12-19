// Counterfactual labels and map-level cross-validation for the offline player.
import assert from 'node:assert/strict'
import {M,empty} from './mistvale-v13-auto-search.mjs'
import {rng} from './mistvale-v138-maps.mjs'

export const windowLength=6
const kinds=['strategy','opening','assist']
const round=x=>Math.round(x*1e7)/1e7
const profiles={
  balanced:{minimum:12,improved:3,folds:2,penalty:.75},
  strict:{minimum:24,improved:6,folds:3,penalty:1.645}
}

// Rewinding to an earlier node erases every later edit. Replacing the
// same node again also restores its original, unforced action as the
// reference for the player. The planner still gets the actual route gain.
export function examples(rows){
  const seen=new Map()
  for(const {config:{seed},seat,root,trials,best} of rows){
    let parent=-1
    for(const [i,r] of trials.entries()){
      assert.equal(r.parent,parent)
      const current=trials[parent]?.after??root
      assert.equal(r.before,current.score)
      assert.equal(r.gain,round(r.after.score-current.score))
      assert.equal(r.accepted,r.gain>0)
      assert.equal(r.changed,current.hash!==r.after.hash)
      assert.ok(kinds.includes(r.kind)&&Number.isSafeInteger(r.at)&&r.at>=0)
      let prev=trials[parent],natural=r.b
      while(prev&&prev.at>=r.at){
        if(prev.at===r.at){
          assert.equal(prev.kind,r.kind)
          assert.equal(prev.prefix,r.prefix)
          natural=prev.b
        }
        prev=trials[prev.parent]
      }
      const baseline=prev?.after??root
      const gain=round(r.after.score-baseline.score)
      if(r.effect!=null)assert.equal(r.effect,gain)
      if(r.baseline)assert.deepEqual(r.baseline,baseline)
      if(r.natural)assert.deepEqual(r.natural,natural)
      // Historical V13.12 trajectories always used the first sorted option.
      const naturalIndex=r.naturalIndex??0
      const sample={seed,seat,kind:r.kind,at:r.at,choice:r.choice,naturalIndex,
        rooted:!prev,a:r.a.x,b:natural.x,gain,swing:Number(r.after.win)-Number(baseline.win)}
      if(naturalIndex!==0)sample.original=r.default.x
      for(const x of [sample.a,sample.b,sample.original??{}])
        assert.ok(Object.values(x).every(Number.isFinite))
      assert.ok(Number.isFinite(sample.swing)&&Number.isFinite(gain))
      // The two searchers may discover the same move via different paths.
      // Distinct seat rotations and sibling actions remain separate samples.
      const key=JSON.stringify([seed,seat,baseline.hash,r.prefix,r.at,r.kind,r.choice])
      if(seen.has(key))assert.deepEqual(seen.get(key),sample)
      else seen.set(key,sample)
      if(r.accepted)parent=i
    }
    assert.equal(parent,best)
  }
  return [...seen.values()]
}

function target({gain,swing}){
  const score=Math.max(-1,Math.min(1,gain/.55))
  return .65*(swing??score)+.35*score
}

// A low-variance alternative for sparse wins. Estimate the relative value
// of two action families, giving each map one vote and shrinking toward
// no change. Encode the lookup as one ordinary offline decision tree.
function prior(data){
  const choice=x=>Object.keys(x).find(k=>k.startsWith('choice_')&&x[k]===1)
  const pairs=new Map()
  for(const r of data){
    const a=choice(r.a),b=choice(r.b)
    if(!a||!b||a===b)continue
    for(const [left,right,y] of [[a,b,target(r)],[b,a,-target(r)]]){
      if(!pairs.has(left))pairs.set(left,new Map())
      const row=pairs.get(left)
      if(!row.has(right))row.set(right,new Map())
      const maps=row.get(right)
      if(!maps.has(r.seed))maps.set(r.seed,[])
      maps.get(r.seed).push(y)
    }
  }
  const estimate=maps=>{
    let sum=0
    for(const values of maps.values())sum+=values.reduce((s,y)=>s+y,0)/values.length
    return maps.size<8?0:round(sum/(maps.size+20))
  }
  const select=(side,map,fn)=>[...map.keys()].sort().reduce((no,k)=>[side+k,0,no,fn(map.get(k))],0)
  return [select('a',pairs,row=>select('b',row,estimate))]
}

// Draw at most one edit per map for each tree. A heavily explored map
// cannot dominate a leaf, and the two orientations always stay together.
function forest(data,id){
  const random=rng(['evolution-fit',id])
  const groups=Map.groupBy(data.keys(),i=>data[i].seed)
  const names=[...new Set(data.flatMap(t=>[...Object.keys(t.a),...Object.keys(t.b)]))].sort()
  const keys=names.flatMap(k=>['d'+k,'a'+k,'b'+k])
  if(!keys.length)return []
  const rows=data.flatMap(t=>{
    const {a,b}=t,y=target(t)
    return [{a,b,y},{a:b,b:a,y:-y}]
  })
  const features=keys.map(k=>Float64Array.from(rows,t=>M.v13AutoFeature(t.a,t.b,k)))
  const preferred=keys.flatMap((k,i)=>k.includes('choice_')||k.endsWith('parentValue')?[i]:[])
  const min=Math.max(5,Math.min(20,Math.floor(Math.sqrt(groups.size)*.65)))
  function grow(set,depth){
    const n=set.length,sum=set.reduce((s,i)=>s+rows[i].y,0)
    const leaf=round(sum/(n+min))
    if(depth>=4||n<2*min)return leaf
    let split,best=0
    for(let k=0;k<48;k++){
      const col=k<12&&preferred.length?random.pick(preferred):Math.floor(random.u()*keys.length)
      const xs=features[col],cut=xs[random.pick(set)]
      let m=0,left=0
      for(const i of set)if(xs[i]<=cut){m++;left+=rows[i].y}
      if(m<min||n-m<min)continue
      const improvement=(left-sum*m/n)**2*n/(m*(n-m))
      if(improvement>best){best=improvement;split={col,cut}}
    }
    if(!split)return leaf
    const {col,cut}=split,L=[],R=[]
    for(const i of set)(features[col][i]<=cut?L:R).push(i)
    return [keys[col],cut,grow(L,depth+1),grow(R,depth+1)]
  }
  return Array.from({length:48},()=>{
    const indices=[]
    for(const group of groups.values())if(random.u()<.85){
      const i=2*random.pick(group)
      indices.push(i,i+1)
    }
    return grow(indices,0)
  })
}

// Only the first departure from the unedited trajectory has a measured
// counterfactual. Never add mutually exclusive gains on the same board.
// Compare to option zero, matching v13AutoPick even after a promotion.
function alternatives(data,trees,kind,champion){
  const out=[]
  const nodes=Map.groupBy(data.filter(r=>r.rooted!==false),r=>r.at)
  for(const at of [...nodes.keys()].sort((a,b)=>a-b)){
    const group=nodes.get(at),{b,original=b,naturalIndex=0}=group[0]
    const choices=new Map([[0,{index:0,x:original}],[naturalIndex,{index:naturalIndex,x:b}]])
    for(const r of group){
      const index=r.choice??choices.size
      choices.set(index,{index,x:r.a,sample:r})
    }
    const options=[...choices.values()].sort((a,b)=>a.index-b.index)
    // Discard off-policy examples from calibration when an intervening
    // champion already chooses differently among the recorded options.
    if(options[M.v13AutoPick(kind,options,champion)].index!==naturalIndex)break
    let best=options[0],q=0
    for(const option of options.slice(1)){
      const value=M.v13AutoEdge(trees,option.x,original)
      if(value>q){q=value;best=option}
    }
    out.push({naturalIndex,best,q,direct:options[0]})
  }
  return out
}

function calibrate(held,family,settings){
  const boards=held.length,curve=[]
  for(const margin of [.005,.015,.03,.05,.08,.12]){
    const folds=[0,0,0,0]
    let picks=0,improved=0,sum=0,square=0,wins=0
    for(const {k,seats} of held){
      let gain=0,picked=false
      for(const nodes of seats)for(const node of nodes){
        const choice=node.q>margin?node.best:node.direct
        if(choice.index===node.naturalIndex)continue
        if(choice.sample){
          picked=true
          gain+=choice.sample.gain/seats.length
          wins+=(choice.sample.swing??0)/seats.length
        }
        break
      }
      if(picked)picks++
      if(gain>0)improved++
      folds[k]+=gain
      sum+=gain
      square+=gain*gain
    }
    const mean=sum/boards,se=Math.sqrt(Math.max(0,square-sum*mean)/(boards*(boards-1)))
    const value=round(mean-settings.penalty*se),support=folds.filter(v=>v>0).length
    const eligible=value>0&&wins>=0&&improved>=settings.improved&&support>=settings.folds
    curve.push({family,margin,picks,improved,wins,support,value,eligible})
  }
  return curve
}

function fitHead(stage,kind,data,champion,profile){
  const settings=profiles[profile]
  const grouped=Map.groupBy(data,r=>r.seed),boards=grouped.size
  const stats={count:data.length,boards,profile,updated:false,selected:null,family:null,curve:[]}
  if(boards<settings.minimum)return {stats}
  const seeds=rng(['evolution-fold',kind,stage]).shuffle([...grouped.keys()])
  const fold=new Map(seeds.map((seed,i)=>[seed,i%4]))
  const families={prior,forest}
  for(const [family,train] of Object.entries(families)){
    const held=[]
    for(let k=0;k<4;k++){
      const trees=train(data.filter(r=>fold.get(r.seed)!==k),[stage,kind,k])
      for(const seed of seeds)if(fold.get(seed)===k){
        const seats=Map.groupBy(grouped.get(seed),t=>t.seat)
        held.push({k,seats:[...seats.values()].map(rows=>trees.length?alternatives(rows,trees,kind,champion):[])})
      }
    }
    stats.curve.push(...calibrate(held,family,settings))
  }
  // Zero is the value of keeping the champion. Prefer the more selective
  // margin on a tie. The independent arena still gates the whole policy.
  const chosen=stats.curve.filter(r=>r.eligible).sort((a,b)=>b.value-a.value||b.margin-a.margin)[0]
  if(!chosen)return {stats}
  const trees=families[chosen.family](data,[stage,kind,'all'])
  stats.updated=true
  stats.selected=chosen.margin
  stats.family=chosen.family
  return {stats,policy:{trees,margin:chosen.margin}}
}

export function fit(stage,batches,champion=empty(),profile='balanced'){
  assert.ok(Object.hasOwn(profiles,profile),'Unknown fit profile')
  const rows=batches.flat(),heads={...champion.heads},stats={}
  for(const kind of kinds){
    const result=fitHead(stage,kind,rows.filter(r=>r.kind===kind),champion,profile)
    stats[kind]=result.stats
    if(result.policy)heads[kind]=result.policy
  }
  return {model:{...champion,stage,heads},stats,examples:rows.length}
}
