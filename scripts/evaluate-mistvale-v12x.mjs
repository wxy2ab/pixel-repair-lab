// node scripts/evaluate-mistvale-v12x.mjs [workers] duel|wide --write|--verify|--audit
// --verify repeats all policy decisions. --audit replays only the recorded
// commands, checking engine results, opening identities, summaries and hashes.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {readdirSync} from 'node:fs'
import {M} from './mistvale-v12x-runtime.mjs'
import {src,sha,output} from './mistvale-parallel.mjs'

const here=new URL(import.meta.url),dir=new URL('../training/mistvale/q-v12x/',here)
const versions=['v11','v12x']
const digest=x=>sha(JSON.stringify(x))
const sum=(a,f)=>a.reduce((n,x)=>n+Number(f(x)),0)
const count=(a,field)=>sum(a,g=>g[field])
const round=n=>Math.round(n*1e6)/1e6
const groups=(rows,key,summarize)=>Object.fromEntries(Object.entries(Object.groupBy(rows,key))
  .map(([label,g])=>[label,summarize(g)]))
const unique=(rows,key)=>new Set(rows.map(key)).size
const budget=tier=>{
  const limits=[[1,1],[2,1],[3,2],[0,1],null,[2,2],[3,1],null][tier]
  if(!limits)return {}
  return {townLimits:{actions:limits[0],trade:limits[1]}}
}
const cap=c=>c.townLimits?(c.townLimits.actions||'unlimited')+'+'+c.townLimits.trade:'open'
const budgetName=c=>c.townLimits?'limited':'open'

// For each race and size, play all five budgets. Every directed race
// matchup occurs twice. Controllers swap seats without moving the armies.
function duelSchedule(){
  return Array.from({length:60},(_,i)=>{
    const race=i%6,sizeBit=Math.floor(i/6)%2,tier=Math.floor(i/12)
    const weather=(race+2*tier+sizeBit)%6
    return {seed:95000000+i,race,opponent:(race+1+(tier+2*sizeBit)%5)%6,
      size:3+sizeBit,richness:1+(race+tier+2*sizeBit)%3,
      fog:weather<4?'all':weather===4?'partial':'off',...budget(tier)}
  })
}
// Every roster plays 16 openings, four in each objective cell. Three of
// four per cell start fully hidden. Two-army leader wars use the duel panel.
function wideSchedule(){
  const sides=[[3,3,4,4],[2,3,4,4],[2,3,3,4],[2,3,4,4]]
  return Array.from({length:96},(_,i)=>{
    const race=i%6,j=Math.floor(i/6),task=Math.floor(j/4),trial=j%4,city=task>=2
    const weather=(trial+race+task)%4
    return {seed:98000000+i,race,length:1,difficulty:2,neutral:'off',frontier:'off',
      sides:sides[task][trial],size:3+((trial^race^(task>>1))%2),
      mode:city?'city':'war',victory:task%2?'eliminate':'leaders',
      richness:1+(race+2*task+trial)%3,
      fog:weather?'all':(Math.floor(race/2)+task)%2?'partial':'off',
      ...budget((j+race*3)%8),
      ...(city?{buildings:4+(trial+task+race)%3,project:['trade','beacon','either','off'][(trial+2*task+2*race)%4]}:{})}
  })
}

function schedule(panel){
  const duel=panel==='duel',configs=duel?duelSchedule():wideSchedule()
  assert.equal(unique(configs,c=>c.seed),configs.length)
  for(let race=0;race<6;race++){
    const cell=configs.filter(c=>c.race===race)
    assert.equal(cell.length,duel?10:16)
    assert.equal(sum(cell,c=>c.size===4),cell.length/2)
    if(!duel){
      assert.equal(sum(cell,c=>c.fog==='all'),12)
      assert.equal(sum(cell,c=>c.mode==='city'),8)
      assert.equal(sum(cell,c=>c.victory==='eliminate'),8)
    }
  }
  if(duel){
    assert.equal(unique(configs,c=>c.race*6+c.opponent),30)
    assert.ok(configs.every(c=>c.race!==c.opponent))
    for(const cell of Object.values(Object.groupBy(configs,cap))){
      assert.equal(cell.length,12)
      assert.equal(sum(cell,c=>c.fog==='all'),8)
      for(const field of ['race','opponent'])assert.equal(unique(cell,c=>c[field]),6)
    }
    return configs.flatMap(config=>[0,1].map(seat=>({config,seat})))
  }
  assert.ok(configs.every(c=>c.sides!==2||c.mode==='city'||c.victory==='eliminate'))
  assert.deepEqual([2,3,4].map(n=>sum(configs,c=>c.sides===n)),[18,36,42])
  return configs.flatMap(config=>versions.map(policy=>({config,policy})))
}

