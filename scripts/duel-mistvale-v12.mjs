// node scripts/duel-mistvale-v12.mjs [workers] --write | --verify | --audit
// --verify re-runs both decision makers. --audit replays recorded commands,
// with no policy inference. Elapsed times are observations of the original run.
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {isMainThread} from 'node:worker_threads'
import {M} from './mistvale-v12-runtime.mjs'
import {playLeague} from './mistvale-league.mjs'
import {batch,output,sha,src} from './mistvale-parallel.mjs'

const here=new URL(import.meta.url),dir=new URL('../training/mistvale/q-v12/',here)
const gamesFile=new URL('duels.jsonl',dir),reportFile=new URL('duel-report.json',dir)
const digest=x=>sha(JSON.stringify(x))
const ordinary=Object.freeze({style:'balanced',focus:0,heroMode:'assist'})
const classicSuper=Object.freeze({...ordinary,super:true})
M.qTrial=false
function legacy(view,orders){
  // ordersAI tests for a living rival *before* filtering by exploration.
  // The league already stripped unknown units. In an unfinished leaders
  // match, the rival lord's existence is public. Supply only that fact,
  // without a position, stats, real ID or ability to become a target.
  let input=view
  if(view.fog&&!view.units.some(u=>u.side)){
    const unknown={side:1,type:'leader',id:-1,z:0}
    assert.ok(!M.explored(view,unknown))
    input={...view,units:[...view.units,unknown]}
  }
  const a=M.ai(input,orders)
  assert.ok(a&&a.id!==-1&&a.target!==-1)
  return a
}
const controllers={
  v12:s=>M.v12Turn(s),
  v11:s=>M.v11Turn(s),
  v10:s=>M.v10Turn(s),
  ordinary:()=>({next:view=>legacy(view,ordinary)}),
  super:()=>({next:view=>legacy(view,classicSuper)})
}

// Fixed before inference. Every size/fog cell contains six distinct blue
// and six distinct red rosters. Each tuple is [blue, red, richness, town cap].
// The first two tuples in each cell also play all historical comparisons.
const cells=[
  [3,'off',      [0,1,3,0],[2,3,1,1],  [1,4,3,0],[3,5,2,0],[4,0,2,2],[5,2,1,0]],
  [3,'partial',  [1,2,2,0],[4,5,3,0],  [0,4,2,2],[2,0,1,0],[3,1,1,3],[5,3,3,0]],
  [3,'all',      [3,4,1,0],[5,0,2,3],  [0,3,2,0],[1,5,1,1],[2,1,3,0],[4,2,3,0]],
  [4,'off',      [0,2,3,2],[1,3,1,0],  [2,5,2,0],[3,0,3,0],[4,1,2,3],[5,4,1,0]],
  [4,'partial',  [2,4,2,0],[3,5,3,1],  [0,1,1,0],[1,0,3,0],[4,3,2,0],[5,2,1,3]],
  [4,'all',      [4,0,1,0],[5,1,2,0],  [0,5,1,0],[1,4,3,1],[2,3,3,2],[3,2,2,0]],
]
const configs=[[0,2],[2,6]].flatMap(([from,to])=>cells.flatMap(([size,fog,...row])=>
  row.slice(from,to).map(([race,opponent,richness,actions])=>({
    size,fog,race,opponent,richness,
    ...(actions?{townLimits:{actions,trade:actions===3?2:1}}:{})
  }))
)).map((config,i)=>({seed:93000000+i,...config}))
const comparisons=[
  ['v12','v11',36],['v12','v10',12],['v12','ordinary',12],['v12','super',12],['v11','v10',12]
]
const jobs=comparisons.flatMap(([player,rival,count])=>configs.slice(0,count).flatMap(config=>
  [0,1].map(seat=>({player,rival,seat,config}))))
