// Paired, fully played 3v3 battles. Same seeds, time, initiative and terrain
// for every replacement. Leave out income, lords and summons to isolate roles.
import assert from 'node:assert/strict'
for(const id of ['campaign','units','creatures','abilities','studies','engine','tactics']){
  await import('../games/mistvale/'+id+'.js')
}
const M=globalThis.MV
const teams=[
  ['infantry','archer','mage'],['infantry','archer','mage'],
  ['groveblade','thornbow','stag'],['ironwall','runist','smith'],
  ['tidelance','siren','turtle'],['gryphon','tempest','falcon'],
]
// Replace a unit with a similarly priced specialist from the same faction.
const swaps=[[2,1],[2,1],[2,1],[2,1],[1,2],[1,0]]
function squad(race,index){
  if(Array.isArray(index))return index
  const types=[...teams[race]]
  if(index>=0)types[swaps[race][index]]=M.specialistsFor(race)[index]
  return types
}
const boards={
  ridge:['....h.h....','..h.....h..','...fh.hf...','rrrrrrrrrrr','...fh.hf...','..h.....h..','....h.h....'],
  ford: ['....www....','...fwwwf...','....wbw....','rrrbbbbbrrr','....wbw....','...fwwwf...','....www....'],
  grove:['..ff...ff..','...ff.ff...','...f...f...','rrr..f..rrr','...f...f...','...ff.ff...','..ff...ff..'],
  road: ['...........','..r.....r..','...r...r...','rrrrrrrrrrr','...r...r...','..r.....r..','...........'],
}
const chapters=Object.values(boards).map(tiles=>{
  const h=tiles.length,w=tiles[0].length
  assert.ok(tiles.every(row=>row.length===w&&row===Array.from(row).reverse().join('')))
  return M.chapters.push({
    w,h,tiles,layers:[{z:0,tiles,w,h}],mission:'commander',gold:[0,0],limit:13,
    portals:[],loot:[],recruits:[],veterans:[],spawns:[],
  })-1
})
function battle(chapter,seed,race,other,side,variant,phase,rival=-1){
  const s=M.newGame(chapter,seed)
  s.round=1+phase
  // Shared troop IDs need an explicit roster when Dawn deploys on the
  // right or Dusk deploys on the left. This does not change their turn.
  for(const team of [0,1]){
    const faction=team===side?race:other
    const types=squad(faction,team===side?variant:rival)
    for(const [i,type] of types.entries()){
      const u=M.spawn(s,{type,side:team,x:team?9:1,y:2+i,z:0})
      if(M.twilightType(type)&&faction!==team)u.twilight=true
      assert.equal(M.clanOf(u),faction)
      u.hp=M.stats(u).hp
      u.mp=M.stats(u).mp
    }
  }
  let moves=0,casts=0
  for(let i=0;i<250&&s.phase==='playing'&&s.round<=phase+10;i++){
    const order=M.ai(s)
    assert.ok(order&&M.act(s,order),JSON.stringify(order))
    if(order.kind==='move')moves++
    if(order.kind==='skill')casts++
    if(!s.units.some(u=>u.side===side))return {score:0,moves,casts}
    if(!s.units.some(u=>u.side!==side))return {score:1,moves,casts}
  }
  return {score:.5,moves,casts}
}
const printScore=x=>Number((100*x).toFixed(1))
const rounds=Number(process.argv.slice(2).find(v=>!v.startsWith('--'))??4)
assert.ok(Number.isInteger(rounds)&&rounds>0)
const cost=types=>types.reduce((sum,type)=>sum+M.stats({type,side:0}).cost,0)
const summary=[]
const counts={battles:0,moves:0,casts:0,draws:0}
const rotate=(types,n)=>types.slice(n%3).concat(types.slice(0,n%3))
function record(r){
  counts.battles++
  counts.moves+=r.moves
  counts.casts+=r.casts
  if(r.score===.5)counts.draws++
  return r.score
}
if(process.argv.includes('--budget')){
  // Cycle through affordable unordered teams (at most two of one type).
  // Shuffle each faction independently to avoid matching by roster order.
  const decks=teams.map((_,race)=>{
    const types=M.rosterFor(race),pool=[]
    for(const [i,a] of types.entries())for(let j=i;j<types.length;j++)for(let k=j;k<types.length;k++){
      const trio=[a,types[j],types[k]]
      if(i!==k&&cost(trio)<=54)pool.push(trio)
    }
    // Shuffle again when each deck runs out. A fixed cycle of 5 opponents
    // or 4 boards would otherwise lock some squads into a single matchup.
    let state=66283+race,cursor=0
    return turn=>{
      if(!cursor)for(let i=pool.length-1;i>0;i--){
        state=(Math.imul(state,1664525)+1013904223)>>>0
        const j=Math.floor(state/4294967296*(i+1))
        ;[pool[i],pool[j]]=[pool[j],pool[i]]
      }
      const line=pool[cursor]
      cursor=(cursor+1)%pool.length
      return rotate(line,turn)
    }
  })
  const results=teams.map(()=>[])
  for(let round=0;round<rounds;round++)for(const [map,chapter] of chapters.entries()){
    for(let race=0;race<teams.length-1;race++)for(let other=race+1;other<teams.length;other++){
      const turn=round+map
      const a=decks[race](turn),b=decks[other](turn)
      const seed=621911+round*1000+map*100+race*10+other
      for(const side of [0,1]){
        const score=record(battle(chapter,seed,race,other,side,a,turn%4,b))
        results[race].push({other,map,score,gold:cost(a)})
        results[other].push({other:race,map,score:1-score,gold:cost(b)})
      }
    }
  }
  for(const [race,rows] of results.entries()){
    const rate=games=>games.length?printScore(games.reduce((n,g)=>n+g.score,0)/games.length):'-'
    const row={race:M.clans[race].name.en,total:rate(rows),cost:(rows.reduce((n,g)=>n+g.gold,0)/rows.length).toFixed(1)}
    M.clans.forEach((c,i)=>{row[c.name.en]=rate(rows.filter(g=>g.other===i))})
    Object.keys(boards).forEach((k,i)=>{row[k]=rate(rows.filter(g=>g.map===i))})
    summary.push(row)
  }
}else if(process.argv.includes('--anti-air')){
  const sky=['falcon gryphon windward','falcon skybow windward']
  for(const squad of ['archer mage mage','archer mage rider','archer mage wispwing','archer rider rider',
    'archer wispwing rider','archer archer rider','archer archer wispwing','archer archer mage',
    'archer archer gravepike','archer archer archer','rider rider wispwing','rider rider rider','gravepike gravepike archer']){
    const line=squad.split(' '),row={squad,cost:cost(line),games:rounds*chapters.length*2}
    for(const [slot,enemy] of sky.entries()){
      const rival=enemy.split(' ')
      let wins=0
      for(let round=0;round<rounds;round++)for(const [map,chapter] of chapters.entries())for(const side of [0,1]){
        const seed=280000+round*1000+map*100+(slot===0?3:1)
        const turn=round+map
        wins+=record(battle(chapter,seed,1,5,side,rotate(line,turn),turn%4,rotate(rival,turn)))
      }
      row[enemy]=wins
    }
    summary.push(row)
  }
}else if(process.argv.includes('--equal')){
  // In each 53 or 54 gold bracket, cross both formations with both rivals.
  // At 53 gold Tide has only one trio with three different troop types.
  const lineups=[
    ['archer mage outrider','priest mage lamplancer','priest rider mage','rider outrider lamplancer'],
    ['rider mage gravepike','mage wispwing gravepike','priest rider mage','priest mage wispwing'],
    ['groveblade stag briarbow','thornbow dryad stag','thornbow dryad briarbow','dryad stag rootcaller'],
    ['ironwall runist cinderseer','ironwall boltguard cinderseer','ironwall runist boltguard','runist smith cinderseer'],
    ['coral reefbow foamrider','reefbow foamrider coral','coral turtle reefbow','coral siren foamrider'],
    ['falcon tempest sunwing','falcon skybow windward','falcon sunwing gryphon','falcon gryphon windward'],
  ].map((sets,race)=>sets.map((set,i)=>{
    const types=set.split(' ')
    assert.ok(types.every(type=>M.rosterFor(race).includes(type)))
    assert.equal(cost(types),53+Math.floor(i/2))
    return types
  }))
  const results=teams.map(()=>[])
  for(let round=0;round<rounds;round++)for(const [map,chapter] of chapters.entries()){
    const turn=round+map
    for(let race=0;race<teams.length-1;race++)for(let other=race+1;other<teams.length;other++){
      for(let i=0;i<4;i++)for(let j=i-i%2;j<i-i%2+2;j++)for(const side of [0,1]){
        const seed=169420+round*10000+map*1000+race*100+other*10+2*i+j%2
        const r=battle(chapter,seed,race,other,side,rotate(lineups[race][i],turn),turn%4,rotate(lineups[other][j],turn))
        results[race].push({map,other,index:i,score:r.score})
        results[other].push({map,other:race,index:j,score:1-r.score})
        record(r)
      }
    }
  }
  for(const [race,rows] of results.entries()){
    const rate=(games)=>games.length?printScore(games.reduce((n,g)=>n+g.score,0)/games.length):'-'
    const row={race:M.clans[race].name.en,total:rate(rows)}
    M.clans.forEach((c,i)=>{row[c.name.en]=rate(rows.filter(g=>g.other===i))})
    Object.keys(boards).forEach((k,i)=>{row[k]=rate(rows.filter(g=>g.map===i))})
    lineups[race].forEach((types,i)=>{row['team'+(i+1)]=rate(rows.filter(g=>g.index===i))})
    summary.push(row)
  }
}else if(!process.argv.includes('--answers'))for(const race of teams.keys()){
  const names=['core',...M.specialistsFor(race)]
  const stats=names.map((name,i)=>({name,cost:cost(squad(race,i-1)),
    totals:teams.map(()=>0),byMap:chapters.map(()=>0)}))
  for(const other of teams.keys()){
    if(other===race)continue
    for(const [map,chapter] of chapters.entries())for(const side of [0,1])for(let j=0;j<rounds;j++){
      const seed=202611+31*map+13*j+Math.min(race,other)*6+Math.max(race,other)
      for(const [i,row] of stats.entries()){
        const r=battle(chapter,seed,race,other,side,i-1,j%4)
        record(r)
        row.totals[other]+=r.score
        row.byMap[map]+=r.score
      }
    }
  }
  for(const row of stats){
    const result={race:M.clans[race].name.en,squad:row.name,cost:row.cost}
    const n=chapters.length*2*rounds
    row.totals.forEach((x,i)=>{result[M.clans[i].name.en]=i===race?'-':printScore(x/n)})
    result.total=printScore(row.totals.reduce((a,b)=>a+b,0)/(n*5))
    row.byMap.forEach((x,i)=>{result[Object.keys(boards)[i]]=printScore(x/(2*rounds*5))})
    summary.push(result)
  }
}
// A separate set of seeds tests complete formations against a difficult
// opponent. Both armies play from the AI's default deployment each time.
else for(const [race,other,line] of [
  [0,5,['lamplancer','outrider','archer']],
  [1,5,['archer','wispwing','rider']],
  [1,2,['rider','rider','wispwing']],
  [2,3,['groveblade','rootcaller','stag']],
  [3,5,['boltguard','miner','boltguard']],
  [4,5,['reefbow','tidelance','turtle']],
  [5,2,['windward','falcon','gryphon']],
]){
  for(const type of line)assert.ok(M.rosterFor(race).includes(type))
  const row={race:M.clans[race].name.en,against:M.clans[other].name.en,
    originalCost:cost(teams[race]),answerCost:cost(line),enemyCost:cost(teams[other])}
  for(const [label,formation] of [['original',-1],['answer',line]]){
    let wins=0
    for(const [map,chapter] of chapters.entries())for(const side of [0,1])for(let j=0;j<rounds;j++){
      const seed=509113+91*map+17*j+race*6+other
      const r=battle(chapter,seed,race,other,side,formation,j%4)
      wins+=record(r)
    }
    row[label]=wins
  }
  row.games=rounds*2*chapters.length
  summary.push(row)
}
console.table(summary)
console.log(counts)