function fingerprint(panel,jobs){
  const models={}
  for(const p of versions){
    assert.equal(typeof M[p+'Turn'],'function')
    assert.ok(M[p+'Model']&&M[p+'Names']?.length)
    models[p]=digest(M[p+'Model'])
  }
  assert.equal(models.v11,'343e31fde3d4cfd44b54c40a3b0831b489fbc2f421d938116b014bff939e5257')
  const scripts=['evaluate-mistvale-v12x.mjs','mistvale-parallel.mjs',
    ...[4,5,7,8,9,10,11,12,'12x'].map(k=>'mistvale-v'+k+'-runtime.mjs'),
    ...[7,8,9,10].map(k=>'mistvale-v'+k+'-lessons.mjs'),
    ...(panel==='duel'?['mistvale-league.mjs']:['benchmark-mistvale-v10.mjs',
      'mistvale-budget-drills.mjs',...[7,9,10].map(k=>'mistvale-v'+k+'-drills.mjs')])]
  const hashes=Object.fromEntries(scripts.map(f=>[f,sha(src(new URL(f,here)))]))
  const runtime=scripts.slice(2).map(f=>src(new URL(f,here))).join('\n')
  const root=new URL('../games/mistvale/',here)
  for(const f of readdirSync(root).sort()){
    if(!f.endsWith('.js'))continue
    const base=f.slice(0,-3)
    if(runtime.includes("'"+base+"'")||runtime.includes('"'+base+'"')||runtime.includes('/'+f))
      hashes['games/mistvale/'+f]=sha(src(new URL(f,root)))
  }
  for(const name of ['engine','expeditions','economy','v10-policy','v11-policy','v12-policy'])
    assert.ok(hashes['games/mistvale/'+name+'.js'],'Missing dependency '+name)
  assert.equal(hashes['games/mistvale/v11-policy.js'],'bb019e24aa840d6fc2348e0ac553910c22ccb6cd4a6f8b8cdb8fe3a2a7f2659b')
  assert.equal(hashes['games/mistvale/v11-command.js'],'fe815c781a506a22b30283d14eb9fb77eb31fcd376595c78977168d972f46edd')
  return {models,hashes,scheduleSHA256:digest(jobs)}
}

function inspect(s,c,seat=0){
  const map=M.mapOf(s),t=M.townLimits(s)
  assert.equal(s.config.seed,c.seed)
  assert.equal(s.config.race,seat?c.opponent:c.race)
  assert.equal(s.gold.length,c.sides??2)
  assert.equal(map.rules.difficulty,2)
  assert.equal(map.rules.city,c.mode==='city')
  assert.equal(map.rules.victory,c.victory??'leaders')
  assert.equal(map.rules.richness,c.richness)
  assert.deepEqual([map.w,map.h],c.size===3?[33,25]:[41,31])
  assert.equal(map.fog?.mode??'off',c.fog==='partial'?'areas':c.fog)
  for(const k of ['actions','trade'])assert.equal(t[k],c.townLimits?.[k]??0)
  if(c.mode==='city'){
    assert.equal(map.rules.project,c.project)
    assert.equal(map.rules.buildings,c.buildings)
  }
  return map
}

