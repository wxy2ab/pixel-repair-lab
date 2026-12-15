// Recompute a single saved game and optionally print every issued order.
// node scripts/replay-mistvale-v12b.mjs SEED SEAT [PLAN] [--trace]
// SEAT is one-based, as in the offline report. PLAN is required for training.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {M,dir} from './mistvale-v12b-runtime.mjs'
import {labels} from './mistvale-v12b-maps.mjs'
import {rows,sha,src} from './mistvale-parallel.mjs'

const args=process.argv.slice(2)
const [id,pos,plan]=args.filter(arg=>arg!=='--trace')
const seed=Number(id),seat=Number(pos)-1
const matches=[]
for(const label of labels){
  const split=plan?'train':'test'
  for(const row of rows(new URL(label+'-'+split+'.jsonl',dir))){
    if(seed===row.config.seed&&seat===row.seat&&(!plan||plan===row.plan))matches.push({label,row})
  }
}
if(!plan&&seed>=120000000){
  const panel=JSON.parse(src(new URL('balanced.json',dir)))
  for(const row of panel.games)if(seed===row.config.seed&&seat===row.seat)matches.push({label:'duel',row})
}
assert.equal(matches.length,1,'Specify a saved seed and one-based seat. Supply the plan name only for a training replay.')
const [{label,row}]=matches,{config}=row
const play=label==='duel'?(await import('./mistvale-league.mjs')).playLeague:
  (await import('./mistvale-free-for-all.mjs')).playFFA
const hash=createHash('sha256')
const n=config.sides??2
const turns=Array(n).fill(0)
let openingHash
const players=turns.map((_,j)=>s=>{
  turns[j]++
  if(j!==seat)return M.v11Turn(s)
  const t=plan?M.v12LeagueOption(s,label,M.v12LeagueNames[label].indexOf(plan)):M.v12bTurn(s)
  assert.equal(t.plan.name,row.plan)
  if(row.x)assert.deepEqual(M.v12LeagueInputs(s),row.x)
  return t
})
const result=play(config,players,s=>{
  openingHash??=sha(JSON.stringify([M.mapOf(s),s.units,s.gold,s.eco]))
},(s,j,a)=>{
  hash.update(JSON.stringify([j,s.round,a])+'\n')
  const limits=M.townLimits(s),usage=M.townCounts(s)
  for(const k of ['actions','trade'])assert.ok(!limits[k]||usage[k]<=limits[k])
  if(args.includes('--trace'))console.log(JSON.stringify({round:s.round,seat:j+1,usage,action:a}))
})
assert.equal(openingHash,row.openingHash)
assert.equal(hash.digest('hex'),row.actionsSHA256)
if(row.turns)assert.deepEqual(turns,row.turns)
assert.deepEqual(result,row.result)
console.log(JSON.stringify({verified:true,seed,seat:seat+1,winner:result.winner===null?null:result.winner+1,
  rounds:result.rounds,actionsSHA256:row.actionsSHA256}))
