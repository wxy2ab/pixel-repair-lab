// Shared ruleset for all players (including V11 and ordinary autoplay).
// Older Node training snapshots omit this file so their original match
// logs can still be replayed. No unit IDs, HP or movement limits change.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const rank=branch=>M.baseRank({type:'reefbow',branch,side:0})
  for(let i=0;i<3;i++)rank(i).cost=15
  rank(0).attacks[0].damage=8
  rank(0).physicalDefense=5
  rank(1).attacks[0].reach=rank(1).reach=4
})()