function checkView(s,seat){
  assert.ok(s.side===0&&s.seat===seat&&s.phase==='playing')
  assert.ok(s.seed===0&&!('rng' in s)&&!('rng' in s.eco))
  assert.ok(!s.gold[1]&&!s.commands[1].points&&Object.values(s.eco.stocks[1]).every(x=>!x))
  assert.ok(!s.fog||s.units.every(u=>!u.side||M.explored(s,u)))
}
function duel(playLeague,{config,seat},saved){
  const names=seat?versions:['v12x','v11']
  const maps=[],mapSHA256=[],turns=[]
  const players=names.map((p,i)=>s=>{
    checkView(s,i)
    if(!maps[i]){
      const map=maps[i]=inspect(s,config,i)
      assert.deepEqual(M.recruitTypes(s),M.rosterFor(s.config.race))
      assert.ok(!map.waves.length&&map.gold[0]===map.gold[1])
      mapSHA256[i]=digest(map)
    }
    const {leagueId,...view}=s // Ignore process-local cache serials.
    const snapshot={side:i,round:s.round,viewSHA256:digest(view)}
    const record=saved?.turns[turns.length]
    let cursor=0
    if(saved)assert.ok(record)
    const driver=saved?{...record,next:()=>record.actions[cursor++]}:M[p+'Turn'](s,M[p+'Model'],true)
    assert.equal(typeof driver?.next,'function')
    const plan=saved?record.plan:driver.plan.name
    assert.equal(plan,M[p+'Names'][driver.index])
    turns.push({...snapshot,index:driver.index,plan,samples:driver.samples,
      probes:saved?record.probes:driver.commands,actions:[]})
    return driver
  })
  const result=playLeague(config,players,null,(s,i,a)=>{
    checkView(s,i)
    assert.equal(typeof a?.kind,'string')
    turns.at(-1).actions.push(structuredClone(a))
  })
  assert.deepEqual(maps.map(digest),mapSHA256)
  const {w,h,limit}=maps[0]
  return {config,seat,blue:names[0],red:names[1],w,h,limit,mapSHA256,turns,result}
}

// Reuse the frozen V10 play loop including validity checks, combat logs and
// decisive criteria. Observe only live acts. Search forks stay out of logs.
function wide(play,{config,policy},saved){
  const s=M.createExpedition(config),map=inspect(s,config)
  const {w,h,limit}=map,mapSHA256=digest(map),openingSHA256=digest(s)
  const battleSeed=s.seed,actions=[],friendly=[],{act,ai}=M
  M.act=function(state,a,...args){
    if(state===s){
      const command=structuredClone(a)
      actions.push(command)
      if(!state.side)(friendly[state.round-1]??=[]).push(command)
    }
    return act.call(this,state,a,...args)
  }
  let game
  try{
    let replay
    if(saved){
      const next=()=>saved.actions[actions.length]
      M.ai=next
      replay={turn(live){
        const [round,index,name,samples,commands]=saved.game.decisions[live.round-1]
        assert.equal(round,live.round)
        return {index,plan:{name},samples,commands,next}
      }}
    }
    game=play(s,policy,limit,replay)
  }finally{
    M.act=act
    M.ai=ai
  }
  assert.equal(actions.length,game.commands)
  assert.equal(friendly.length,game.turns)
  game.ops=tally(config,friendly)
  assert.equal(digest(map),mapSHA256)
  return {config,policy,w,h,limit,battleSeed,mapSHA256,openingSHA256,
    finalSHA256:digest(s),actions,game}
}