const cap=c=>c.townLimits?c.townLimits.actions+'+'+c.townLimits.trade:'open'
function checkSchedule(){
  const unique=(a,key)=>new Set(a.map(key)).size
  assert.equal(jobs.length,168)
  assert.equal(unique(configs,c=>c.seed),36)
  assert.ok(configs.every(c=>c.race!==c.opponent))
  assert.equal(unique(configs,c=>c.race*6+c.opponent),30)
  assert.equal(unique(configs.slice(0,12),c=>[c.race,c.opponent].sort().join('-')),12)
  for(const [size,fog] of cells){
    const group=configs.filter(c=>c.size===size&&c.fog===fog)
    assert.equal(group.length,6)
    assert.equal(group.filter(c=>c.townLimits).length,2)
    for(const key of ['race','opponent'])assert.equal(unique(group,c=>c[key]),6)
    for(const richness of [1,2,3])assert.equal(group.filter(c=>c.richness===richness).length,2)
  }
  for(const group of [configs.slice(0,12),configs.filter(c=>c.townLimits)]){
    for(const key of ['race','opponent'])for(let i=0;i<6;i++)assert.equal(group.filter(c=>c[key]===i).length,2)
    for(const fog of ['off','partial','all'])assert.equal(group.filter(c=>c.fog===fog).length,4)
    for(const size of [3,4])assert.equal(group.filter(c=>c.size===size).length,6)
  }
  for(const limit of ['1+1','2+1','3+2'])assert.equal(configs.filter(c=>cap(c)===limit).length,4)
}
checkSchedule()

function fingerprint(){
  const models={}
  for(const version of ['v10','v11','v12']){
    assert.equal(typeof M[version+'Turn'],'function')
    assert.ok(M[version+'Model'])
    models[version]=digest(M[version+'Model'])
  }
  assert.equal(typeof M.ai,'function')
  assert.equal(typeof M.superPlan,'function')
  assert.equal(M.qTrial,false)
  const scripts=['mistvale-league.mjs','mistvale-parallel.mjs','duel-mistvale-v12.mjs',
    ...[4,5,7,8,9,10,11,12].map(n=>'mistvale-v'+n+'-runtime.mjs'),
    ...[7,8,9,10].map(n=>'mistvale-v'+n+'-lessons.mjs')]
  const files=Object.fromEntries(scripts.map(name=>[name,src(new URL(name,here))]))
  // Runtime imports use either a game module name in an array or a JS path.
  const runtime=scripts.slice(3).map(name=>files[name]).join('\n')
  const root=new URL('../games/mistvale/',here)
  for(const name of readdirSync(root).sort()){
    if(!name.endsWith('.js'))continue
    const base=name.slice(0,-3)
    if(runtime.includes("'"+base+"'")||runtime.includes('"'+base+'"')||runtime.includes('/'+name))
      files['games/mistvale/'+name]=src(new URL(name,root))
  }
  for(const name of ['engine','expeditions','economy','v10-policy','v11-policy','v12-policy'])
    assert.ok(files['games/mistvale/'+name+'.js'],'Missing runtime source '+name)
  const hashes=Object.fromEntries(Object.entries(files).map(([path,text])=>[path,sha(text)]))
  return {models,hashes,scheduleSHA256:digest(jobs)}
}
const frozen=fingerprint(),identity=digest(frozen)

// Both controllers receive the same seat-relative player interface. Never
// pass a live position or an opponent's private state to either controller.
function checkView(s,seat){
  assert.ok(s.seat===seat&&s.side===0&&s.phase==='playing'&&s.gold.length===2)
  assert.ok(s.seed===0&&!('rng' in s)&&!('rng' in s.eco))
  assert.ok(s.gold[1]===0&&s.commands[1].points===0&&Object.values(s.eco.stocks[1]).every(x=>x===0))
  assert.ok(!s.fog||s.units.every(u=>!u.side||M.explored(s,u)))
}
function inspectMap(s,config,seat){
  const map=M.mapOf(s),limits=M.townLimits(s)
  assert.equal(s.config.seed,config.seed)
  assert.equal(s.config.race,seat?config.opponent:config.race)
  assert.deepEqual(M.recruitTypes(s),M.rosterFor(s.config.race))
  assert.equal(map.rules.difficulty,2)
  assert.ok(map.rules.war&&!map.rules.city&&map.rules.victory==='leaders')
  assert.equal(map.rules.richness,config.richness)
  assert.deepEqual([map.w,map.h],config.size===3?[33,25]:[41,31])
  assert.equal(map.fog?.mode??'off',config.fog==='partial'?'areas':config.fog)
  assert.equal(limits.actions,config.townLimits?.actions??0)
  assert.equal(limits.trade,config.townLimits?.trade??0)
  assert.equal(map.waves.length,0)
  assert.equal(map.gold[0],map.gold[1])
  return map
}
function play(job,replay){
  const {config,player,rival,seat}=job,start=performance.now()
  const blue=seat?rival:player,red=seat?player:rival
  const turns=[],maps=[],mapSHA256=[]
  const players=[blue,red].map((name,side)=>s=>{
    checkView(s,side)
    if(!maps[side]){
      maps[side]=inspectMap(s,config,side)
      mapSHA256[side]=digest(maps[side])
    }
    // The serial identifies a worker-local map cache, not a game input.
    const {leagueId,...view}=s
    const saved=replay?.turns[turns.length]
    let i=0
    const turn={side,round:s.round,viewSHA256:digest(view),actions:[]}
    if(replay)assert.ok(saved,'Replay ended before the game')
    const driver=replay?{...saved,next:()=>saved.actions[i++]}:controllers[name](s)
    assert.equal(typeof driver?.next,'function','Missing synchronous driver '+name)
    turns.push({...turn,index:driver.index??null,plan:replay?saved.plan:driver.plan?.name??null,
      samples:driver.samples??0,probes:replay?saved.probes:driver.commands??0})
    return driver
  })
  const result=playLeague(config,players,null,(s,side,a)=>{
    checkView(s,side)
    assert.ok(a&&typeof a.kind==='string')
    turns.at(-1).actions.push(structuredClone(a))
  })
  for(const [i,map] of maps.entries())assert.equal(digest(map),mapSHA256[i],'Arena changed during duel')
  const {w,h,limit}=maps[0]
  const elapsedMs=Math.round(performance.now()-start)
  for(const version of [blue,red])if(frozen.models[version])
    assert.equal(digest(M[version+'Model']),frozen.models[version],version+' changed during play')
  return {...job,blue,red,w,h,limit,mapSHA256,elapsedMs,turns,result}
}

