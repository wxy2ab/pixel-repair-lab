import assert from 'node:assert/strict'
import {ballot} from './mistvale-evolution-routing-policy.mjs'

const empty={version:1,weights:{},margin:.025}
function observations(rows){
  const boards=Map.groupBy(rows,t=>t.id),samples=[]
  for(const group of boards.values()){
    assert.equal(new Set(group.map(t=>t.seat)).size,group.length)
    for(const t of group){
      const {menu,base,shared,players,id,seat}=t
      assert.ok(id&&seat>=0&&seat<players&&players===group[0].players)
      if(!menu){
        assert.deepEqual(base,shared)
        continue
      }
      const {vector}=ballot(empty,menu)
      assert.ok(Object.values(vector).every(Number.isFinite))
      // Ties and losses are supervised too. A timeout is worth a small
      // penalty. Never trade a win for a shorter game.
      const target=shared.win-base.win-.1*(shared.timeout-base.timeout)
      assert.ok(Number.isFinite(target))
      samples.push({id,vector,target,weight:1/group.length})
    }
  }
  return samples
}

// Solve (X'WX + lambda I)b = X'Wy. The feature count is bounded. Ridge
// keeps unseen or collinear public rules well-defined in very small batches.
function regress(samples,lambda){
  const fields=[...new Set(samples.flatMap(t=>Object.keys(t.vector)))].sort()
  const n=fields.length
  const A=fields.map(()=>new Float64Array(n+1))
  for(const {vector,target,weight} of samples){
    const x=fields.map(k=>vector[k]??0)
    for(let i=0;i<n;i++){
      const a=x[i]*weight
      for(let j=0;j<n;j++)A[i][j]+=a*x[j]
      A[i][n]+=a*target
    }
  }
  for(let i=0;i<n;i++){
    A[i][i]+=lambda
    for(let j=i+1;j<n;j++){
      const f=A[j][i]/A[i][i]
      for(let k=i;k<=n;k++)A[j][k]-=f*A[i][k]
    }
  }
  const weights={}
  for(let i=n-1;i>=0;i--){
    let s=A[i][n]
    for(let j=i+1;j<n;j++)s-=A[i][j]*weights[fields[j]]
    const b=s/A[i][i]
    assert.ok(Number.isFinite(b))
    weights[fields[i]]=b
  }
  return {...empty,weights}
}

export function learn(rows){
  const samples=observations(rows)
  const fold=new Map([...new Set(samples.map(t=>t.id))].map((id,i)=>[id,i%5]))
  const validation=[32,8,2,.5].map(lambda=>{
    let error=0,total=0
    for(let i=0;i<5;i++){
      const train=samples.filter(t=>fold.get(t.id)!==i)
      const {weights}=regress(train,lambda)
      for(const {vector,target,weight,id} of samples)if(fold.get(id)===i){
        let score=0
        for(const [k,v] of Object.entries(vector))score+=v*(weights[k]??0)
        error+=weight*(target-score)**2
        total+=weight
      }
    }
    return {lambda,mse:total?error/total:0}
  })
  const {lambda}=validation.toSorted((a,b)=>a.mse-b.mse)[0]
  return {gate:regress(samples,lambda),seats:rows.length,maps:new Set(rows.map(t=>t.id)).size,
    decisions:samples.length,lambda,validation}
}