// Keep resource amounts separate from command counts. A purchase of five
// consumes one town slot. No assumed resale value is attached to idle stock.
function tally(c,turns){
  const ops={town:0,trades:0,bought:0,sold:0,build:0,upgrade:0,project:0,
    craft:0,train:0,recruit:0,equip:0,use:0,tradeLimitTurns:0,actionLimitTurns:0}
  for(const actions of turns){
    let town=0,trades=0
    for(const a of actions){
      if(a.kind==='economy'){
        town++
        if(a.op==='buy'||a.op==='sell'){
          trades++
          ops[a.op==='buy'?'bought':'sold']+=a.amount??1
        }else if(['capital','heritage','fortify'].includes(a.op))ops.upgrade++
        else{
          assert.ok(['build','upgrade','craft','train','project'].includes(a.op))
          ops[a.op]++
        }
      }else if(a.kind==='learn'||a.kind==='levelHero'&&a.method!=='xp'){
        town++
        ops.train++
      }else if(a.kind==='domain'){
        town++
        ops.upgrade++
      }else if(a.kind==='hireHero')ops.recruit++
      else if(['recruit','equip','use'].includes(a.kind))ops[a.kind]++
    }
    const limits=c.townLimits
    if(limits?.actions){
      assert.ok(town<=limits.actions)
      if(town===limits.actions)ops.actionLimitTurns++
    }
    if(limits?.trade){
      assert.ok(trades<=limits.trade)
      if(trades===limits.trade)ops.tradeLimitTurns++
    }
    ops.town+=town
    ops.trades+=trades
  }
  return ops
}
const totals=values=>Object.fromEntries(Object.keys(values[0]).map(k=>[k,count(values,k)]))
function conversion(operations,turns){
  const c=totals(operations)
  return {...c,turns,townPerTurn:round(c.town/turns),tradePerTurn:round(c.trades/turns),
    tradeSharePct:c.town?round(100*c.trades/c.town):0,
    trainingPerTurn:round(c.train/turns),craftPerTurn:round(c.craft/turns),recruitsPerTurn:round(c.recruit/turns)}
}
const margin=g=>g.result.winner===null?0:g.result.winner===g.seat?1:-1
function duelStats(rows){
  const n=rows.length,wins=sum(rows,g=>margin(g)>0),losses=sum(rows,g=>margin(g)<0),draws=n-wins-losses
  const army=enemy=>{
    const sides=rows.map(g=>{
      const side=g.seat^enemy
      const turns=g.turns.filter(t=>t.side===side).map(t=>t.actions)
      return {losses:g.result.losses[side],survivors:g.result.survivors[side],
        turns:turns.length,ops:tally(g.config,turns)}
    })
    return {casualties:count(sides,'losses'),meanCasualties:round(count(sides,'losses')/n),
      meanSurvivors:round(count(sides,'survivors')/n),
      economy:conversion(sides.map(x=>x.ops),count(sides,'turns'))}
  }
  return {n,wins,draws,losses,timeouts:draws,winPct:round(100*wins/n),scorePct:round(100*(wins+draws/2)/n),
    losslessWins:sum(rows,g=>margin(g)>0&&!g.result.losses[g.seat]),
    meanRounds:round(sum(rows,g=>g.result.rounds)/n),v12x:army(0),v11:army(1)}
}
function paired(rows){
  // Each pair shares a map. Count a double win as one map ahead.
  const gaps=Object.values(Object.groupBy(rows,g=>g.config.seed)).map(([a,b])=>{
    assert.deepEqual([a.seat,b.seat],[0,1])
    assert.deepEqual(a.mapSHA256,b.mapSHA256)
    assert.equal(a.turns[0].viewSHA256,b.turns[0].viewSHA256)
    return margin(a)+margin(b)
  })
  return {maps:gaps.length,ahead:sum(gaps,x=>x>0),behind:sum(gaps,x=>x<0),tied:sum(gaps,x=>x===0),
    swept:sum(gaps,x=>x===2),sweptByRival:sum(gaps,x=>x===-2)}
}
function duelReport(rows){
  assert.equal(unique(rows,g=>g.mapSHA256[0]),rows.length/2)
  for(const g of rows){
    const {config,seat,turns,result:r}=g
    assert.deepEqual([g.blue,g.red],seat?versions:['v12x','v11'])
    assert.ok([0,1,null].includes(r.winner))
    assert.equal(r.winner===null,r.reason==='timeout')
    assert.ok(r.rounds>=1&&r.rounds<=g.limit&&r.rounds===Math.ceil(turns.length/2))
    if(r.winner===null)assert.equal(r.rounds,g.limit)
    else assert.equal(r.lordHP[1-r.winner],0)
    const commands=[0,0]
    for(const [i,t] of turns.entries()){
      assert.equal(t.side,i%2)
      assert.equal(t.round,1+Math.floor(i/2))
      assert.ok(t.actions.length&&t.actions.length<=512)
      if(i+1<turns.length)assert.equal(t.actions.at(-1).kind,'end')
      commands[t.side]+=t.actions.length
    }
    assert.deepEqual(commands,r.commands)
    assert.ok(config.race!==config.opponent)
  }
  const limited=rows.filter(g=>g.config.townLimits),open=rows.filter(g=>!g.config.townLimits)
  const by=(key,games=rows)=>groups(games,key,duelStats)
  return {opponent:'v11',timeout:'draw',versions,overall:duelStats(rows),paired:paired(rows),
    limited:duelStats(limited),limitedPaired:paired(limited),open:duelStats(open),
    byBudget:by(g=>budgetName(g.config)),byLimits:by(g=>cap(g.config)),
    bySeat:by(g=>g.seat?'red':'blue'),bySize:by(g=>g.config.size),byFog:by(g=>g.config.fog),
    byRace:by(g=>g.seat?g.config.opponent:g.config.race),byRichness:by(g=>g.config.richness),
    limitedByFog:by(g=>g.config.fog,limited),limitedBySeat:by(g=>g.seat?'red':'blue',limited),
    limitsByFog:by(g=>cap(g.config)+'-'+g.config.fog)}
}

