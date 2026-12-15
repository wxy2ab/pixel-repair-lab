// A data point compares a challenger seat to that SAME physical seat in
// the other runs of the board. Opponent races are not interchangeable.
import assert from 'node:assert/strict'
import {schedule} from './mistvale-v13-maps.mjs'

// A matched V12.4 win weighs 1, 1/2, or 1/3. Accumulate in sixths so
// tied panels have an exact zero gap before rounding and JSON replay.
const percent=(x,n)=>Math.round(1000*x/n)/10||0
const sum=(rows,f)=>rows.reduce((v,t)=>v+Number(f(t)),0)
const group=(rows,key)=>Object.values(Object.groupBy(rows,key))

export function checkGames(records,split,pool,count){
  const fixtures=schedule(split,pool,count)
  assert.equal(records.length,fixtures.length,'Incomplete match panel')
  const terrain=new Set()
  for(const [i,t] of records.entries()){
    const {config,seat,result:r,turns,openingHash,terrainHash,actionsSHA256}=t,n=config.sides
    assert.deepEqual({i:t.i,config,seat},fixtures[i])
    for(const h of [openingHash,terrainHash,actionsSHA256])assert.match(h,/^[0-9a-f]{64}$/)
    if(!seat){
      assert.ok(!terrain.has(terrainHash),'Repeated terrain')
      terrain.add(terrainHash)
    }else{
      assert.equal(openingHash,records[i-seat].openingHash,'Opening changed after swapping seats')
      assert.equal(terrainHash,records[i-seat].terrainHash)
    }
    assert.ok(turns.length===n&&turns.every(x=>x>0))
    assert.ok(r.commands.length===n&&r.commands.every(x=>x>0))
    assert.equal(r.winner===null,['draw','timeout'].includes(r.reason))
    if(r.winner!==null){
      assert.equal(r.reason,'expedition')
      assert.ok(Number.isInteger(r.winner)&&r.winner>=0&&r.winner<n)
      assert.ok(r.city[r.winner].complete)
      assert.ok(r.outAt.every((v,j)=>(v===null)===(j===r.winner)))
    }
  }
}

// Cluster bootstrap: resample maps, keeping every correlated seat swap
// together and holding the number of boards of each side count fixed.
// Sparse strata have no reliable percentile interval.
function intervals(part){
  const boards=group(part,g=>g.config.seed).map(a=>({
    sides:a[0].config.sides,games:a.length,wins:sum(a,g=>g.win),base:sum(a,g=>g.sixths)
  }))
  if(boards.length<6)return {maps:boards.length,rateCI:null,gapCI:null}
  const strata=group(boards,b=>b.sides),rates=[],gaps=[]
  let state=1718632
  const draw=n=>Math.floor(n*((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296))
  for(let rep=0;rep<4000;rep++){
    let games=0,wins=0,base=0
    for(const stratum of strata)for(let i=0;i<stratum.length;i++){
      const b=stratum[draw(stratum.length)]
      games+=b.games
      wins+=b.wins
      base+=b.base
    }
    rates.push(percent(wins,games))
    gaps.push(percent(6*wins-base,6*games))
  }
  function ci(xs){
    xs.sort((a,b)=>a-b)
    return xs[99]===xs[3900]?null:[xs[99],xs[3900]]
  }
  return {maps:boards.length,rateCI:ci(rates),gapCI:ci(gaps)}
}

function summarize(rows){
  const games=rows.length,wins=sum(rows,g=>g.win),draws=sum(rows,g=>g.result.winner===null)
  const v124Wins=sum(rows,g=>g.opponentWins),v124Seats=sum(rows,g=>g.config.sides-1)
  const base=sum(rows,g=>g.sixths)
  return {games,wins,draws,losses:games-wins-draws,timeouts:sum(rows,g=>g.result.reason==='timeout'),
    rate:percent(wins,games),v124Wins,v124Seats,v124Rate:percent(v124Wins,v124Seats),
    matchedRate:percent(base,6*games),gapPP:percent(6*wins-base,6*games),...intervals(rows),
    lostLord:sum(rows,g=>!g.result.lordHP[g.seat]),
    remnantWins:sum(rows,g=>g.win&&!g.result.lordHP[g.seat]),
    meanRounds:Math.round(10*sum(rows,g=>g.result.rounds)/games)/10}
}

export function evaluate(records){
  // For mixed-size summaries, also report a matched rate weighted like
  // V13, not by the number of opponents in each match.
  assert.ok(records.length)
  const terrain=new Set()
  const data=group(records,r=>r.config.seed).flatMap(board=>{
    const {config,terrainHash}=board[0]
    assert.ok(!terrain.has(terrainHash),'Repeated terrain')
    terrain.add(terrainHash)
    assert.equal(board.length,config.sides)
    assert.equal(new Set(board.map(t=>t.seat)).size,config.sides)
    return board.map(t=>{
      const opponentWins=sum(board,b=>b.seat!==t.seat&&b.result.winner===t.seat)
      return {...t,race:config.races[t.seat],win:t.result.winner===t.seat,
        opponentWins,sixths:6*opponentWins/(config.sides-1)}
    })
  })
  const flags={
    all:()=>true,duel:g=>g.config.sides===2,three:g=>g.config.sides===3,four:g=>g.config.sides===4,
    fog:g=>g.config.fog==='all',partial:g=>g.config.fog==='partial',clear:g=>g.config.fog==='off',
    one:g=>g.config.townLimits?.actions===1,two:g=>g.config.townLimits?.actions===2,
    open:g=>!g.config.townLimits,restricted:g=>!!g.config.townLimits,
    war:g=>g.config.mode==='war',city:g=>g.config.mode==='city',
    eliminate:g=>g.config.victory==='eliminate',leaders:g=>g.config.victory==='leaders',
    large:g=>g.config.size===4,poor:g=>g.config.richness===1,
    project:g=>g.config.mode==='city'&&g.config.project!=='off',
    sixBuildings:g=>g.config.buildings===6,categoryCaps:g=>g.config.townLimits?.train===1,
    shifted:g=>flags.sixBuildings(g)||flags.categoryCaps(g),
    fogOne:g=>flags.fog(g)&&flags.one(g),warLeaders:g=>flags.war(g)&&flags.leaders(g),
    cityEliminate:g=>flags.city(g)&&flags.eliminate(g),fogCityEliminate:g=>flags.fog(g)&&flags.cityEliminate(g),
    tide3:g=>flags.three(g)&&flags.eliminate(g)&&g.race===4,
    tide4:g=>flags.four(g)&&g.race===4,dusk4:g=>flags.four(g)&&g.race===1
  }
  for(let i=0;i<6;i++)flags['race'+i]=g=>g.race===i
  for(let i=0;i<4;i++)flags['seat'+(i+1)]=g=>g.seat===i
  const report={}
  for(const [key,accept] of Object.entries(flags)){
    const matches=data.filter(accept)
    if(matches.length)report[key]=summarize(matches)
  }
  return report
}
