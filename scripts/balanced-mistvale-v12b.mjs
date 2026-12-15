// An additional balanced matchup panel for the single-action commander.
// Six unseen maps per unordered faction pair. Each pair plays both sizes
// at each resource level and four of six openings use full fog.
import {M,dir} from './mistvale-v12b-runtime.mjs'
import {playLeague} from './mistvale-league.mjs'
import assert from 'node:assert/strict'
import {batch,output,sha,src} from './mistvale-parallel.mjs'
import {createHash} from 'node:crypto'
const file=new URL(import.meta.url)
const jobs=[]
for(let a=0;a<6;a++)for(let b=a+1;b<6;b++)for(let j=0;j<6;j++){
  const i=jobs.length/2
  const h=sha('balanced-duels/v12b/'+i)
  const seed=120000000+parseInt(h.slice(0,6),16)
  const [race,opponent]=(a+b+j)%2?[a,b]:[b,a]
  const config={seed,race,opponent,size:3+Math.floor(j/3),richness:1+j%3,
    fog:['all','partial','all','all','off','all'][(i+a+2*b)%6],townLimits:{actions:1,trade:1}}
  for(const seat of [0,1])jobs.push({config,seat,i})
}
assert.equal(new Set(jobs.map(r=>r.config.seed)).size,90)
const digest=sha(JSON.stringify([jobs,M.v12LeagueModel.duel,sha(src(file))]))
function run({config,seat,i}){
  let openingHash,plan
  const hash=createHash('sha256')
  const players=[s=>M.v12bTurn(s),s=>M.v11Turn(s)]
  if(seat)players.reverse()
  const result=playLeague(config,players,(s,j,t)=>{
    openingHash??=sha(JSON.stringify([M.mapOf(s),s.units,s.gold,s.eco]))
    if(j===seat)plan??=t.plan.name
  },(s,j,a)=>hash.update(JSON.stringify([j,s.round,a])+'\n'))
  return {config,seat,i,plan,openingHash,result,actionsSHA256:hash.digest('hex')}
}
const games=await batch(file,digest,jobs,run,process.argv[2])
if(games){
  function tally(rows){
    const wins=rows.filter(r=>r.seat===r.result.winner).length
    const draws=rows.filter(r=>r.result.winner===null).length
    return {games:rows.length,wins,draws,losses:rows.length-wins-draws}
  }
  const summary={all:tally(games),fog:tally(games.filter(r=>r.config.fog==='all')),
    factions:Array.from({length:6},(_,j)=>tally(games.filter(r=>[r.config.race,r.config.opponent][r.seat]===j)))}
  console.log(summary)
  output(new URL('balanced.json',dir),JSON.stringify({digest,summary,games},null,2)+'\n')
}
