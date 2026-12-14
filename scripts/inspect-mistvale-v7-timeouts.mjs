// Post-game diagnostics only. Replay the failed games once from the frozen
// V7 benchmark. Nothing from these reports is loaded by play or training.
// node scripts/inspect-mistvale-v7-timeouts.mjs [workers=6] [--v8] [--verify]
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
const recovery=process.argv.includes('--v8')
const {M,dir}=await import(recovery?'./mistvale-v8-runtime.mjs':'./mistvale-v7-runtime.mjs')
const policy=recovery?'v8':'v7'
import {wide} from './mistvale-v7-drills.mjs'

const hash=obj=>createHash('sha256').update(JSON.stringify(obj)).digest('hex')
const sum=(us,fn)=>us.reduce((n,u)=>n+fn(u),0)
const nearest=(us,p)=>us.length&&p?Math.min(...us.map(u=>M.distance(u,p))):null
const team=(s,i)=>s.units.filter(u=>u.side===i)
const line=s=>team(s,0).filter(u=>u.type!=='leader')
const pct=s=>M.fogStatus(s)?.percent??100
const power=(s,army)=>Math.round(sum(army,u=>M.strategyUnit(s,u)))
const point=({x,y})=>({x,y})
function inspect(row){
  const {s,meta}=wide(row.index),map=M.mapOf(s),ref=row[policy]
  assert.deepEqual(meta,row.meta)
  assert.equal(hash(s),row.openingSHA256)
  assert.equal(hash(map),row.mapSHA256)
  assert.ok(M.valid(s)&&row.v7.reason==='timeout')
  const sides=s.gold.map((_,i)=>i).slice(1)
  const bySide=s.gold.map(()=>0),deaths=s.gold.map(()=>0),recruits=s.gold.map(()=>0)
  const leaders=sides.map(side=>{
    const lord=team(s,side).find(u=>u.type==='leader')
    return {side,id:lord.id,start:point(lord),firstSeen:null,firstLordSeen:null,firstContact:null,lastContact:null,
      firstLordHit:null,lastLordHit:null,lordDamage:0,otherLordDamage:0,minLordHP:lord.hp,lordDeath:null,
      firstClose:null,closest:null,blueAttacks:0,defeated:null}
  })
  const timeline=[],decisions=[]
  let log
  function observe(r){
    const mobile=line(s)
    for(const e of leaders){
      if(e.defeated)continue
      const army=team(s,e.side)
      if(!army.length){e.defeated=r;continue}
      if(e.firstSeen===null&&army.some(u=>M.explored(s,u)))e.firstSeen=r
      const lord=army.find(u=>u.id===e.id)
      if(!lord){e.lordDeath??=r;continue}
      if(M.explored(s,lord))e.firstLordSeen??=r
      const near=nearest(mobile,lord)
      if(near!==null){
        e.closest=Math.min(e.closest??Infinity,near)
        if(near<=4)e.firstClose??=r
      }
    }
  }
  function endRound(){
    const army=line(s)
    log.mobile=army.length
    log.explored=pct(s)
    log.progress=M.progress(s).current
    log.fronts=leaders.map(e=>{
      const units=team(s,e.side),lord=units.find(u=>u.id===e.id)
      return {count:units.length,seen:units.filter(u=>M.explored(s,u)).length,
        lord:lord?.hp??0,nearest:nearest(army,lord)}
    })
    timeline.push(log)
  }
  const fogStart=pct(s)
  observe(1)
  while(s.phase==='playing'){
    const {round:r,side}=s
    let driver,steps=0
    if(!side){
      driver=M[policy+'Turn'](s,M[policy+'Model'],true)
      assert.ok(driver)
      decisions.push([r,driver.index,driver.plan.name,driver.samples,driver.commands])
      log={round:r,moves:0,attacks:0,recruits:0,casualties:0,enemyDeaths:0,lordDamage:0}
    }
    do{
      const a=side?M.ai(s):driver.next(s)
      assert.ok(a&&++steps<=6*s.units.length+150)
      const owners=new Map(s.units.map(u=>[u.id,u.side]))
      const events=M.act(s,a)
      assert.ok(events,JSON.stringify(a))
      bySide[side]++
      if(!side&&a.kind==='move')log.moves++
      if(a.kind==='recruit'){
        recruits[side]++
        if(!side)log.recruits++
      }
      const attacked=new Set()
      for(const event of events){
        if(event.kind==='death'){
          const lost=owners.get(event.id)
          if(lost===undefined)continue
          deaths[lost]++
          if(lost===0)log.casualties++
          else{
            log.enemyDeaths++
            const e=leaders[lost-1]
            if(e.id===event.id){e.lordDeath=r;e.minLordHP=0}
          }
        }
        if(!['strike','skill'].includes(event.kind))continue
        const from=owners.get(event.id),to=owners.get(event.target)
        if(from===undefined||to===undefined||from===to)continue
        if(!from||!to){
          const e=leaders[(from||to)-1]
          e.firstContact??=r
          e.lastContact=r
          if(!side&&!from&&!attacked.has(to)){
            attacked.add(to)
            log.attacks++
            e.blueAttacks++
          }
        }
        const e=leaders[to-1]
        if(event.target===e?.id&&event.damage>0){
          e.minLordHP=Math.min(e.minLordHP,event.hp??Infinity)
          if(!from){
            e.firstLordHit??=r
            e.lastLordHit=r
            e.lordDamage+=event.damage
            log.lordDamage+=event.damage
          }else e.otherLordDamage+=event.damage
        }
      }
      observe(r)
    }while(s.phase==='playing'&&s.side===side&&s.round===r)
    assert.ok(M.valid(s))
    if(s.phase!=='playing'||s.round!==r)endRound()
  }
  const result={won:s.phase==='won',reason:s.reason,rounds:s.round,casualties:deaths[0],
    commands:sum(bySide,n=>n),bySide,progress:M.progress(s),turns:decisions.length}
  for(const [k,v] of Object.entries(result))assert.deepEqual(v,ref[k],row.index+' '+k)
  assert.deepEqual(decisions,ref.decisions)
  assert.equal(hash(map),row.mapSHA256)
  // Only after all controllers have stopped, measure the omniscient final
  // position. Route costs ignore temporary occupancy, as in M.routes.
  const clear={...s,fog:undefined},army=team(s,0),mobile=line(s),tail=timeline.slice(-8)
  const own={count:army.length,mobile:mobile.length,power:power(clear,army),hp:sum(army,u=>u.hp),
    lordHP:army.find(u=>u.type==='leader')?.hp??0,gold:s.gold[0],recruits:recruits[0],
    nearHome:army.some(h=>h.type==='leader')?mobile.filter(u=>M.distance(u,army.find(h=>h.type==='leader'))<=6).length:0}
  assert.equal(own.lordHP,ref.hp)
  for(const e of leaders){
    const units=team(s,e.side),lord=units.find(u=>u.id===e.id)
    const goals=lord?[lord]:units
    const dists=goals.length?mobile.map(u=>M.routes(s,u,goals).get(M.villageKey(u))?.cost).filter(Number.isFinite):[]
    const last=tail.map(t=>t.fronts[e.side-1])
    const seen=units.filter(u=>M.explored(s,u)).length
    const stuck=last.every(v=>v.nearest!==null)&&last.at(-1).nearest>=last[0].nearest&&
      !last.some(v=>v.lord<last[0].lord)&&(e.lastLordHit??0)<=s.round-tail.length
    const status=!units.length?'defeated':!seen?'unseen-army':!lord?'cleanup':
      !M.explored(s,lord)?'unseen-lord':!mobile.length?'no-field-army':
      !dists.length?'unreachable':stuck?'stalled':e.firstLordHit===null?'no-lord-hit':'unfinished-siege'
    e.final={status,count:units.length,seen,power:power(clear,units),hp:sum(units,u=>u.hp),
      deaths:deaths[e.side],recruits:recruits[e.side],gold:s.gold[e.side],
      lord:lord?{...point(lord),hp:lord.hp,maxHP:M.stats(lord).hp,visible:M.explored(s,lord)}:null,
      distance:nearest(mobile,lord),routeCost:dists.length?Math.min(...dists):null,
      nearby:lord?mobile.filter(u=>M.distance(u,lord)<=6).length:0,
      defenders:lord?units.filter(u=>u!==lord&&M.distance(u,lord)<=6).length:0,
      nearestEnemy:units.length&&mobile.length?Math.min(...units.map(u=>nearest(mobile,u))):null}
  }
  const finalEight=Object.fromEntries(['moves','attacks','recruits','casualties','enemyDeaths','lordDamage']
    .map(k=>[k,sum(tail,r=>r[k])]))
  return {index:row.index,meta,result,objectives:M.objectives(s),fog:{initial:fogStart,final:pct(s)},
    own,leaders,finalEight,timeline}
}

