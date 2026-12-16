// Diagnostic only. No V13.8 weights or decisions depend on these archives.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v137-runtime.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {createFFA,playFFA} from './mistvale-free-for-all.mjs'
import {batch,output,src,sha} from './mistvale-parallel.mjs'
import {school,training,version} from './relay-mistvale-v137.mjs'
import {panel,json,summary,won,timeout} from './mistvale-v137-panels.mjs'
await import('../games/mistvale/v137-relay-weights.js')
await import('../games/mistvale/v137-relay.js')
const file=new URL(import.meta.url)
const out=new URL('../training/mistvale/q-v138/diagnosis.json',file)
const worker=workerData==='v138/detect'
const race=t=>t.config.races[t.seat]
const four=t=>t.config.sides===4
const tide=t=>four(t)&&race(t)===4
const count=(a,f)=>a.filter(f).length
const sum=(a,f)=>a.reduce((s,x,i)=>s+f(x,i),0)
const avg=(a,f)=>a.length?Math.round(sum(a,f)*100/a.length)/100:null
const key=t=>t.config.seed+'/'+t.seat
const different=(a,b)=>a.actionsSHA256!==b.actionsSHA256

function snapshot(s){
  const c=M.v7Context(M.v4Visible(s)),{line,range,chief,foes,threats,map}=c
  const {distance:d}=M
  const base=map.spawns.find(u=>!u.side&&u.type==='leader')
  const stat=range.get(chief)
  return {lord:chief.hp,wounds:stat.hp-chief.hp,at:d(chief,base),
    gear:chief.gear??null,reach:stat.reach,
    troops:line.length,hp:sum(line,u=>u.hp),
    close:count(line,u=>d(u,chief)<=4),far:count(line,u=>d(u,chief)>10),
    archers:count(line,u=>!u.hero&&range.get(u).reach>=3),
    heroes:count(line,u=>!!u.hero),near:Math.min(99,...foes.map(u=>d(u,chief))),
    threats:threats.length,foes:foes.length,
    hostile:count(foes,u=>d(u,chief)<=range.get(u).reach),
    slots:M.recruitCells(s).length,coins:s.gold[0],income:M.income(s,0),
    hall:Number(M.economy.has(s,0,'hall'))}
}

// Trace one known policy against its historical rivals. Compare the digest of
// every order, rather than just the final score, before using its observations.
function replay(t){
  const {config,seat,i}=t,turns=[],hits=[],model={...M.v137bModel,memory:{}}
  const api=Object.assign(Object.create(M),{v12dTurn:s=>M.v135Turn(s),v13Turn(s){
    const driver=M.v137bTurn(s,model)
    const tick={round:s.round,start:snapshot(s),plan:driver.plan.name,buys:[]}
    turns.push(tick)
    return {...driver,next(live){
      const a=driver.next(live)
      if(a.kind==='end')tick.end=snapshot(live)
      if(a.kind==='recruit')tick.buys.push(a.type)
      if(a.kind==='hireHero')tick.buys.push('hero')
      return a
    }}
  }})
  function play(c,players,onTurn,onAction){
    return playFFA(c,players,onTurn,(s,who,a)=>{
      onAction(s,who,a)
      if(who===seat||!['attack','skill'].includes(a.kind))return
      const target=s.units.find(u=>u.id===a.target)
      if(target?.type!=='leader'||(target.side+who)%4!==seat)return
      const attacker=s.units.find(u=>u.id===a.id)
      hits.push({round:s.round,turn:turns.length,who,type:attacker.type,
        kind:a.kind,hp:target.hp,distance:M.distance(attacker,target)})
    })
  }
  const actual=match({config,i,seat},{M:api,playFFA:play})
  assert.equal(actual.actionsSHA256,t.actionsSHA256)
  assert.deepEqual(actual.result,t.result)
  return {game:key(t),actionsSHA256:t.actionsSHA256,turns,hits}
}