function wideStats(rows){
  const n=rows.length,scores={}
  for(const p of versions){
    const games=rows.map(r=>r[p]),wins=count(games,'won'),decisive=count(games,'decisive')
    const turns=count(games,'turns')
    scores[p]={n,wins,losses:n-wins,winPct:round(100*wins/n),decisive,decisivePct:round(100*decisive/n),
      timeouts:sum(games,g=>g.reason==='timeout'),casualties:count(games,'casualties'),
      meanRounds:round(count(games,'rounds')/n),turns,commands:count(games,'commands'),
      samples:count(games,'samples'),probes:count(games,'probes'),
      survival:totals(games.map(g=>g.survival)),economy:totals(games.map(g=>g.economy)),
      conversion:conversion(games.map(g=>g.ops),turns),idle:totals(games.map(g=>g.idle))}
  }
  const delta=(field,best)=>rows.filter(r=>r[best][field]&&r.v11[field]!==r.v12x[field]).map(r=>r.config.seed)
  const pairs={gained:delta('won','v12x'),dropped:delta('won','v11'),
    gainedDecisive:delta('decisive','v12x'),droppedDecisive:delta('decisive','v11')}
  return {n,scores,pairs}
}
function wideReport(runs){
  const rows=[]
  for(let i=0;i<runs.length;i+=2){
    const a=runs[i],b=runs[i+1],{config}=a
    for(const k of ['openingSHA256','battleSeed','mapSHA256','limit'])assert.equal(a[k],b[k])
    const row={config}
    for(const {game:g,policy,limit} of [a,b]){
      assert.equal(g.won,g.reason==='expedition')
      assert.ok(g.rounds===g.turns&&g.rounds<=limit)
      assert.equal(g.decisive,g.won&&g.rounds*5<=2*limit&&g.casualties<=1&&g.maxHP>0&&4*g.hp>=3*g.maxHP)
      assert.equal(g.survival.initial+g.survival.reinforcements,g.survival.survivors+g.casualties)
      assert.equal(g.ops.trades,g.economy.buys+g.economy.sales)
      assert.equal(g.ops.bought,g.economy.purchased)
      row[policy]=g
    }
    rows.push(row)
  }
  assert.equal(unique(runs,g=>g.mapSHA256),rows.length)
  const dimensions={size:c=>c.size,sides:c=>c.sides,mode:c=>c.mode,race:c=>c.race,
    fog:c=>c.fog,victory:c=>c.victory,limits:cap,budget:budgetName,
    objective:c=>c.mode+'-'+c.victory,project:c=>c.project??'none',
    fogSides:c=>c.fog+'-'+c.sides,fogMode:c=>c.fog+'-'+c.mode,fogVictory:c=>c.fog+'-'+c.victory,
    fogBudget:c=>c.fog+'-'+budgetName(c)}
  const by=Object.fromEntries(Object.entries(dimensions).map(([k,f])=>[k,groups(rows,g=>f(g.config),wideStats)]))
  return {opponent:'ordinary',timeout:'loss',versions,...wideStats(rows),groups:by}
}

// League changes the seat view globally, while the archived play module
// owns a worker_threads listener. Use fresh child processes for both, and
// import exactly one protocol per process. Neither sees the other engine.
async function runChild(panel){
  const run=panel==='duel'?duel.bind(null,(await import('./mistvale-league.mjs')).playLeague)
    :wide.bind(null,(await import('./benchmark-mistvale-v10.mjs')).play)
  const jobs=schedule(panel),frozen=fingerprint(panel,jobs)
  process.on('message',({id,saved})=>{
    const job=jobs[id]
    try{
      const row=run(job,saved)
      for(const p of versions)assert.equal(digest(M[p+'Model']),frozen.models[p])
      process.send({id,row})
    }catch(e){throw Error('Failed '+JSON.stringify(job),{cause:e})}
  })
  process.send({ready:digest(frozen)})
}

