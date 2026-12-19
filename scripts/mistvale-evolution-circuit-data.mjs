// First reconstruct the player's information set. Only AFTER the act
// does the referee attach labels, closing the window at the next turn
// of that physical seat (or terminal). IDs survive board rotation.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {version,packed,compress,root} from './mistvale-evolution-jobs.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {book,blocks,input,setup} from './mistvale-evolution-council-games.mjs'
import {vector} from './mistvale-evolution-circuit-vector.mjs'

const url=new URL(import.meta.url)
const rev=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',...[
  'circuit-vector','council-games','known-forts','runtime','rescue'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='circuit-data/'+rev
export const home=join(root,'training/mistvale/evolution/circuit')
export const sets=[blocks,[8],[9]]
export const dir=join(home,'rows',rev)
export function dataPlan(){
  const sources=sets.map(keys=>setup(keys))
  const panels=sources.map(db=>book(db))
  const maps=Array.from(new Set(panels.flatMap(t=>t.rows.map(t=>t.terrain))))
  assert.equal(maps.length,216)
  const plan={rev,parents:panels.map(t=>t.summary),maps}
  const key=digest(plan)
  const tasks=sources.flatMap(db=>db.tasks).map(t=>({t,key:digest([key,t.key]),
    file:join(dir,'games',t.i+'-'+t.seat+'.json.gz')}))
  assert.equal(tasks.length,648)
  return {plan,key,tasks}
}
export function outcome(hit,hp){
  const after=Math.max(0,hit.after)
  const loss=Math.max(0,after-hp)/Math.max(1,after)
  const dead=+(hp<=0)
  return [.62*dead+.38*loss,dead,loss]
}
export function observe(M,s,a){
  const u=s.units.find(w=>w.id===a.id),b=s.units.find(w=>w.id===a.target)
  if(!u||!b||u.z||b.z||u.guard||u.transport||b.side<=0||b.guard||b.transport)return
  const p=M.preview(s,u.id,b.id,a.attack)
  if(!p)return
  const odds=M.exchangeOdds(u,b,p)
  return {x:vector(M,s,u,b,a.attack,odds),hp:u.hp,enemy:b.hp}
}
function health(s,id){return s.units.find(t=>t.id===id)?.hp??0}
export function episodes(M,proof,data){
  const {row:{config,seat,terrain,split,rival}}=proof
  assert.equal(split,'search')
  assert.equal(rival,'v1312')
  assert.equal(data.hash,traceHash(data.trace))
  const g=open(config),rows=[],pending=[],events=new Set(data.events.map(e=>e.offset))
  let orphan=false,turn=0,count=0,losses=0
  function close(end){
    const casualties=g.result().losses[seat]-losses
    for(const t of pending){
      const hp=health(g.s,t.actor)
      rows.push({...t,end,hpNext:hp,y:outcome(t,hp),casualties})
    }
    pending.length=0
  }
  try{
    assert.equal(data.terrain,terrain)
    assert.equal(terrain,digest(M.mapOf(g.view()).tiles))
    assert.equal(g.s.rng>>>0,data.combat)
    for(const [offset,[k,r,a]] of data.trace.entries()){
      assert.equal(g.s.phase,'playing')
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(!orphan&&!g.s.units.some(t=>!t.side&&t.type==='leader')){
        orphan=true;g.remnantTurns[k]++
      }
      if(k===seat&&r!==turn){
        if(pending.length)close(offset)
        turn=r
        count=0
        losses=g.result().losses[seat]
      }
      let state
      if(k===seat&&r<=30&&a.kind==='attack'&&!orphan&&(count++<6||events.has(offset))){
        const v=g.view()
        v.config.seed=0
        state=observe(M,M.v4Visible(v),a)
      }
      g.act(a)
      if(state){
        const after=health(g.s,a.id)
        pending.push({...state,after,actor:a.id,round:r,offset,controlled:events.has(offset),
          enemyNext:health(g.s,a.target)})
      }
      if(a.kind==='end'||k!==g.side)orphan=false
    }
    if(pending.length)close(data.trace.length)
    assert.deepEqual(data.result,g.result())
    return rows
  }finally{g.dispose()}
}
if(workerData===tag){
  const M=runtime(),get=input()
  installKnownForts(M)
  await batch(url,tag,null,({t,key,file})=>{
    const {proof}=get(t),{link,log,data}=packed(t.file)
    assert.equal(digest([t.key,proof,data,log]),link)
    const rows=episodes(M,proof,data)
    const payload={key,link,index:t.index,i:t.i,seat:t.seat,players:t.players,terrain:data.terrain,rows}
    assert.ok(!existsSync(file))
    compress(file,{hash:digest(payload),payload})
    return rows.length
  })
}
export function dataset(db=dataPlan(),sealed=true){
  const hashes=[],games=[]
  for(const {t,key,file} of db.tasks){
    const {hash,payload}=packed(file)
    assert.equal(payload.key,key)
    assert.equal(hash,digest(payload))
    assert.equal(payload.link,packed(t.file).link)
    hashes.push(hash)
    games.push(payload)
  }
  const counts=games.reduce((v,t)=>{
    v.rows+=t.rows.length
    v.alive+=t.rows.filter(t=>t.after>0).length
    v.answered+=t.rows.filter(t=>t.after>0&&t.hpNext===0).length
    v.controlled+=t.rows.filter(t=>t.controlled).length
    return v
  },{rows:0,alive:0,answered:0,controlled:0})
  const info={key:db.key,games:games.length,...counts,hash:digest(hashes)}
  write(dir,'summary',info,sealed)
  return {info,games}
}
export async function run({threads=4,verify=false}={}){
  const db=dataPlan()
  const sealed=verify||existsSync(join(dir,'summary.json')),release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',db.plan,sealed)
    const todo=db.tasks.filter(t=>!existsSync(t.file))
    if(sealed)assert.equal(todo.length,0)
    console.log(JSON.stringify({dir,todo:todo.length}))
    if(todo.length)await batch(url,tag,todo,null,threads)
    const {info}=dataset(db,sealed)
    console.log(JSON.stringify(info))
    return info
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},threads:{type:'string'}}})
  await run({...v,threads:Number(v.threads??4)})
}
