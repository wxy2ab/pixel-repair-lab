// Both catalogs contain the original training games. Merge only the
// extra branches from the second, counting each distinct command hash once.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-adapt-stats.mjs'
const revision=version([import.meta.url,'mistvale-evolution-crossfire-index.mjs',
  'mistvale-evolution-pivot-elite.mjs','mistvale-evolution-fork-play.mjs'])

export function run(prior,extra,verify=false){
  for(const k of [prior,extra])assert.match(k,/^[a-f0-9]{64}$/)
  const from=join(home,'../sequence/bank',prior),second=join(home,'comparison',extra)
  const old=get(from,'rows'),changes=get(second,'seats')
  assert.equal(digest(get(from,'plan')),prior)
  assert.equal(digest(get(second,'plan')),extra)
  assert.equal(digest(old),get(from,'summary').hash)
  assert.equal(digest(changes),get(second,'summary').scores)
  const {merged,added}=add(old,changes)
  const plan={revision,prior,extra},key=digest(plan),dir=join(home,'catalog',key)
  const csv=['batch,map,seat,players,route,rounds,losses,pareto,fastest,safest,trace_hash,file']
  for(const t of merged){
    const seen=new Set()
    for(const {arm,score:s,witnessed:w} of t.wins){
      const {request,game,link}=packed(join(root,w.path))
      assert.equal(link,w.link)
      assert.equal(link,digest([request,game]))
      assert.equal(game.data.terrain,t.terrain)
      assert.deepEqual(terminal(game.data,t.seat),s)
      assert.ok(s.win&&!s.timeout&&!seen.has(s.hash))
      seen.add(s.hash)
      csv.push([t.index,t.i,t.seat,t.players,arm,s.rounds,s.losses,+t.front.includes(arm),
        +(arm===t.fastest),+(arm===t.safest),s.hash,w.path].join(','))
    }
  }
  const content=csv.join('\r\n')+'\r\n',file=join(dir,'wins.csv')
  const summary={key,hash:digest(merged),csv:digest(content),...totals(merged),added}
  assert.equal(summary.won,totals(old).won+added.length)
  write(dir,'plan',plan,verify)
  write(dir,'rows',merged,verify)
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),content)
  else writeFileSync(file,content,{flag:'wx'})
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
  return summary
}
if(import.meta.main)run(process.argv[2],process.argv[3],process.argv.includes('--verify'))
