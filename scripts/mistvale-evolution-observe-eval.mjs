// Entire rotations and their observed outcomes are reserved for reporting.
// The new gate and an observation ablation must be fixed before reading them.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {home as routing} from './mistvale-evolution-routing-games.mjs'
import {ballot} from './mistvale-evolution-routing-policy.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {reference,archive,disjoint} from './mistvale-evolution-observe-data.mjs'
import {frozen} from './mistvale-evolution-observe-fit.mjs'
import {predict} from './mistvale-evolution-observe-learn.mjs'
import {portable} from './mistvale-evolution-observe-portable.mjs'

export function scoreRow(r,gates){
  const {i,seat,players,menu,base,shared,x}=r
  assert.equal(!!menu,!!x)
  if(!menu)assert.deepEqual(base,shared)
  const results={base,shared},ratings={}
  for(const [name,gate] of Object.entries(gates)){
    const score=!x?null:gate.version===1?ballot(gate,menu).score:predict(gate,x)
    const use=!!x&&score>gate.margin
    ratings[name]={score,use}
    results[name]=use?shared:base
  }
  return {i,seat,players,round:r.round??null,offset:r.offset??null,family:menu?.kind??'same',ratings,results}
}
export function evaluate({through=1,indices=[3,4],verify=false}={}){
  assert.ok(indices.length&&indices.every(i=>Number.isInteger(i)&&i>0&&i<16384))
  const {training,summary,dir,model,original}=frozen(through)
  const gates={legacy:reference().gate,ablation:original,observed:model.gate}
  const target=join(dir,'dev-'+indices.join('-'))
  const arms=['base','shared',...Object.keys(gates)]
  const spec={revision:version([import.meta.url,'mistvale-evolution-campaign-stats.mjs']),
    player:summary.model,training:digest(summary),gates:digest(gates),arms,indices,primary:'observedVsBase'}
  write(target,'protocol',spec,verify)
  const data=[],sources=[],holdout=[]
  for(const index of indices){
    const {rows,...signature}=archive('dev',index,verify)
    sources.push(signature)
    holdout.push(...rows)
    data.push(...rows.map(r=>scoreRow(r,gates)))
  }
  assert.equal(disjoint(training,holdout),summary.maps+36*indices.length)
  const stats=report(data,arms)
  const diagnostic=Object.fromEntries([...Map.groupBy(data,r=>r.family)].map(([k,rows])=>[k,{
    seats:rows.length,possible:rows.filter(({results:r})=>r.base.win||r.shared.win).length,
    wins:Object.fromEntries(arms.map(a=>[a,rows.filter(t=>t.results[a].win).length]))}]))
  const ceilings=data.filter(({results:r})=>r.base.win||r.shared.win).length
  const result={...spec,sources,stats,diagnostic,ceilings,decisions:digest(data)}
  write(target,'decisions',data,verify)
  write(target,'summary',result,verify)
  return result
}

export async function run({through=1,index=3,count=2,follow=false,verify=false}={}){
  assert.ok([through,index,count].every(Number.isInteger)&&through>=0&&index>=1&&count>=1&&count<=16)
  const {dir}=frozen(through)
  console.log(JSON.stringify(portable(dir,verify)))
  const indices=[]
  for(let i=index;i<index+count;i++){
    const path=join(routing,'dev','batch-'+i,'outcomes.json')
    if(follow&&!verify)while(!existsSync(path))await wait(20000)
    assert.ok(existsSync(path),'Missing full seat rotation '+i)
    indices.push(i)
    const prefix=join(dir,'dev-'+indices.join('-'),'summary.json')
    const s=evaluate({through,indices:[...indices],verify:verify||existsSync(prefix)})
    assert.equal(digest(read(prefix)),digest(s))
    for(const [n,r] of Object.entries({all:s.stats.all,...s.stats.byPlayers})){
      console.log(JSON.stringify({through,indices,n,games:r.games,
        wins:Object.fromEntries(Object.entries(r.arms).map(([k,v])=>[k,v.wins])),
        ...r.pairs.observedVsBase}))
    }
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},index:{type:'string'},count:{type:'string'},
    follow:{type:'boolean'},verify:{type:'boolean'}}})
  for(const key of ['through','index','count'])if(key in v)v[key]=Number(v[key])
  await run(v)
}
