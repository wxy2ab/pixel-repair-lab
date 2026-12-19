// Only complete snapshots on the same training seats and the same opponent.
// A change of route must strictly improve the best replay of that seat.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
const base=join(root,'training/mistvale/evolution'),home=join(base,'relief/union')
const revision=version([import.meta.url,...['beacon-search','beacon-atlas','sentry-atlas','relief-ledger',
  'relief-revisit','relief-fleet','relief-adjust'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const retry='94a65db901e1f3b6a550ed638c7242c3415a25f6a76e1fe8fc411538e81ea44a'
const rev='relief/revisit/a16b9e478945d2a7ed529b71222ca276cac4c5733bd0ca32914c117ffad8df38'
const fleet=rev+'/fleet/c9f7195e576b6bb77ee9a7a41ad74c920020f8fd0b2c27b0d85d720a953b35ab'
const adj=fleet+'/adjust/e53ef8e36f39fd04d906ca0fcc731e835d6225feffe6994688170a12ae3873c3'
const locations={ledger:'relief/ledger',economy:'tempo/vault/d2fe9d305940663ea3e08e91f8a7aeb18e86f1d836a8dacb6850efe3ea268430',rev,fleet,adj}
const load=(dir,name)=>read(join(base,dir,name+'.json'))
const key=t=>t.i+'/'+t.seat
function latest(name){
  const path=locations[name]
  if(name==='economy')return ''
  const available=readdirSync(join(base,path)).filter(t=>existsSync(join(base,path,t,'summary.json')))
  if(name==='ledger'){
    const prior=available.filter(t=>/^[0-9a-f]{64}$/.test(t)).map(t=>({t,p:load(path+'/'+t,'plan')}))
      .filter(({p})=>p.retry===retry&&p.split==='search'&&p.rival==='v1312'&&p.through>=400)
    return prior.sort((a,b)=>b.p.through-a.p.through)[0].t
  }
  return available.filter(t=>/^\d+$/.test(t)).sort((a,b)=>Number(b)-Number(a))[0]
}
function source(name,step){
  assert.ok(name in locations)
  const folder=locations[name]
  assert.ok(name==='ledger'?/^[0-9a-f]{64}$/.test(step):name==='economy'?step==='':/^\d+$/.test(step))
  const dir=step?folder+'/'+step:folder
  const parent=name==='ledger'?dir:folder,plan=load(parent,'plan')
  const meta=load(dir,'summary'),rows=load(dir,'rows')
  assert.equal(digest(plan),parent.split('/').at(-1))
  assert.equal(meta.key,digest(plan))
  assert.equal(meta.hash,digest(rows))
  assert.equal(rows.length,648)
  if(meta.attempts&&typeof meta.attempts==='string')assert.equal(meta.attempts,digest(load(dir,'attempts')))
  if(name==='ledger')assert.deepEqual([plan.retry,plan.split,plan.rival],[retry,'search','v1312'])
  return {name,rows,meta,link:{name,step,hash:digest(meta)}}
}
export function merge(rows,other,verify){
  const changes=[]
  assert.equal(other.length,rows.length)
  const signature=t=>[t.i,t.seat,t.players,t.index,t.terrain,t.shared.hash,t.base.hash]
  for(const [j,t] of other.entries()){
    const old=rows[j]
    assert.deepEqual(signature(t),signature(old))
    if(!better(old.score,t.score))continue
    const {arm,witnessed,score}=t
    assert.ok(witnessed&&score.win&&!score.timeout)
    verify(old,{arm,witnessed,score})
    changes.push({id:key(t),newWin:!old.score.win,arm,link:witnessed.link})
    Object.assign(old,{arm,witnessed,score})
  }
  return changes
}
export function combine(steps,check=false,cache=new Set()){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const [first,...parts]=Object.keys(locations).map(name=>source(name,steps[name]))
  const plan={revision,sources:[first,...parts].map(t=>t.link)},stamp=digest(plan)
  if(check)assert.equal(stamp,check)
  const dir=join(home,stamp),rows=first.rows,get=input(),added=[]
  for(const part of parts){
    const changes=merge(rows,part.rows,(old,item)=>{
      const {arm,witnessed,score}=item,tag=digest([key(old),old.terrain,item])
      if(cache.has(tag))return
      const {proof}=get(old)
      assert.match(witnessed.path,/^training\/mistvale\/evolution\//)
      const file=join(root,witnessed.path)
      const {request,game,link}=packed(file)
      assert.equal(digest([request,game]),link)
      assert.deepEqual(evidence(old,proof,arm,file,link,game.data,score),item)
      cache.add(tag)
    })
    for(const t of changes)added.push({...t,source:part.name})
  }
  const stats=summary(rows),sizes=[2,3,4].map(players=>{
    const xs=rows.filter(t=>t.players===players)
    return {players,n:xs.length,won:xs.filter(t=>t.score.win).length}
  })
  assert.equal(stats.won,first.meta.won+added.filter(t=>t.newWin).length)
  assert.equal(stats.maps,216)
  assert.equal(new Set(rows.map(key)).size,648)
  const report={key:stamp,hash:digest(rows),...stats,sizes,steps,added}
  for(const [k,v] of Object.entries({plan,rows,summary:report}))write(dir,k,v,!!check)
  console.log(JSON.stringify({stamp,through:first.meta.through,rev:steps.rev,fleet:steps.fleet,adj:steps.adj,
    won:stats.won,complete:stats.complete,none:stats.none,sizes}))
  return {done:first.meta.final&&steps.adj==='33'&&steps.fleet==='194'&&existsSync(join(base,rev,'seal.json')),report}
}
export async function run({verify,follow}={}){
  assert.ok(!verify||!follow)
  if(verify){
    assert.match(verify,/^[a-f0-9]{64}$/)
    return combine(read(join(home,verify,'summary.json')).steps,verify)
  }
  const cache=new Set()
  let prior,end=Date.now()+7200000
  do{
    const current=Object.fromEntries(Object.keys(locations).map(name=>[name,latest(name)]))
    const tag=digest([current,existsSync(join(base,rev,'seal.json'))])
    if(tag!==prior){
      const out=combine(current,false,cache)
      if(out.done||!follow)return out
      prior=tag
      end=Date.now()+7200000
    }
    if(Date.now()>=end)throw Error('No new complete snapshots in two hours')
    await wait(120000)
  }while(follow)
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'string'},follow:{type:'boolean'}}})
  await run(values)
}
