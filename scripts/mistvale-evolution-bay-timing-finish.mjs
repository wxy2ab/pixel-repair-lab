// Fourth treatment runs against the exact same assignments even if a seat
// already has a winner in the first panel. Only new command hashes count.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'
import {aggregate} from './mistvale-evolution-bay-timing-observe.mjs'
import {home,id} from './mistvale-evolution-bay-timing-games.mjs'
import {book as defence} from './mistvale-evolution-bay-timing-defend.mjs'
import {book as first,run as append} from './mistvale-evolution-bay-timing-archive.mjs'

const revision=version([import.meta.url,...['bay-timing-archive','bay-timing-defend','bay-timing-refuge',
  'bay-timing-observe'].map(k=>'mistvale-evolution-'+k+'.mjs')])
function setup(){
  const main=first(),db=defence()
  assert.deepEqual(db.rows.map(id),main.db.rows.map(id))
  assert.equal(main.db.key,db.plan.source)
  const plan={revision,previous:main.key,records:digest(main.summary),source:db.key,
    study:digest(db.summary),control:main.plan.control}
  const key=digest(plan),dir=join(home,'archive',key)
  return {dir,key,plan,db,base:main.dir,last:main.last,s:main.summary,main}
}
export function book(){
  const {dir,key,plan,main,db}=setup()
  const [summary,games,rows,pending,comparisons]=['summary','games','rows','pending','comparisons'].map(k=>get(dir,k))
  assert.deepEqual(get(dir,'plan'),plan)
  assert.deepEqual([summary.key,summary.hash,summary.games,summary.pending,summary.comparisons],
    [key,digest(rows),digest(games),digest(pending),digest(comparisons)])
  assert.deepEqual(pending,rows.filter(t=>!t.wins.length).map(id))
  assert.deepEqual(summary.all,totals(rows))
  assert.deepEqual(summary.timing,aggregate(comparisons))
  assert.equal(main.summary.count+26,summary.count)
  assert.equal(main.summary.all.attempts+26,summary.all.attempts)
  assert.deepEqual(main.db.rows.map(id),comparisons.map(id))
  const panel=[...main.comparisons,...comparisons]
  assert.equal(panel.length,104)
  return {dir,key,plan,summary,games,rows,pending,comparisons,panel,main,db}
}
export function run(verify=false){
  append(verify,setup())
  return book()
}
if(import.meta.main)run(process.argv.includes('--verify'))