async function evaluate(panel,workers,mode){
  const jobs=schedule(panel),header=fingerprint(panel,jobs),identity=digest(header)
  const recordsFile=new URL(panel+'.jsonl',dir),reportFile=new URL(panel+'-report.json',dir)
  const report=panel==='duel'?duelReport:wideReport
  function archive(rows,flag){
    assert.equal(rows.length,jobs.length)
    for(const [i,job] of jobs.entries()){
      for(const key of Object.keys(job))assert.deepEqual(rows[i][key],job[key])
    }
    const records=rows.map(row=>JSON.stringify(row)+'\n').join('')
    const summary={schema:1,panel,maps:jobs.length/2,games:jobs.length,recordsSHA256:sha(records),
      ...header,...report(rows)}
    output(recordsFile,records,flag)
    output(reportFile,JSON.stringify(summary,null,2)+'\n',flag)
    return summary
  }
  let saved
  if(mode!=='--write'){
    saved=src(recordsFile).trimEnd().split('\n').map(JSON.parse)
    archive(saved,'--verify')
  }
  const pool=[],rows=[]
  let next=0,finished=0
  function launch(){
    return new Promise((resolve,reject)=>{
      const worker=fork(here,['--child',panel])
      pool.push(worker)
      let id
      worker.on('message',message=>{
        try{
          if(message.ready)assert.equal(message.ready,identity,'Inputs changed while loading')
          else{
            assert.equal(message.id,id)
            const row=message.row
            if(saved)assert.equal(digest(row),digest(saved[id]),'Mismatch '+JSON.stringify(jobs[id]))
            rows[id]=row
            finished++
            if(finished%4===0||finished===jobs.length)console.log(panel,finished+'/'+jobs.length)
          }
          if(next<jobs.length){
            id=next++
            worker.send({id,...(mode==='--audit'?{saved:saved[id]}:{})})
          }else{
            id=null
            worker.disconnect()
          }
        }catch(err){reject(err)}
      })
      worker.once('error',reject)
      worker.once('exit',code=>code===0&&id===null?resolve():reject(Error('Unfinished job '+id)))
    })
  }
  try{await Promise.all(Array.from({length:Math.min(workers,jobs.length)},launch))}
  catch(err){
    for(const worker of pool)if(worker.exitCode===null)worker.kill()
    throw err
  }
  assert.equal(finished,jobs.length)
  assert.deepEqual(fingerprint(panel,jobs),header,'Changed evaluation source or weights')
  const r=archive(rows,mode==='--write'?mode:'--verify')
  if(panel==='duel'){
    for(const [label,g] of Object.entries({overall:r.overall,...r.byBudget,...r.byLimits,...r.limitedByFog}))
      console.log(label,g.wins+'W '+g.draws+'D '+g.losses+'L',g.winPct+'%')
    console.log('Paired limited maps',r.limitedPaired)
  }else{
    for(const [label,g] of Object.entries({overall:r,...r.groups.sides,...r.groups.mode,
      ...r.groups.fog,...r.groups.victory,...r.groups.budget}))
      console.log(label,g.n,'maps',versions.map(p=>[p,g.scores[p].wins,g.scores[p].decisive,g.scores[p].casualties]))
    console.log(r.pairs)
  }
  console.log(panel,mode,r.recordsSHA256)
}

if(import.meta.main){
  M.qTrial=false
  const args=process.argv.slice(2)
  if(args[0]==='--child'&&process.send)await runChild(args[1])
  else{
    const workers=/^\d+$/.test(args[0])?Number(args.shift()):8
    const [panel,mode]=args
    assert.ok(Number.isInteger(workers)&&workers>0&&workers<=16&&args.length===2&&
      ['duel','wide'].includes(panel)&&['--write','--verify','--audit'].includes(mode),
      'node scripts/evaluate-mistvale-v12x.mjs [1..16] duel|wide --write|--verify|--audit')
    await evaluate(panel,workers,mode)
  }
}
