import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {menu,rank,stats,experiment,root} from '../scripts/mistvale-evolution-inlet-mix.mjs'
import {references,split} from '../scripts/mistvale-evolution-inlet-mix-source.mjs'
import {programme,hybrids} from '../scripts/mistvale-evolution-inlet-mix-policy.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'

test('crossing the two decisions keeps four distinct policies',()=>{
  assert.deepEqual(hybrids,{commit:['screen','relay'],redirect:['relay','screen']})
  for(const k of menu.slice(1))assert.equal(typeof programme(k),'function')
  assert.throws(()=>programme('bogus'))
})
test('per seat credit is unique when both hybrids win',()=>{
  const y={win:false,timeout:true,hash:'a'},other={win:true,timeout:false,hash:'b',losses:7,rounds:24}
  const results={base:y,relay:y,screen:y,redirect:other,commit:other}
  const s=stats([{results,aliases:{},played:['commit','redirect']}],{player:'base',order:menu})
  assert.deepEqual([s.extraWins,s.wins,s.variants,s.played,s.extraPolish],[1,1,2,2,0])
})
const ready=existsSync(join(root,'plan.json'))
test('full paired panel and frozen predictions exclude the diagnostic map and the second layouts',{skip:!ready},()=>{
  const p=experiment()
  assert.deepEqual(get(root,'plan'),p)
  assert.equal(p.jobs[0].map.i,7611)
  assert.equal(p.jobs.slice(1).reduce((n,t)=>n+t.map.players,0),176)
  for(const k of [1,32]){
    const t=p.jobs[k]
    const a=references(t)
    assert.equal(a.length,t.map.players)
    assert.ok(a.every(r=>r.base&&r.screen&&r.relay))
  }
  const m=p.jobs[32].map
  assert.deepEqual(rank([],m,0),rank([{i:m.i,results:[]}],m,0))
  assert.deepEqual(rank([],m,0),rank([],{...m,config:{...m.config,seed:7}},0))
})
test('replay detects the actual second-shot fork and checks all branches already closed',{skip:!ready},()=>{
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const job=get(root,'plan').jobs[0],a=references(job),{map}=job,dir=join(root,''+map.i)
    const p=get(dir,'plan')
    for(const seat of map.seats)for(const [k,[parent]] of Object.entries(hybrids)){
      const ref=a[seat][parent].one
      const q=split(M,mask,map,seat,ref,k)
      assert.equal(q.offset,seat===0?679:k==='commit'?743:1597)
      if(!existsSync(join(dir,'seat-'+seat+'.json')))continue
      const row=get(dir,'seat-'+seat)
      assert.deepEqual(row.cuts[k],q)
      const {one,link}=verified(dir,digest(p),map,seat,k)
      assert.deepEqual([link,one.data.hash],[row.links[k],row.results[k].hash])
      assert.deepEqual(one.data.trace.slice(0,q.offset),ref.data.trace.slice(0,q.offset))
    }
  }finally{mask.close();undo()}
})