const round=x=>Math.round(x*1e5)/1e5
const score=g=>g.result.winner===null?0:g.result.winner===g.seat?1:-1
function stats(games){
  const n=games.length,sum=f=>games.reduce((a,g)=>a+f(g),0)
  const wins=sum(g=>score(g)>0),losses=sum(g=>score(g)<0),draws=n-wins-losses
  const rounds=sum(g=>g.result.rounds),elapsedMs=sum(g=>g.elapsedMs)
  function army(enemy){
    const total=k=>sum(g=>g.result[k][g.seat^enemy])
    return {casualties:total('losses'),meanCasualties:round(total('losses')/n),
      meanSurvivors:round(total('survivors')/n),meanHP:round(total('hp')/n),
      meanLordHP:round(total('lordHP')/n),commands:total('commands')}
  }
  return {n,wins,draws,losses,timeouts:sum(g=>g.result.reason==='timeout'),
    winPct:round(100*wins/n),scorePct:round(100*(wins+draws/2)/n),
    losslessWins:sum(g=>score(g)>0&&g.result.losses[g.seat]===0),
    rounds,meanRounds:round(rounds/n),elapsedMs,meanMs:round(elapsedMs/n),
    player:army(0),rival:army(1)}
}
// Two swapped games share a terrain and a seed. Use a map, not a single
// game, as the unit for the descriptive two-sided exact sign test.
function pairs(games){
  const group=Object.groupBy(games,g=>g.config.seed)
  const margins=Object.values(group).map(pair=>{
    assert.deepEqual(pair.map(g=>g.seat),[0,1])
    return score(pair[0])+score(pair[1])
  })
  const count=test=>margins.filter(test).length
  const ahead=count(x=>x>0),behind=count(x=>x<0),n=ahead+behind
  let mass=2**(-n),tail=mass
  for(let k=1;k<=Math.min(ahead,behind);k++){
    mass*=(n-k+1)/k
    tail+=mass
  }
  return {maps:margins.length,ahead,tied:count(x=>!x),behind,
    swept:count(x=>x===2),sweptByRival:count(x=>x===-2),
    nonTiedSignTestP:Number(Math.min(1,2*tail).toPrecision(6))}
}
function summarize(games){
  const split=f=>Object.fromEntries(Object.entries(Object.groupBy(games,f)).map(([k,v])=>[k,stats(v)]))
  return {overall:stats(games),paired:pairs(games),
    first12:stats(games.filter(g=>g.config.seed<93000012)),
    bySeat:split(g=>g.seat?'red':'blue'),byFog:split(g=>g.config.fog),
    byBudget:split(g=>g.config.townLimits?'limited':'open'),byLimits:split(g=>cap(g.config)),
    bySize:split(g=>g.config.size),byRichness:split(g=>g.config.richness),
    byRace:split(g=>g.seat?g.config.opponent:g.config.race),
    byEnemyRace:split(g=>g.seat?g.config.race:g.config.opponent)}
}
function validate(rows){
  assert.equal(rows.length,jobs.length)
  const openings=new Map()
  for(const [i,row] of rows.entries()){
    const {player,rival,seat,config,blue,red,turns,elapsedMs,result:r,mapSHA256,limit}=row
    assert.deepEqual({player,rival,seat,config},jobs[i])
    assert.deepEqual([blue,red],seat?[rival,player]:[player,rival])
    assert.ok(Number.isSafeInteger(elapsedMs)&&elapsedMs>=0)
    assert.ok(r.rounds>=1&&r.rounds<=limit&&[0,1,null].includes(r.winner))
    assert.ok(['leader','expedition','timeout'].includes(r.reason))
    assert.equal(r.winner===null,r.reason==='timeout')
    if(r.winner===null)assert.equal(r.rounds,limit)
    else assert.equal(r.lordHP[1-r.winner],0)
    assert.ok(turns.length>=2&&Math.ceil(turns.length/2)===r.rounds)
    const opening={mapSHA256,viewSHA256:turns[0].viewSHA256}
    if(openings.has(config.seed))assert.deepEqual(opening,openings.get(config.seed))
    else openings.set(config.seed,opening)
    const commands=[0,0]
    for(const [t,turn] of turns.entries()){
      assert.equal(turn.side,t%2)
      assert.equal(turn.round,Math.floor(t/2)+1)
      assert.ok(turn.actions.length>=1&&turn.actions.length<=512)
      if(t+1<turns.length)assert.equal(turn.actions.at(-1).kind,'end')
      commands[t%2]+=turn.actions.length
    }
    assert.deepEqual(commands,r.commands)
  }
  assert.equal(openings.size,36)
  assert.equal(new Set([...openings.values()].map(o=>o.mapSHA256[0])).size,36)
}
function report(rows,records){
  validate(rows)
  const matches={}
  for(const [player,rival,n] of comparisons){
    const games=rows.filter(g=>g.player===player&&g.rival===rival)
    assert.equal(games.length,n*2)
    matches[player+'-vs-'+rival]=summarize(games)
  }
  return {schema:1,protocol:'mistvale-league',maps:36,games:rows.length,
    settings:{sides:2,difficulty:2,victory:'leaders',mode:'war',neutral:'off',frontier:'off',
      ordinary,classicSuper,qTrial:false,legacyFog:'public existence of rival lord only when no enemy is visible',
      firstSeat:'blue',swapped:'controllers only',timeout:'draw',drawPoints:0.5,
      elapsedMs:'sum of per-game wall times across workers, including observation and logging'},
    ...frozen,duelsSHA256:sha(records),matches}
}
function compare(row,actual){
  // Never use computation time to adjudicate a match or to stop a search.
  assert.equal(digest({...actual,elapsedMs:row.elapsedMs}),digest(row),
    'Replay mismatch '+row.config.seed+' '+row.blue+' / '+row.red)
}
function archive(rows,mode){
  const records=rows.map(row=>JSON.stringify(row)+'\n').join('')
  const summary=report(rows,records)
  output(gamesFile,records,mode)
  output(reportFile,JSON.stringify(summary,null,2)+'\n',mode)
  for(const [match,{overall:s,paired:p}] of Object.entries(summary.matches))
    console.log(match,s.wins+'W '+s.draws+'D '+s.losses+'L',s.winPct+'%',p.ahead+' maps ahead, '+p.behind+' behind')
}
async function main(){
  if(!isMainThread)return batch(here,identity,jobs,play)
  const args=process.argv.slice(2)
  const workers=/^\d+$/.test(args[0])?Number(args.shift()):8
  const mode=args[0]
  assert.ok(args.length===1&&['--write','--verify','--audit'].includes(mode)&&
    Number.isSafeInteger(workers)&&workers>=1&&workers<=16,
    'node scripts/duel-mistvale-v12.mjs [1-16 workers] --write | --verify | --audit')
  let saved
  if(mode!=='--write'){
    saved=src(gamesFile).trimEnd().split('\n').map(JSON.parse)
    archive(saved,'--verify')
  }
  if(mode==='--audit'){
    for(const [i,job] of jobs.entries())compare(saved[i],play(job,saved[i]))
    console.log('All recorded commands, outcomes, statistics and fingerprints match.')
    return
  }
  const rows=await batch(here,identity,jobs,play,workers)
  assert.deepEqual(fingerprint(),frozen,'League inputs changed during the run')
  if(mode==='--write')archive(rows,'--write')
  else{
    for(const [i,row] of rows.entries())compare(saved[i],row)
    console.log('All decisions reproduced by the original policies.')
  }
}
await main()
