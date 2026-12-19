// Exact distribution of a uniform, independent shuffle within each
// original defeat. Conditional on these menus, not population inference.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {dir as source} from './mistvale-evolution-observe-search.mjs'
import {dir as feedback} from './mistvale-evolution-observe-feedback.mjs'

export function distribution(probabilities){
  const mass=[1]
  for(const p of probabilities){
    assert.ok(Number.isFinite(p)&&p>=0&&p<=1)
    mass.push(0)
    for(let i=mass.length-1;i>=0;i--)
      mass[i]=mass[i]*(1-p)+(i?mass[i-1]*p:0)
  }
  assert.ok(Math.abs(mass.reduce((a,b)=>a+b,0)-1)<1e-10)
  return mass
}

export function compare(rows,k){
  assert.ok(Number.isInteger(k)&&k>0&&k<=4)
  const tries=rows.map(t=>t.reference.tries[k-1])
  const chances=tries.map(t=>t.uniform)
  const mass=distribution(chances)
  const wins=rows.filter(({trial})=>trial.first!==null&&trial.first<=k).length
  function quantile(q){
    let sum=0
    return mass.findIndex(n=>(sum+=n)>=q)
  }
  return {k,old:tries.filter(t=>t.old.win).length,observed:tries.filter(t=>t.observed.win).length,
    feedback:wins,expected:chances.reduce((s,t)=>s+t,0),
    interval:[quantile(.025),quantile(.975)],probabilityOfMatchingOrBetter:mass.slice(wins).reduce((a,b)=>a+b,0)}
}

export function compareRandom({start=0,count=4}={}){
  assert.ok(Number.isInteger(start)&&Number.isInteger(count)&&start>=0&&count>=1&&start+count<=8)
  const matches=[]
  for(let j=start;j<start+count;j++){
    const audit=read(join(source,'through-'+j+'.json'))
    const record=read(join(feedback,'through-'+j+'.json'))
    assert.equal(record.audit,digest(audit))
    assert.equal(record.trials.length,audit.trials.length)
    for(const [i,reference] of audit.trials.entries()){
      const trial=record.trials[i]
      assert.deepEqual([reference.id,reference.seat,reference.players,reference.original],
        [trial.id,trial.seat,trial.players,trial.base])
      if(!reference.original)matches.push({trial,reference})
    }
  }
  const analyze=rows=>({defeats:rows.length,possible:rows.filter(t=>t.reference.count).length,
    budget:[1,2,3,4].map(k=>compare(rows,k))})
  return {start,count,all:analyze(matches),byPlayers:Object.fromEntries(
    [...Map.groupBy(matches,t=>t.trial.players)].map(([n,m])=>[n,analyze(m)]))}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{start:{type:'string'},count:{type:'string'}}})
  console.log(JSON.stringify(compareRandom({start:Number(v.start??0),count:Number(v.count??4)})))
}
