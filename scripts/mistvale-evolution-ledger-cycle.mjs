import {join} from 'node:path'
import assert from 'node:assert/strict'
import {isMainThread} from 'node:worker_threads'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {home,book as games} from './mistvale-evolution-ledger-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {portable,ranking,update} from './mistvale-evolution-ledger-learn.mjs'
import {select} from './mistvale-evolution-ledger-policy.mjs'
import {names} from './mistvale-evolution-ledger-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const revision=version([import.meta.url,...['ledger-games','ledger-learn','ledger-policy','ledger-play',
  'pivot-learn','sequence-learn','campaign-stats'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function predict(net,group){
  const player=portable(net)
  return group.rows.map(t=>{
    const {i,index,seat,players,results,point,terrain}=t
    const p=point?.proposal,choice=select(player,p)
    const order=from=>ranking(net,p,from,results[from])
    const first=order('base'),next=choice==='base'?first:order(choice)
    return {i,index,seat,players,terrain,choice,first,next,results:{...results,learned:results[choice]}}
  })
}
export function cycle(end,verify=false){
  assert.ok(Number.isSafeInteger(end)&&end>=33)
  let net={},last
  const records=[]
  for(let n=33;n<=end;n++){
    const group=games(n),plan={revision,n,key:group.key,hash:group.summary.hash,parent:last?.key??null,before:digest(net)}
    const key=digest(plan),dir=join(home,'cycle',key)
    const rows=predict(net,group)
    net=update(net,group.rows)
    const player=portable(net)
    const summary={key,hash:digest(rows),model:digest(net),player:digest(player),
      play:report(rows,['base','learned']),weights:Object.fromEntries(names.map(k=>[k,net['live/'+k]?.n??0]))}
    for(const [k,v] of Object.entries({plan,rows,model:net,player,summary}))write(dir,k,v,verify)
    last={key,dir,rows,model:net,player,summary}
    records.push(last)
  }
  return {...last,records}
}
export function book(n){return cycle(n,true)}
if(isMainThread&&import.meta.main){
  const {key,summary}=cycle(Number(process.argv[2]),process.argv.includes('--verify'))
  console.log(JSON.stringify({key,weights:summary.weights,play:summary.play.all.arms}))
}
