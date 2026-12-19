// Retrospective, training-only diagnosis. The fastest winning branch
// gives an upper bound, never an input to an executable search order.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as fit,loadFrozen,evaluateSeat} from './mistvale-evolution-horizon-fit.mjs'
import {setup,block} from './mistvale-evolution-horizon-games.mjs'
import {oldTrials} from './mistvale-evolution-horizon-compare.mjs'

export const dir=join(fit,'diagnosis')
export function classify(cost,options){
  const {limit,active}=cost
  const choices=Object.values(options).filter(t=>t.win)
  const possible=choices.some(t=>t.actions<=limit)
  if(active.won){
    assert.ok(possible&&active.spent<=limit)
    return 'won'
  }
  if(!choices.length)return 'noWinner'
  if(!possible)return 'tooLong'
  return 'missed'
}
export function diagnose(count=24,verify=false){
  assert.ok(Number.isInteger(count)&&count>=1&&count<=24)
  const env=setup(true),cases=[],links=[],seen=new Set()
  for(let j=0;j<count;j++){
    const {summary,search}=loadFrozen(j)
    const audit=read(join(fit,'through-'+j+'.json')),book=block(j,env)
    assert.equal(digest(summary),audit.frozen)
    assert.equal(book.hash,audit.batch)
    assert.deepEqual([...seen],summary.terrains)
    links.push(digest(audit))
    for(const [idx,row] of book.rows.entries()){
      seen.add(row.terrain)
      if(row.original.win)continue
      const {trial,options}=evaluateSeat(search,row,oldTrials(row,j))
      assert.deepEqual(trial,audit.trials[idx])
      const wins=Object.entries(options).filter(([,t])=>t.win)
        .map(([arm,t])=>({arm,commands:t.actions})).sort((a,b)=>a.commands-b.commands)
      const limits=Object.fromEntries([1,2,4].map(k=>{
        const cost=trial.search.cost[k]
        return [k,{status:classify(cost,options),spent:cost.active.spent,limit:cost.limit,
          completed:cost.active.completed,cut:cost.active.cut}]
      }))
      cases.push({id:row.id,seat:row.seat,players:row.players,wins,limits})
    }
  }
  const caps={}
  for(const k of [1,2,4]){
    const n=status=>cases.filter(t=>t.limits[k].status===status).length
    caps[k]={won:n('won'),missed:n('missed'),tooLong:n('tooLong'),noWinner:n('noWinner')}
    assert.equal(Object.values(caps[k]).reduce((a,b)=>a+b),cases.length)
  }
  const record={revision:version([import.meta.url]),count,links,caps,cases}
  write(dir,'first-'+count,record,verify)
  return {count,failed:cases.length,caps,hash:digest(record)}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'}}})
  console.log(JSON.stringify(diagnose(Number(v.count??24),v.verify)))
}
