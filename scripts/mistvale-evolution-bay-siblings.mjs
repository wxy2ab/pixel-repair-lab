// A failed execution is an observation, not a verdict on the whole
// strategy. Compare two unused siblings against two other strategies.
// Average over all three possible pairs instead of choosing the best pair.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {home} from './mistvale-evolution-bay-complete.mjs'
import {records} from './mistvale-evolution-bay-contact.mjs'
import {families} from './mistvale-evolution-harbor-family.mjs'
import {outcome} from './mistvale-evolution-harbor-rerank.mjs'
const revision=version([import.meta.url,'mistvale-evolution-bay-contact.mjs','mistvale-evolution-harbor-rerank.mjs',
  'mistvale-evolution-harbor-family.mjs'])
export function cases(t){
  if(t.results.base.win)return []
  const won=a=>t.results[a].win
  const {i,index,players,seat}=t
  return Object.entries(families).flatMap(([family,[first,...rest]])=>{
    if(won(first))return []
    const other=Object.entries(families).filter(([g])=>g!==family).map(([,arms])=>arms[0])
    const skip=other.map(a=>other.filter(b=>b!==a).some(won))
    const sibling=rest.filter(won)
    const history=t.contact[first]
    return [{i,index,players,seat,family,first,signal:outcome(history),
      siblings:sibling,switched:skip.filter(Boolean).length,others:other.filter(won),
      repeated:rest.some(a=>t.results[a].hash===t.results[first].hash)}]
  })
}
export function count(rows){
  const n=rows.length
  const same=rows.filter(t=>t.siblings.length).length
  const other=rows.reduce((v,t)=>v+t.switched,0)/3
  const exclusive=rows.filter(t=>t.siblings.length&&!t.switched).length
  const duplicate=rows.filter(t=>t.repeated).length
  const seats=new Set(rows.map(t=>t.i+'/'+t.seat)).size
  return {n,seats,same,other,exclusive,duplicate}
}
const split=(rows,f)=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,g])=>[k,count(g)]))
export function run(verify=false){
  const source=Array.from({length:21},(_,j)=>records(43+j)).flat()
  const plan={revision,source:digest(source),families,first:43,last:63,budget:2,
    scope:'Original did not win; first listed execution in this family did not win either. Same seat may appear across families.'}
  const key=digest(plan),dir=join(home,'second',key)
  write(dir,'plan',plan,verify)
  const rows=source.flatMap(cases)
  const csv=[['batch','map','seat','players','family','failed','contact','same_successes','other_successes','other_successful_pairs','duplicate']]
  for(const r of rows)csv.push([r.index,r.i,r.seat,r.players,r.family,r.first,r.signal,
    r.siblings.join('|'),r.others.join('|'),r.switched,+r.repeated])
  const groups=Object.fromEntries(Object.keys(families).map(f=>{
    const g=rows.filter(t=>t.family===f)
    assert.equal(count(g).seats,g.length)
    return [f,{...count(g),players:split(g,t=>t.players),contact:split(g,t=>t.signal),
      windows:split(g,t=>43+3*Math.floor((t.index-43)/3))}]
  }))
  const summary={key,hash:digest(rows),csv:table(dir,'failed',csv,verify),all:count(rows),
    groups,contact:split(rows,t=>t.signal),players:split(rows,t=>t.players)}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify({key,all:summary.all,contact:summary.contact,players:summary.players}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
