// Explain a frozen test run. Only read arena records after fitting.
// Fractions in this file are descriptive, not extra selection objectives.
import {M,dir} from './mistvale-v131-runtime.mjs'
import {rows,output} from './mistvale-parallel.mjs'
import assert from 'node:assert/strict'
const url=f=>new URL('arena/'+f,dir)
const study=ref=>['duel','three','four'].flatMap(p=>rows(url((ref?'reference/':'')+'test-'+p+'.jsonl')))
const current=study(false),previous=study(true)
assert.equal(current.length,previous.length)
function outcome(row){
  const {seat,result:r}=row
  if(r.winner===seat)return 'won'
  if(r.reason!=='timeout')return r.winner===null?'draw':r.outAt[seat]<=12?'earlyDefeat':'lateDefeat'
  if(r.outAt[seat]!==null)return 'timeoutAfterDefeat'
  if(r.outAt.filter(a=>a===null).length===1&&!r.city[seat].complete)return 'timeoutCity'
  return 'timeoutArmies'
}
const comparisons=current.map((g,j)=>{
  const v=previous[j],seat=g.seat
  for(const key of ['openingHash','terrainHash','seat','config'])assert.deepEqual(g[key],v[key])
  const c=g.config,race=c.races[seat]
  const x=M.v131Inputs({...c,race}),arm=M.v131Pick(x,M.v131Weights)
  if(arm==='prior')assert.deepEqual(g,v,'Fallback must replay the prior controller verbatim')
  return {arm,race,x,c,seat,g,v,won:outcome(g)==='won',before:outcome(v)==='won'}
})
const pct=(n,d)=>Math.round(n*1000/d)/10
function table(items){
  const n=items.length
  const sum=f=>items.reduce((v,g)=>v+Number(f(g)),0)
  const measure=k=>{
    const reason=items.map(t=>outcome(t[k]))
    return {won:reason.filter(r=>r==='won').length,outcomes:Object.fromEntries(Object.entries(Object.groupBy(reason,t=>t))
      .map(([name,results])=>[name,results.length])),
      meanRounds:Math.round(sum(t=>t[k].result.rounds)/n*10)/10,
      meanRecruitments:Math.round(sum(t=>t[k].stats.hires)/n*10)/10,
      meanTrades:Math.round(sum(t=>t[k].stats.trade)/n*10)/10,
      meanBuilds:Math.round(sum(t=>t[k].stats.builds)/n*10)/10}
  }
  const gains=sum(t=>t.won&&!t.before),losses=sum(t=>!t.won&&t.before)
  return {games:n,gains,losses,gapPP:pct(gains-losses,n),
    identical:sum(t=>t.g.actionsSHA256===t.v.actionsSHA256),previous:measure('v'),current:measure('g')}
}
const group=fn=>Object.fromEntries(Object.entries(Object.groupBy(comparisons,fn)).map(([name,items])=>[name,table(items)]))
const result={all:table(comparisons),changedPolicy:table(comparisons.filter(t=>t.arm!=='prior')),
  byPlan:group(t=>t.arm),byFaction:group(t=>M.clans[t.race].name.en),byBudget:group(t=>t.x[6]),
  bySeatsAndBudget:group(t=>t.x[0]+'/'+t.x[6]),byMission:group(t=>t.c.sides+'/'+t.c.mode+'/'+t.c.victory),
  byFog:group(t=>t.c.fog),byStartingSeat:group(t=>t.seat+1)}
output(url('test-diagnosis.json'),JSON.stringify(result,null,2)+'\n')
console.log(result.all)
