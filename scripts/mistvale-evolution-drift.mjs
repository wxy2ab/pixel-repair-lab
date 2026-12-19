// Describe controller drift without using it as a training label. Compare
// only the tested physical seat; no opponent's hidden state is needed.
import assert from 'node:assert/strict'
const counters=()=>({orders:0,hires:0,recruits:0,halls:0,equips:0,promotions:0,strikes:0})
function count(t,a){
  t.orders++
  t.hires+=+(a.kind==='hireHero')
  t.recruits+=+(a.kind==='recruit')
  t.halls+=+(a.kind==='economy'&&a.type==='hall'&&['build','upgrade'].includes(a.op))
  t.equips+=+(a.kind==='equip')
  t.promotions+=+(a.kind==='promote')
  t.strikes+=+(a.kind==='attack')
}
export function drift(){
  const phases={},firstDifference={}
  let pairs=0
  const phase=round=>round<5?'1-4':round<10?'5-9':round<15?'10-14':'15+'
  function observe(base,candidate){
    const {seat}=candidate.job
    assert.equal(base.job.seat,-1)
    assert.ok(seat>=0)
    assert.deepEqual(base.job,{...candidate.job,seat:-1})
    assert.equal(base.terrain,candidate.terrain)
    assert.equal(base.combat,candidate.combat)
    const lists=[base,candidate].map(r=>r.orders.filter(([k])=>k===seat))
    const [a,b]=lists
    let i=0
    while(i<a.length&&i<b.length&&JSON.stringify(a[i])===JSON.stringify(b[i]))i++
    const round=a[i]?.[1]??b[i]?.[1]??'same'
    const record=firstDifference[round]??={games:0,baseWins:0,candidateWins:0}
    record.games++
    record.baseWins+=+(base.result.winner===seat)
    record.candidateWins+=+(candidate.result.winner===seat)
    for(const [side,list] of lists.entries())for(const [,r,order] of list){
      const totals=phases[phase(r)]??={base:counters(),candidate:counters()}
      count(side?totals.candidate:totals.base,order)
    }
    pairs++
  }
  function result(){
    const flags=[]
    for(const [phase,{base,candidate}] of Object.entries(phases)){
      for(const k of ['hires','recruits','equips','strikes']){
        const a=base[k],b=candidate[k]
        if(Math.max(a,b)>=Math.max(12,pairs*.2)&&Math.min(a,b)*2<Math.max(a,b))
          flags.push({phase,action:k,base:a,candidate:b})
      }
    }
    return {pairs,firstDifference,phases,flags}
  }
  return {observe,result}
}
