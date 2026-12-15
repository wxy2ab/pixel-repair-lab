// Replay the two earlier single-slot benchmarks with their original seats.
// These are historical regressions, never included in the new-map score.
import {M,dir} from './mistvale-v12b-runtime.mjs'
import {playLeague} from './mistvale-league.mjs'
import {rows,output,batch,src,sha} from './mistvale-parallel.mjs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const file=new URL(import.meta.url)
const archive=name=>new URL('../q-v12x/'+name,dir)
const one=r=>r.config.townLimits?.actions===1&&r.config.townLimits.trade===1
const earlier=JSON.parse(src(archive('previous.json'))).games.filter(one)
const prior=rows(archive('duel.jsonl')).filter(one)
assert.equal(earlier.length,20)
assert.equal(prior.length,24)
const jobs=[...earlier.map(({config,side:seat,winner})=>({config,seat,winner,series:'v12'})),
  ...prior.map(({config,seat,result})=>({config,seat,winner:result.winner,series:'v12x'}))]
const id=sha(JSON.stringify([M.v12LeagueModel,jobs]))
function play({config,seat,winner,series}){
  const hash=createHash('sha256')
  const players=[s=>M.v12bTurn(s),s=>M.v11Turn(s)]
  if(seat)players.reverse()
  const result=playLeague(config,players,null,(s,j,a)=>hash.update(JSON.stringify([j,s.round,a])+'\n'))
  return {series,config,seat,previous:winner,result,actionsSHA256:hash.digest('hex')}
}
const records=await batch(file,id,jobs,play,process.argv[2])
if(records){
  const score=set=>({wins:set.filter(r=>r===true).length,draws:set.filter(r=>r===null).length,
    losses:set.filter(r=>r===false).length})
  function report(label){
    const data=records.filter(r=>!label||r.series===label)
    return {
      v12x:score(data.map(r=>r.previous===null?null:r.previous===r.seat)),
      v12b:score(data.map(r=>r.result.winner===null?null:r.result.winner===r.seat))
    }
  }
  const stats={first:report('v12'),second:report('v12x'),combined:report()}
  console.log(stats)
  output(new URL('historical.json',dir),JSON.stringify({id,...stats,records},null,2)+'\n')
}
