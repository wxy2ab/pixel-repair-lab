import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {book} from './mistvale-evolution-ledger-games.mjs'
import {home,id} from './mistvale-evolution-toll-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
const revision=version([import.meta.url,'mistvale-evolution-ledger-games.mjs','mistvale-evolution-ledger-play.mjs'])
function score(group,k){
  const xs=group.filter(t=>t.actions[k])
  const count=f=>xs.filter(f).length
  return {n:xs.length,base:count(t=>t.base.win),wins:count(t=>t.actions[k].win),
    gain:count(t=>!t.base.win&&t.actions[k].win),loss:count(t=>t.base.win&&!t.actions[k].win),
    changed:count(t=>t.base.hash!==t.actions[k].hash)}
}
export function run(verify=false){
  const experiments=Array.from({length:10},(_,j)=>book(j+33))
  const plan={revision,sources:experiments.map(t=>[t.key,t.summary.hash]),
    conditions:'First eligible purchase. Previous 25 gold split, >=1 front, >=1 healer and >=2 ranged before spending.'}
  const key=digest(plan),dir=join(home,'composition',key)
  write(dir,'plan',plan,verify)
  const rows=[]
  for(const g of experiments)for(const t of g.rows){
    if(!t.point)continue
    const p=t.point.proposal.board
    const rich=p.gold>=25,combined=p.guards>0&&p.healers>0&&p.ranged>=2
    const actions=Object.fromEntries(Object.keys(t.trials).map(k=>[k,t.results[k]]))
    rows.push({id:id(t),players:t.players,terrain:t.terrain,rich,combined,p,base:t.results.base,actions})
  }
  assert.equal(rows.length,490)
  const report=xs=>Object.fromEntries(['save','draft','supply'].map(k=>[k,score(xs,k)]))
  const matrix=[]
  for(const players of [2,3,4])for(const rich of [true,false])for(const combined of [true,false]){
    const g=rows.filter(t=>t.players===players&&t.rich===rich&&t.combined===combined)
    matrix.push({players,rich,combined,...report(g)})
  }
  const summary={key,hash:digest(rows),all:report(rows),matrix}
  for(const [k,v] of Object.entries({summary,rows}))write(dir,k,v,verify)
  console.log(key)
  for(const a of matrix.filter(t=>t.players>2)){
    console.log(a.players,+a.rich,+a.combined,...['save','draft'].map(k=>[a[k].n,a[k].base,a[k].wins,a[k].gain,a[k].loss]))
  }
}
if(import.meta.main)run(process.argv.includes('--verify'))
