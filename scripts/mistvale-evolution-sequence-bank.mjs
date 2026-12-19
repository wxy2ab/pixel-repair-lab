// Immutable superset of the previous catalog. Include only sealed rotations
// and audit the compressed command stream behind each winner before indexing.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {totals,dominates} from './mistvale-evolution-pivot-elite.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home as old} from './mistvale-evolution-crossfire-source.mjs'
import {book as first} from './mistvale-evolution-crossfire-games.mjs'
import {book as delayed} from './mistvale-evolution-crossfire-late.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {home} from './mistvale-evolution-sequence-source.mjs'
import {book} from './mistvale-evolution-sequence-games.mjs'
const revision=version([import.meta.url,...['sequence-games','crossfire-index','crossfire-games',
  'crossfire-late','pivot-elite','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const catalog='717ac6439e8991ee231809415e6e1f62b555e2c590477cec44fc23114d4dcdd0'
export function run(end,contact,verify=false){
  assert.ok(Number.isInteger(end)&&end>=33&&end<=42)
  assert.ok(Number.isInteger(contact)&&contact>=37&&contact<=42)
  const base=join(old,'catalog',catalog)
  assert.equal(digest(get(base,'plan')),catalog)
  const initial=get(base,'rows')
  assert.equal(get(base,'summary').hash,digest(initial))
  const changes=[]
  let rows=initial
  for(const [mode,load,start,last] of [['first',first,38,contact],['wait',delayed,38,contact],['sequence',book,33,end]]){
    for(let n=start;n<=last;n++){
      const db=load(n)
      assert.equal(db.rows.length,54)
      const {merged,added}=add(rows,db.rows)
      const improved=merged.flatMap((t,j)=>rows[j].wins.length&&t.wins.some(w=>
        rows[j].wins.every(u=>dominates(w.score,u.score)))?[t.i+'/'+t.seat]:[])
      const prev=totals(rows),after=totals(merged)
      assert.equal(after.won,prev.won+added.length)
      changes.push({mode,n,key:db.key,hash:db.summary.hash,added,improved,
        more:after.witnesses-prev.witnesses,won:after.won})
      rows=merged
    }
  }
  const plan={revision,catalog,end,contact,changes},key=digest(plan),dir=join(home,'bank',key)
  write(dir,'plan',plan,verify)
  const table=['batch,map,seat,players,route,rounds,losses,pareto,fastest,safest,trace_hash,file']
  for(const t of rows){
    const hashes=new Set()
    for(const {arm,score:s,witnessed:w} of t.wins){
      const {request,game,link}=packed(join(root,w.path))
      assert.equal(link,w.link)
      assert.equal(link,digest([request,game]))
      assert.equal(game.data.terrain,t.terrain)
      assert.deepEqual(terminal(game.data,t.seat),s)
      assert.ok(s.win&&!s.timeout&&!hashes.has(s.hash))
      hashes.add(s.hash)
      table.push([t.index,t.i,t.seat,t.players,arm,s.rounds,s.losses,+t.front.includes(arm),
        +(arm===t.fastest),+(arm===t.safest),s.hash,w.path].join(','))
    }
  }
  const csv=table.join('\r\n')+'\r\n',file=join(dir,'wins.csv')
  const summary={key,hash:digest(rows),csv:digest(csv),...totals(rows),changes,
    players:[2,3,4].map(players=>({players,...totals(rows.filter(t=>t.players===players))}))}
  write(dir,'rows',rows,verify)
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),csv)
  else writeFileSync(file,csv,{flag:'wx'})
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
  return summary
}
if(import.meta.main)run(Number(process.argv[2]),Number(process.argv[3]),process.argv.includes('--verify'))
