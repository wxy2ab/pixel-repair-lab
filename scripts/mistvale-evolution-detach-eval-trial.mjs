// Exactly one predeclared experiment. Only leaders seats are rerun.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs,isDeepStrictEqual} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {native,game,check,load,sealed,setup} from './mistvale-evolution-detach-eval-control.mjs'
import {home} from './mistvale-evolution-detach-eval-maps.mjs'

const url=new URL(import.meta.url)
const moduleName='mistvale-evolution-detach-policy.mjs'
const revision=version([url.href,'mistvale-evolution-detach-eval-control.mjs','mistvale-evolution-campaign-stats.mjs',
  'mistvale-evolution-fork-play.mjs','mistvale-parallel.mjs'])
const tag='detach-trial/'+revision+'/'
export function sources(name=moduleName){
  const files=new Map()
  function scan(file){
    if(files.has(file))return
    assert.match(file,/^mistvale-[a-z0-9-]+\.mjs$/)
    const body=readFileSync(new URL('./'+file,url),'utf8').replaceAll('\r\n','\n')
    files.set(file,digest(body))
    assert.doesNotMatch(body,/\b(?:require|import)\s*\(/,'Dynamic dependency outside fixed driver')
    const pattern=/^\s*(?:import\s+(?:[^'";]*?\s+from\s*)?|export\s+(?:\*|\{[^}]*\})\s*from\s*)['"]([^'"]+)['"]/gm
    for(const [,src] of body.matchAll(pattern)){
      assert.ok(src.startsWith('./'),'Only self-contained policy dependencies: '+src)
      scan(src.slice(2))
    }
  }
  scan(name)
  return [...files].sort(([a],[b])=>a<b?-1:a>b?1:0)
}
export function jobs(maps){
  const seen=new Set()
  const tasks=[]
  for(const [j,map] of maps.entries()){
    const {i,players,index,victory}=map
    assert.ok(!seen.has(i)&&[2,3,4].includes(players))
    seen.add(i)
    assert.ok(victory==='leaders'||victory==='eliminate')
    if(victory==='leaders')for(let seat=0;seat<players;seat++)tasks.push({i,players,index,seat,j})
  }
  return tasks
}
export function design(){
  const db=setup(),tasks=jobs(db.maps)
  assert.equal(tasks.length,108)
  const plan={revision,control:db.key,model:db.plan.model,module:moduleName,source:sources(),
    rule:'leaders: detach vs staged-both; eliminate: unchanged staged-both. All opponents staged-both.',
    rotation:tasks,simulation:'Native, independent from start. One all-staged reference per physical map.',
    audit:'Replay all actions. Rerun the first leader map of each size per batch, changed winners, changes of timeout, and repaired orders.',
    primary:'all 108 leaders seats; whole panel and player strata descriptive only'}
  const key=digest(plan),dir=join(home,'trial',key)
  return {db,tasks,plan,key,dir}
}
export function paired(map,base,alt,seat){
  assert.equal(base.combat,alt.combat)
  assert.equal(base.terrain,map.terrain)
  assert.equal(alt.terrain,map.terrain)
  const a=base.trace,b=alt.trace
  let j=0
  while(j<a.length&&j<b.length&&isDeepStrictEqual(a[j],b[j]))j++
  if(j===a.length||j===b.length){
    assert.equal(a.length,b.length,'A trace was truncated')
    assert.equal(base.hash,alt.hash)
    assert.deepEqual(base.result,alt.result)
    return null
  }
  assert.deepEqual(a[j].slice(0,2),b[j].slice(0,2))
  assert.equal(a[j][0],seat,'Opponent changed before treatment')
  assert.notEqual(base.hash,alt.hash)
  return {offset:j,round:a[j][1],before:a[j][2],after:b[j][2]}
}
export function repeatNeeded(first,base,trial){
  return !!(first||base.repairs.length||trial.repairs.length||
    base.result.winner!==trial.result.winner||
    (base.result.reason==='timeout')!==(trial.result.reason==='timeout'))
}
// No result or reference command is available to a worker. Start the join
// only after both independent partitions have completed physical play.
export async function waitForSeal(ready,pause){
  while(!ready())await pause()
}
function record(env,t){
  const map=env.db.maps[t.j]
  const request=digest([env.key,t,map])
  return {map,request,file:join(env.dir,'games',t.i+'-'+t.seat+'.json.gz')}
}
function readOne(env,t){
  const {file,request}=record(env,t),stored=packed(file)
  assert.equal(stored.request,request)
  assert.equal(stored.link,digest([request,stored.game]))
  return stored
}
async function controller(env){
  const {detach}=await import('./'+moduleName)
  assert.equal(typeof detach,'function')
  assert.deepEqual(sources(),env.plan.source)
  return detach
}
if(!isMainThread&&workerData?.startsWith?.(tag)){
  const env=design(),M=native(),detach=await controller(env)
  installKnownForts(M)
  await batch(url,tag+env.key,null,k=>{
    const t=env.tasks[k],{map,file,request}=record(env,t)
    assert.ok(!existsSync(file))
    const actual=game(M,env.db,map,t.seat,detach)
    check(M,map,actual,t.seat)
    const link=digest([request,actual])
    compress(file,{request,game:actual,link})
    return link
  })
}
export function evaluate(rows,key){
  assert.equal(rows.length,216)
  assert.equal(new Set(rows.map(t=>t.terrain)).size,72)
  const active=rows.filter(t=>t.victory==='leaders')
  assert.equal(active.length,108)
  for(const row of rows){
    if(row.victory==='eliminate'){
      assert.equal(row.trial,null)
      assert.deepEqual(row.results.staged,row.results.detach)
    }else assert.ok(row.trial)
  }
  const score=group=>report(group,['staged','detach'])
  return {key,hash:digest(rows),physical:{parents:72,candidates:108},leaders:score(active),
    all:score(rows),leadersByBatch:Object.fromEntries([...Map.groupBy(active,t=>t.index)].map(([n,a])=>[n,score(a)]))}
}
function verifyAll(M,env,control,driver,verify,repeat){
  const {db,tasks,dir,key}=env,seen=new Set(),rows=[],receipts=[]
  let next=0
  for(const [j,map] of db.maps.entries()){
    const {i,index,players,victory,terrain,fog}=map
    const base=load(db,map)
    assert.deepEqual(control.records[j],{i,link:base.link})
    assert.deepEqual(check(M,map,base.game),base.receipt)
    const label=index+'/'+players,first=victory==='leaders'&&!seen.has(label)
    if(first)seen.add(label)
    let repeatParent=false
    const reruns=[]
    const cert=join(dir,'audit',i+'.json'),cached=existsSync(cert)
    for(let seat=0;seat<players;seat++){
      const a=base.game.data
      let b=a,trial=null,change=null,observations=null
      if(victory==='leaders'){
        const t=tasks[next++]
        assert.deepEqual(t,{i,players,index,seat,j})
        const one=readOne(env,t)
        check(M,map,one.game,seat)
        b=one.game.data
        trial=one.link
        observations=one.game.observations.length
        change=paired(map,a,b,seat)
        if(repeatNeeded(first,a,b)){
          repeatParent=true
          reruns.push({seat,link:trial})
          if(!cached||repeat){
            assert.ok(!verify||repeat,'Missing candidate audit')
            assert.equal(digest(game(M,db,map,seat,driver)),digest(one.game))
          }
        }
      }
      rows.push({index,i,seat,players,victory,terrain,fog,control:base.link,trial,change,observations,
        repairs:[a.repairs.length,b.repairs.length],results:{staged:terminal(a,seat),detach:terminal(b,seat)}})
    }
    if(repeatParent||base.game.data.repairs.length){
      if(!cached||repeat){
        assert.ok(!verify||repeat,'Missing parent audit')
        assert.equal(digest(game(M,db,map)),digest(base.game))
      }
      const proof={key,i,parent:base.link,reruns}
      write(join(dir,'audit'),String(i),proof,verify)
      receipts.push(digest(proof))
    }
  }
  assert.equal(next,tasks.length)
  assert.equal(seen.size,6)
  assert.deepEqual(sources(),env.plan.source)
  const summary=evaluate(rows,key)
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  write(dir,'verified',{key,control:control.seal,summary:digest(summary),receipts},verify)
  return summary
}
export async function run({threads=2,seal=false,key,verify=false,repeat=false}={}){
  assert.ok([1,2].includes(threads))
  assert.ok(!seal||!verify&&!repeat&&!key)
  const env=design(),{db,dir,tasks,plan}=env
  if(!seal)assert.equal(key,env.key,'Use the exact predeclared --key')
  const locked=verify||repeat||existsSync(join(dir,'verified.json'))
  const release=locked?()=>{}:lock(join(home,'trial'))
  try{
    const driver=await controller(env)
    write(home,'candidate',{key:env.key,plan},!seal)
    write(dir,'plan',plan,!seal)
    console.log(JSON.stringify({dir,key:env.key,maps:db.maps.length,active:tasks.length}))
    if(seal)return env.key
    // During collection these are the only two parent files consulted.
    // Both are immutable pre-game records and contain no actions or scores.
    write(db.dir,'plan',db.plan,true)
    write(db.dir,'weights',{policy:db.policy,model:db.model},true)
    const todo=tasks.map((_,k)=>k).filter(k=>!existsSync(record(env,tasks[k]).file))
      .sort((a,b)=>tasks[b].players-tasks[a].players)
    if(todo.length){assert.ok(!locked);await batch(url,tag+env.key,todo,null,threads)}
    if(!locked){
      const ready=()=>existsSync(join(db.dir,'verified.json'))
      if(!ready())console.log('Independent trial complete. Waiting for sealed control',db.key)
      await waitForSeal(ready,()=>delay(15000))
    }
    const control=sealed(db)
    const M=native(),undo=installKnownForts(M)
    try{
      const summary=verifyAll(M,env,control,driver,locked,repeat)
      console.log(JSON.stringify({leaders:summary.leaders.all,all:summary.all.all}))
      return summary
    }finally{undo()}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{key:{type:'string'},seal:{type:'boolean'},verify:{type:'boolean'},
    repeat:{type:'boolean'},threads:{type:'string'}}})
  await run({...v,threads:Number(v.threads??2)})
}
