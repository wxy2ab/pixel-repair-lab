// SEARCH only. Set every seat and stratum before inspecting the board.
// No game policy or outcome is used to select either panel.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-v136-forks.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {validate} from './mistvale-evolution-tideline-base.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {history} from './mistvale-evolution-inlet-continuation-bank.mjs'
import {queue as gap} from './mistvale-evolution-inlet-gap-bank.mjs'
import {queue as replica} from './mistvale-evolution-inlet-prospect-bank.mjs'
import {root as previous} from './mistvale-evolution-inlet-pivot-bank.mjs'
import {root as ground,queue as paired} from './mistvale-evolution-inlet-ground-bank.mjs'

import {design,root as original} from './mistvale-evolution-inlet-outlook-bank.mjs'

import {root as confirmation} from './mistvale-evolution-inlet-outlook-confirm-bank.mjs'

const revision=version([...sources('mistvale-evolution-inlet-advance-bank.mjs'),
  'mistvale-evolution-inlet-outlook-bank.mjs'])
export const root=join(home,'..','inlet-advance-bank',revision)
const parent='1bb7f6a76a89996c9775e61edbb1d0a48d9ccc3facc01ad5f4624214862f34d9'
const second='6ad1cee69784974635e0474c6d5f7d018011474236849ddff3b65b8386b8b2eb'
function terrain(c){
  const g=open(c)
  try{
    const leaders=g.s.units.filter(t=>t.type==='leader'&&t.hp>0)
    assert.deepEqual(leaders.map(t=>t.side).sort(),c.races.map((_,j)=>j))
    assert.equal(new Set(leaders.map(t=>t.x+'/'+t.y)).size,c.sides)
    return digest(M.mapOf(g.view()).tiles)
  }finally{g.dispose()}
}
function state(){
  const prior=history(),a=gap(),b=replica(),p=get(previous,'manifest'),g=paired()
  const proof=get(ground,'verified')
  assert.deepEqual([g.key,proof.last,digest(p)],[proof.key,12016,get(previous,'verified').key])
  const inputs=[prior.key,a.key,b.key,digest(p),g.key],first=get(original,'manifest')
  assert.deepEqual([digest(first),get(original,'verified'),first.inputs,first.split,first.batches.map(t=>t[0])],
    [parent,{key:parent,count:48,seats:96},inputs,'search',[12017,12018,12019,12020]])
  validate(first.maps,'search')
  const next=get(confirmation,'manifest')
  assert.deepEqual([digest(next),get(confirmation,'verified'),next.inputs,next.split,next.batches.map(t=>t[0])],
    [second,{key:second,count:48,seats:96},[...inputs,parent],'search',[12021,12022,12023,12024]])
  validate([...first.maps,...next.maps],'search')
  const old=[...a.maps,...b.maps,...p.maps,...g.maps,...first.maps,...next.maps]
  assert.ok(old.every(m=>m.index<12025))
  return {inputs:[...inputs,parent,second],first:first.maps,next:next.maps,
    seen:new Set([...prior.excluded,...old.map(t=>t.terrain)]),
    seeds:new Set([...prior.seeds,...old.map(t=>t.config.seed)])}
}

const fogs=['off','partial','all']
export function city(j,{seed,sides,races}){
  assert.ok(Number.isInteger(j)&&j>=0&&j<24&&[3,4].includes(sides))
  assert.equal(new Set(races).size,sides)
  const seat=j%sides,block=Math.floor(j/sides),rep=Math.floor(j/12)
  // Rotate the fog over the three seats or reverse the four seat
  // assignments. The second copy never repeats the controlled seat.
  const variant=sides===3?block%4:seat^(rep*3)
  const f=sides===3?(seat+rep+variant)%3:block%3
  const config={seed,sides,races,race:races[0],mode:'city',size:3+(variant>>1),
    victory:'eliminate',fog:fogs[f],richness:1+(f+variant+rep)%3}
  if(variant%2)config.townLimits={actions:1,trade:1,build:1,train:1,craft:1,project:1}
  return {seat,config}
}

function generate(){
  const {inputs,first,next,seen,seeds}=state(),batches=[],duels=[],groups=[]
  const targets=[,,duels,[],[]]
  for(let index=12025;targets.some((ms,n)=>ms.length<(n===2?48:24));index++){
    assert.ok(index<12072&&!existsSync(join(home,'..','routing','search','batch-'+index)))
    const b=trainingBoards(index,{worker:true})
    batches.push([index,b.hash])
    for(const t of b.tasks){
      const n=t.players,maps=targets[n],j=maps.length
      if(t.seat||j>=(n===2?48:24))continue
      const {row}=b.load(t),seed=row.config.seed
      assert.deepEqual([row.split,Math.floor(t.i/36),row.config.sides],['search',index,n])
      if(seeds.has(seed))continue
      const recipe=n===2?{config:design(j,seed)}:city(j,row.config)
      const {config}=recipe,hash=terrain(config)
      if(seen.has(hash))continue
      if(n===2)for(const before of [first,next])assert.deepEqual(config,{...before[j].config,seed})
      seen.add(hash);seeds.add(seed)
      maps.push({index,i:t.i,...recipe,players:n,seats:config.races.map((_,k)=>k),terrain:hash})
    }
  }
  for(let j=0;j<24;j++)groups.push(targets[3][j],targets[4][j])
  return {revision,split:'search',inputs,batches,duels,groups}
}

function proof(plan){
  const {duels,groups,batches}=plan
  validate([...duels,...groups],'search')
  assert.deepEqual([duels.length,groups.length],[48,48])
  const counts=[]
  for(const n of [3,4]){
    const rows=groups.filter(t=>t.players===n)
    assert.equal(rows.length,24)
    const seats=Array(n).fill(0)
    for(const [j,{seat,config:c}] of rows.entries()){
      assert.deepEqual([seat,c.mode,c.victory],[j%n,'city','eliminate'])
      seats[seat]++
    }
    for(const limited of [false,true])for(const size of [3,4])for(const fog of fogs){
      const pair=rows.filter(({config:c})=>!!c.townLimits?.actions===limited&&c.size===size&&c.fog===fog)
      assert.equal(pair.length,2)
      assert.notEqual(pair[0].seat,pair[1].seat)
    }
    for(const r of [1,2,3])assert.equal(rows.filter(m=>m.config.richness===r).length,8)
    counts.push({players:n,maps:rows.length,seats})
  }
  return {key:digest(plan),duels:48,groups:48,scheduled:144,counts,batches:batches.map(t=>t[0])}
}
function check(plan){
  const receipt=proof(plan)
  assert.deepEqual(get(root,'manifest'),plan)
  assert.deepEqual(get(root,'verified'),receipt)
  return {duels:plan.duels,groups:plan.groups,key:receipt.key}
}
export function queue(){return check(generate())}
export function reserve(verify=false){
  const plan=generate(),receipt=proof(plan)
  save(root,'manifest',plan,verify)
  save(root,'verified',receipt,verify)
  return check(plan)
}
if(import.meta.main){
  reserve(process.argv.includes('--verify'))
  console.log(root,JSON.stringify(get(root,'verified')))
}
