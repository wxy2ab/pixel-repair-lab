// The records of whole pages of maps, one JSON line per page. No game is played.
//   node scripts/mistvale-rl-league-cast-maps.mjs 935 936
//
// The bank of the archive makes its pages with the same sampler. But before it
// registers a new one it compares the files of the web game with those of an
// old version, so it can register none after a release. Round 8 takes the
// records from here, and its driver looks for maps that were used before.
import assert from 'node:assert/strict'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'

for(const page of process.argv.slice(2).map(Number)){
  assert.ok(Number.isSafeInteger(page)&&page>=0&&page<1000,'Invalid page')
  const index=13000+page,boards=trainingBoards(index,{worker:true})
  const maps=Array.from({length:36},(_,k)=>{
    const i=36*index+k,players=2+k%3,{row:{config,terrain}}=boards.load({i,players,seat:0})
    return {i,index,players,seats:config.races.map((_,seat)=>seat),config,terrain}
  })
  console.log(JSON.stringify(maps))
}