async function main(){
  const games=worker?[]:panel('relay/final').filter(tide)
  const raw=!worker&&process.argv.includes('--summary')
    ?JSON.parse(src(out)).raw:await batch(file,'v138/detect',games,replay,2)
  if(!raw)return
  assert.equal(raw.length,24)
  for(const [i,t] of raw.entries()){
    const g=games[i]
    assert.equal(t.game,key(g))
    assert.equal(t.actionsSHA256,g.actionsSHA256)
    assert.equal(t.turns.length,g.trace.length)
    for(const [j,r] of t.turns.entries()){
      assert.equal(r.round,j+1)
      assert.equal(r.plan,g.trace[j].name)
      if(j<t.turns.length-1)assert.ok(r.end)
    }
    for(const {x,round} of g.choices){
      const f=t.turns[round-1].start
      assert.equal(f.slots,x.at(-7)*6)
      assert.equal(+!f.archers,x.at(-9))
      assert.equal(f.heroes,x.at(-12)*12)
      assert.equal(f.hall,x.at(-6))
    }
  }
  const sources={}
  for(const id of ['school/base','school/reserveCorps',...training.map(k=>'relay/'+k),
    'relay/reserveCorps','relay/final','final/final','stress/final','replay/final']){
    sources[id]=json(id).sha
    if(id.startsWith('relay/'))assert.equal(json(id).digest,version(id.split('/')[1]))
  }
  const fit=json('relay/fit')
  assert.deepEqual(fit.model,M.v137bWeights)
  sources.fit=sha(JSON.stringify(fit))
  const deployed=panel('relay/final'),fixed=panel('relay/reserveCorps')
  const data={sources,...strategy(fit,deployed,fixed),coverage:coverage(school(),fixed),
    stalls:Object.fromEntries(['final/final','stress/final','replay/final','relay/final','relay/reserveCorps']
      .map(id=>[id,stalls(panel(id))])),
    tide:seaReport(games,raw),raw}
  output(out,JSON.stringify(data)+'\n')
  console.log('V13.8 pre-training diagnosis',sha(JSON.stringify(data)))
}
function pairs(current,ref){
  assert.equal(current.length,ref.length)
  for(const [i,t] of current.entries()){
    assert.equal(key(t),key(ref[i]))
    assert.equal(t.openingHash,ref[i].openingHash)
    if(!different(t,ref[i]))assert.deepEqual(t.result,ref[i].result)
  }
  return {...summary(current),changed:count(current,(t,i)=>different(t,ref[i])),
    gained:count(current,(t,i)=>won(t)&&!won(ref[i])),
    lost:count(current,(t,i)=>!won(t)&&won(ref[i])),
    rescued:count(current,(t,i)=>won(t)&&timeout(ref[i])),
    lostDraw:count(current,(t,i)=>!timeout(t)&&!won(t)&&timeout(ref[i])),
    newTimeout:count(current,(t,i)=>timeout(t)&&!timeout(ref[i]))}
}
function strategy(fit,deployed,fixed){
  const refs=school(),trials={},arms={}
  for(const k of training){
    const simulated=panel('relay/'+k)
    const index=new Map(simulated.map(t=>[key(t),t]))
    const rows=trials[k]=refs.map(t=>index.get(key(t))??t)
    const eligible=simulated.filter(t=>t.choices.some(c=>c.choice===k))
    arms[k]={simulated:simulated.length,actionable:eligible.length,...pairs(rows,refs)}
  }
  const scores={}
  const train=refs.map((t,i)=>{
    const first=trials.advance[i].choices?.find(c=>c.round===12)
    if(first&&M.v137bPick(first.x,fit.model,12)==='advance')return trials.advance[i]
    const second=trials.supply[i].choices?.find(c=>c.round===21)
    const k=second?M.v137bPick(second.x,fit.model,21):'reserveCorps'
    return trials[k]?.[i]??t
  })
  const held=fit.trials.map(trial=>{
    const picked=trial.decisions.map(({id,choice,actionsSHA256},i)=>{
      const t=trials[choice]?.[i]??refs[i]
      assert.equal(key(t),id)
      assert.equal(t.actionsSHA256,actionsSHA256)
      return t
    })
    const stats=pairs(picked,refs)
    assert.equal(stats.wins,trial.wins)
    return stats
  })
  for(const name of training){
    const k=fit.model.heads[name]
    const frames=deployed.flatMap(t=>t.choices.filter(c=>c.round===(name==='advance'?12:21)))
    const values=frames.map(({x})=>k.mean+fit.model.adapt*(sum(k.w,(w,i)=>w*x[i])-k.mean)-fit.model.penalty*k.error)
    assert.ok(values.every(Number.isFinite))
    for(const c of frames)assert.equal(c.choice,M.v137bPick(c.x,fit.model,c.round))
    scores[name]={mean:k.mean,error:k.error,frames:frames.length,
      pastThreshold:count(values,v=>v>fit.model.threshold),selected:count(frames,v=>v.choice===name),
      max:Math.round(Math.max(...values)*100000)/100000}
  }
  return {base:summary(refs),arms,selected:fit.selected,held,refit:pairs(train,refs),
    oracleWins:count(refs,(t,i)=>won(t)||training.some(k=>won(trials[k][i]))),
    evaluation:{fixed:summary(fixed),...pairs(deployed,fixed),scores}}
}
function coverage(reference,test){
  // Aggregate over maps, ignoring seat, seed, detailed roster and project.
  const signature=t=>{
    const c=t.config
    return [c.sides,c.size,c.richness,c.fog,c.townLimits?.actions??0,c.mode,c.victory].join('/')
  }
  const cases=a=>{
    const maps=a.filter(t=>!t.seat),one=t=>t.config.townLimits?.actions===1
    return {maps:maps.length,conditions:new Set(maps.map(signature)).size,
      sixBuildings:count(maps,t=>t.config.buildings===6),
      sixWithLimitOne:count(maps,t=>one(t)&&t.config.buildings===6),
      one:count(maps,one),oneInFullFog:count(maps,t=>one(t)&&t.config.fog==='all'),
      tide4:count(a,tide),tide4At21:count(a,t=>tide(t)&&t.choices?.some(c=>c.round===21))}
  }
  const support=new Set(reference.map(signature))
  const fresh=test.filter(t=>!support.has(signature(t)))
  const trainingView=panel('relay/pressure')
  return {school:{...cases(reference),tide4At21:count(trainingView,t=>tide(t)&&t.choices.some(c=>c.round===21))},
    test:cases(test),unseenMaps:count(fresh,t=>!t.seat),unseenSeats:fresh.length,
    unseenConditions:new Set(fresh.map(signature)).size,
    at12and21:Object.fromEntries([12,21].map(round=>{
      const side=rows=>{
        const a=rows.flatMap(t=>t.choices.filter(c=>c.round===round).map(c=>c.x))
        return {games:rows.length,alive:a.length,noSlots:count(a,x=>x.at(-8)),noTeacher:count(a,x=>x.at(-9)),
          noHero:count(a,x=>x.at(-10)),threatened:count(a,x=>x[14]>0)}
      }
      return [round,{tide:side(test.filter(tide)),others:side(test.filter(t=>four(t)&&!tide(t)))}]
    }))}
}
function stalls(data){
  const a=data.filter(timeout)
  const alive=a.filter(t=>t.result.outAt[t.seat]===null)
  const majority=t=>t.result.hp[t.seat]*2>sum(t.result.hp,v=>v)
  const ahead=alive.filter(majority)
  const duel=a=>{
    const last=a.filter(t=>four(t)&&count(t.result.outAt,v=>v===null)===2)
    const diagonal=last.filter(t=>{
      const opponent=t.result.outAt.findIndex((v,i)=>v===null&&i!==t.seat)
      const game=createFFA(t.config)
      try{
        const keeps=M.mapOf(game.s).spawns.filter(p=>p.type==='leader')
        const distance=p=>M.distance(keeps.find(u=>u.side===t.seat),p)
        return distance(keeps.find(u=>u.side===opponent))===Math.max(...keeps.map(distance))
      }finally{game.dispose()}
    })
    const span=t=>t.result.rounds-Math.max(...t.result.outAt.map(n=>n??0))
    return {twoLeft:last.length,diagonal:diagonal.length,meanGap:avg(diagonal,span),atLeast12:count(diagonal,t=>span(t)>=12)}
  }
  return {games:data.length,timeouts:a.length,eliminated:a.length-alive.length,playing:alive.length,
    ahead:ahead.length,ownLeader:count(ahead,t=>t.result.lordHP[t.seat]>0),
    enemyLeader:count(ahead,t=>t.result.lordHP.some((hp,i)=>i!==t.seat&&hp>0)),
    unmet:count(ahead,t=>!t.result.city[t.seat].complete),
    four:count(ahead,four),tide4:count(ahead,tide),eliminate:count(ahead,t=>t.config.victory==='eliminate'),
    fog:count(ahead,t=>t.config.fog==='all'),one:count(ahead,t=>t.config.townLimits?.actions===1),
    duels:duel(ahead),after35:count(ahead,t=>t.result.rounds>35),
    baseTail:count(ahead,t=>t.trace?.some(f=>f.round>35)&&t.trace.every(f=>f.round<=35||f.name==='base')),
    meanTail:avg(ahead,t=>Math.max(0,t.result.rounds-35)),
    enemy50:count(ahead,t=>t.result.lordHP.some((hp,i)=>i!==t.seat&&hp>=50))}
}
function seaReport(games,raw){
  const deaths=raw.filter((_,i)=>games[i].result.lordHP[games[i].seat]===0)
  const stats=a=>{
    const last=a.map(t=>t.turns.at(-1).end)
    const attacks=a.map(t=>t.hits.at(-1))
    return {dead:a.length,firstVolley:count(a,t=>t.hits[0]?.turn===t.turns.length),
      full:count(last,f=>!f.wounds),cloak:count(last,f=>f.gear==='cloak'),
      nearKeep:count(last,f=>f.at===0),fiveNear:count(last,f=>f.close>=5),
      heldGold:count(last,f=>f.coins>=100),
      targeted:count(a,t=>t.hits.at(-1)?.turn===t.turns.length),
      distances:Object.fromEntries(Object.entries(Object.groupBy(attacks,h=>h.distance)).map(([k,a])=>[k,a.length])),
      attackTypes:Object.fromEntries(Object.entries(Object.groupBy(attacks,h=>h.type)).map(([k,a])=>[k,a.length]))}
  }
  const timeline={}
  for(const r of [10,12,15,16,17,18,19,20,21]){
    const frames=raw.map(t=>t.turns[r-1]?.end).filter(Boolean)
    timeline[r]={living:frames.length,...Object.fromEntries(['close','far','coins','threats','heroes','archers','troops']
      .map(k=>[k,avg(frames,f=>f[k])]))}
  }
  return {timeline,all:stats(deaths),before21:stats(deaths.filter(t=>t.turns.length<21))}
}
if(worker||import.meta.main)await main()