if(!isMainThread){
  assert.equal(hash(M[policy+'Model']),workerData)
  parentPort.on('message',row=>{
    if(!row){parentPort.close();return}
    parentPort.postMessage(inspect(row))
  })
}else{
  const args=process.argv.slice(2),workers=Number(args.find(a=>!a.startsWith('--'))??6)
  assert.ok(Number.isInteger(workers)&&workers>=1&&workers<=6)
  const source=JSON.parse(readFileSync(new URL(recovery?'regression.json':'benchmark.json',dir)))
  const queue=source.rows.filter(row=>row.v7.reason==='timeout').sort((a,b)=>b.v7.commands-a.v7.commands)
  assert.equal(queue.length,13)
  assert.equal(new Set(queue.map(r=>r.index)).size,queue.length)
  const results=[],pool=[]
  function launch(){
    const worker=new Worker(new URL(import.meta.url),{workerData:source.modelSHA256,argv:args})
    pool.push(worker)
    return new Promise((resolve,reject)=>{
      const send=()=>worker.postMessage(queue.shift()??null)
      worker.on('message',row=>{
        results.push(row)
        console.log(row.index,row.result.rounds,row.own.mobile,row.fog.final,
          row.leaders.map(e=>[e.final.status,e.final.lord?.hp,e.final.distance,e.lordDamage,e.firstLordSeen,e.lastContact]))
        send()
      })
      worker.once('error',reject)
      worker.once('exit',code=>code?reject(Error('Worker failed '+code)):resolve())
      send()
    })
  }
  try{await Promise.all(Array.from({length:workers},launch))}
  catch(error){await Promise.all(pool.map(w=>w.terminate()));throw error}
  assert.equal(results.length,13)
  const rows=results.sort((a,b)=>a.index-b.index)
  const report={benchmarkSHA256:hash(source),modelSHA256:source.modelSHA256,
    description:(recovery?'V8 replay of the same 13 V7 timeouts.':'V7 timed-out games only.')+' Post-game diagnostics, never a policy input. All openings, maps, per-turn choices, commands by side, casualties, rounds and results checked against the benchmark.',
    metrics:{firstContact:'First direct strike or hostile skill in either direction, including misses.',
      lordDamage:'Damage dealt by blue to this leader, including counters. Other rivals excluded.',
      power:'Sum of strategyUnit after play with the final position fully revealed.',
      distance:'Shortest hex distance from a living blue non-lord to the enemy leader.',
      routeCost:'Minimum terrain cost for a blue non-lord to the leader or surviving army, ignoring temporary blockers.',
      stalled:'Last eight round ends show no net closing distance, no reduction below initial leader HP in this window and no blue damage to that lord.',
      fog:'Explored area in percent. Seen counts refer to units currently in explored cells.'},
    rows}
  const file=new URL(recovery?'recovery.json':'../q-v8/timeouts.json',dir),text=JSON.stringify(report,null,2)+'\n'
  if(args.includes('--verify'))assert.equal(readFileSync(file,'utf8').replaceAll('\r\n','\n'),text)
  else{mkdirSync(new URL('.',file),{recursive:true});writeFileSync(file,text)}
}
