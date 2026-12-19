// Consolidate signed winning continuations, keeping one record per
// command stream and recomputing the frontier after every new search.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-crossfire-source.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'

const revision=version([import.meta.url,...['crossfire-index','crossfire-replan','pivot-elite','fork-play']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
function load(group,key){
  assert.match(key,/^[a-f0-9]{64}$/)
  const dir=join(home,group,key)
  const rows=get(dir,'rows'),s=get(dir,'summary')
  assert.equal(key,digest(get(dir,'plan')))
  assert.equal(key,s.key)
  assert.equal(s.hash,digest(rows))
  return rows
}
export function run(index,replan,verify=false){
  const initial=load('index',index),trials=load('replan',replan)
  const {merged:rows,added}=add(initial,trials)
  const plan={revision,index,replan,hash:digest([initial,trials])}
  const key=digest(plan),dir=join(home,'catalog',key)
  write(dir,'plan',plan,verify)
  const table=['batch,map,seat,players,route,rounds,losses,pareto,fastest,safest,trace_hash,file']
  for(const t of rows){
    for(const {arm,score:s,witnessed:w} of t.wins){
      const {request,game,link}=packed(join(root,w.path))
      assert.equal(link,w.link)
      assert.equal(link,digest([request,game]))
      assert.equal(game.data.terrain,t.terrain)
      assert.deepEqual(terminal(game.data,t.seat),s)
      assert.ok(s.win&&!s.timeout)
      table.push([t.index,t.i,t.seat,t.players,arm,s.rounds,s.losses,+t.front.includes(arm),
        +(arm===t.fastest),+(arm===t.safest),s.hash,w.path].join(','))
    }
  }
  const csv=table.join('\r\n')+'\r\n',file=join(dir,'wins.csv')
  const summary={key,hash:digest(rows),csv:digest(csv),added,...totals(rows),
    players:[2,3,4].map(players=>({players,...totals(rows.filter(t=>t.players===players))}))}
  assert.equal(summary.won,totals(initial).won+added.length)
  write(dir,'rows',rows,verify)
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),csv)
  else writeFileSync(file,csv,{flag:'wx'})
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)run(process.argv[2],process.argv[3],process.argv.includes('--verify'))
