// Compare like ranks without gear, veterans or adjacent allies. Use --terrain
// for six terrain types and a two-hex gap on ranged attacks. Either way this
// measures expected damage before HP clipping, not campaign win rate.
for(const file of ['campaign','units','creatures','abilities','heroes','studies','items','economy','engine']){
  await import('../games/mistvale/'+file+'.js')
}
const M=globalThis.MV
const diverse=process.argv.includes('--terrain')
function field(code){
  const tiles=Array(10).fill(code.repeat(10))
  const chapter=M.chapters.push({
    w:10,h:10,tiles,layers:[{z:0,tiles,w:10,h:10}],mission:'commander',gold:[0,0],limit:10,
    portals:[],loot:[],recruits:[],veterans:[],
    spawns:[{x:0,y:0,z:0,side:0,type:'leader'},{x:9,y:9,z:0,side:1,type:'leader'}],
  })-1
  return M.newGame(chapter,2026)
}
const fields=Array.from(diverse?'.fhrbc':'.',field)
// Keep the sample behind DEFENSE.md reproducible after roster expansions.
const rosters=M.clans.map((clan,i)=>M.rosterFor(i)
  .filter(type=>process.argv.includes('--expanded')||!M.specialistUnits.includes(type))
  .map(type=>({type,race:i})))
function make({type,race},side,branch){
  const troop={id:1+side,side,type,twilight:race===1-side,branch,x:4,y:4+side,z:0,xp:0}
  troop.hp=M.stats(troop).hp
  return troop
}
const vs=rosters.flat()
const average=values=>Number((values.reduce((x,y)=>x+y,0)/values.length).toFixed(3))
const results=rosters.map((roster,i)=>{
  const attack=[],defend=[],perGold=[],hp=[],ranks=[[],[],[]]
  for(const side of [0,1])for(const branch of [0,1,2])for(const own of roster)for(const opposing of vs){
    const a=make(side?opposing:own,0,branch),b=make(side?own:opposing,1,branch)
    const rank=M.stats(a),action=rank.attacks[0]
    if(diverse&&action.range==='ranged')b.y=6
    for(const s of fields){
      s.units=[a,b]
      for(s.round=1;s.round<=4;s.round++){
        const score=M.expected(M.forecast(s,a,b,action).attacker)
        if(!Number.isFinite(score))throw Error(a.type+' vs '+b.type)
        if(side)defend.push(score)
        else {
          attack.push(score)
          ranks[branch].push(score)
          perGold.push(score/rank.cost)
          hp.push(a.hp)
        }
      }
    }
  }
  return {clan:M.clans[i].name.en,n:attack.length,base:average(ranks[0]),path1:average(ranks[1]),path2:average(ranks[2]),
    dealt:average(attack),taken:average(defend),perGold:average(perGold),hp:average(hp)}
})
console.table(results)
