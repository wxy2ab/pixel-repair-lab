// Development sample only. The live policy is locked before loading any
// game outcome. Neither dev trajectories nor labels feed the training book.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {native,game,check,control} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home} from './mistvale-evolution-harbor-games.mjs'
import {home as previous} from './mistvale-evolution-harbor-eval-maps.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {modelSource,roll} from './mistvale-evolution-harbor-train.mjs'
import {player} from './mistvale-evolution-harbor-league.mjs'
import {opening} from './mistvale-evolution-harbor-learn.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['harbor-learn','harbor-train','harbor-league','harbor-eval-maps',
  'rank-boards','routing-boards','toll-eval-control','campaign-stats','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='harbor-blind/'+revision
const bank=join(home,'development',revision)
const choice=(policy,domain,c)=>opening(policy,{players:c.sides,open:!c.townLimits?.actions,
  fog:c.fog!=='off',victory:c.victory},domain)
export function reserve(verify=false){
  const base=get(previous,'manifest'),history=get(previous,'excluded'),old=get(join(previous,'duel'),'manifest')
  assert.equal(digest(base),'7547c39ca82db36950702d66514cf581cbec0fe5f10dd84613301eddbb3e2298')
  assert.equal(digest(history),base.history)
  assert.equal(digest(old),'122fb8cc474283a44507decde7804bbb3546cfcb87a0a6ffeb8f3ba107b80fe9')
  const excluded=new Set(history.concat([...base.maps,...old.maps].map(m=>m.terrain)))
  for(let index=43;index<=51;index++){
    const b=trainingBoards(index)
    for(const t of b.tasks)if(!t.seat)excluded.add(b.load(t).row.terrain)
  }
  const reservations=excluded.size,inputs=[],maps=[],seeds=new Set()
  for(let index=14581;index<=14592;index++){
    assert.ok(!existsSync(join(home,'../routing/dev/batch-'+index)))
    const db=boards(index)
    inputs.push([index,db.hash])
    for(const [i,entries] of Map.groupBy(db.tasks,t=>t.i)){
      const {row}=db.load(entries[0])
      assert.equal(row.split,'dev')
      const {config,terrain}=row
      assert.ok(!excluded.has(terrain)&&!seeds.has(config.seed))
      assert.ok(config.seed>=0x80000000&&config.seed<0xc0000000)
      seeds.add(config.seed)
      excluded.add(terrain)
      const seats=entries.map(t=>t.seat)
      assert.deepEqual(seats,config.races.map((_,j)=>j))
      maps.push({i,index,terrain,config,seats})
    }
  }
  assert.equal(maps.length,432)
  const record={revision,inputs,reservations,maps}
  write(bank,'manifest',record,verify)
  console.log(JSON.stringify({manifest:digest(record),n:maps.length,reservations}))
  return record
}
export function setup(){
  const manifest=reserve(true)
  const train=modelSource(),s=get(train.dir,'summary'),policy=get(train.dir,'policy')
  assert.equal(train.key,s.key)
  assert.equal(digest(policy),s.policy)
  assert.deepEqual(roll(train.rows,train.plan).policy,policy)
  const {domain}=train.plan,weights=train.league.weights
  const maps=manifest.maps.filter(t=>t.config.victory==='leaders')
    .map(t=>({...t,name:choice(policy,domain,t.config)}))
  for(const n of [2,3,4]){
    const group=maps.filter(t=>t.config.sides===n)
    assert.equal(group.length,72)
    assert.equal(group.filter(t=>!t.config.townLimits?.actions).length,24)
  }
  const plan={revision,manifest:digest(manifest),train:train.key,policy:s.policy,domain,weights:digest(weights),
    allocation:maps.map(t=>[t.i,t.name]),control:'staged + Shared',split:'dev'}
  const key=digest(plan),dir=join(bank,key)
  return {key,plan,policy,dir,maps,weights}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let state
  await batch(url,tag,null,({key,dir,map,verify})=>{
    if(!state){
      const plan=get(dir,'plan'),weights=get(dir,'weights'),policy=get(dir,'policy')
      assert.deepEqual([digest(plan),digest(weights),digest(policy),plan.revision],[key,plan.weights,plan.policy,revision])
      state={weights,policy,domain:plan.domain}
    }
    const {i,index,name,config,seats}=map,{weights,policy,domain}=state
    assert.equal(name,choice(policy,domain,config))
    function driver(M,ctx,spec,record){
      let start
      return live=>{
        const chosen=choice(policy,domain,live.config)
        assert.equal(chosen,name)
        start??=(chosen==='base'?control:player(chosen))(M,ctx,spec,record)
        return start(live)
      }
    }
    function sample(seat){
      const file=join(dir,'games',i+'-'+(seat??'all')+'.json.gz')
      const request=digest([key,map,seat])
      const run=()=>game(M,weights,map,seat,seat===null?null:driver)
      if(!existsSync(file)){
        assert.ok(!verify)
        const one=run(),receipt=check(M,map,one,seat)
        compress(file,{request,one,receipt,link:digest([request,one,receipt])})
      }
      const t=packed(file)
      assert.equal(t.request,request)
      assert.equal(t.link,digest([request,t.one,t.receipt]))
      if(verify)assert.deepEqual(check(M,map,t.one,seat),t.receipt)
      return {...t,run}
    }
    const base=sample(null)
    let checked=false
    return seats.map(seat=>{
      const b=base.one.data,alt=name==='base'?base:sample(seat),d=alt.one.data
      assert.equal(b.combat,d.combat)
      const results={base:terminal(b,seat),learned:terminal(d,seat)}
      const switchWinner=b.result.winner!==d.result.winner||results.base.timeout!==results.learned.timeout
      if(switchWinner){
        if(!checked)assert.equal(digest(base.run()),digest(base.one))
        checked=true
        assert.equal(digest(alt.run()),digest(alt.one))
      }
      return {index,i,players:config.sides,seat,open:!config.townLimits?.actions,name,
        base:base.link,alt:alt.link,repairs:d.repairs.filter(t=>t.seat===seat).length,results,switchWinner}
    })
  })
}
export async function run(verify=false){
  const {key,plan,policy,dir,maps,weights}=setup()
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    for(const [k,v] of Object.entries({plan,policy,weights}))write(dir,k,v,closed)
    console.log(JSON.stringify({key,maps:maps.length,active:maps.filter(t=>t.name!=='base').length}))
    const jobs=maps.map(map=>({map,dir,key,verify:closed}))
    const rows=(await batch(url,tag,jobs,null,Number(process.env.HARBOR_WORKERS||3))).flat()
    const paired=ts=>report(ts,['base','learned'])
    assert.equal(rows.length,648)
    const summary={key,hash:digest(rows),full:paired(rows),open:paired(rows.filter(t=>t.open)),
      experts:Object.fromEntries([...Map.groupBy(rows,t=>t.name)].map(([k,g])=>[k,paired(g)])),
      repairs:rows.reduce((v,t)=>v+t.repairs,0),repeated:rows.filter(t=>t.switchWinner).length}
    for(const [k,v] of Object.entries({rows,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify({key,full:summary.full.all,open:summary.open.all}))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  if(process.argv.includes('--reserve'))reserve()
  else await run(process.argv.includes('--verify'))
}
