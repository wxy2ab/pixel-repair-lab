// Predict the whole panel before updating either the public policy or the retry model.
import {join} from 'node:path'
import {isMainThread} from 'node:worker_threads'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {book as games,home} from './mistvale-evolution-truce-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {order,select,train,portable,modes} from './mistvale-evolution-truce-learn.mjs'
import {better} from './mistvale-evolution-sequence-learn.mjs'
const revision=version([import.meta.url,...['truce-learn','truce-games','campaign-stats','pivot-learn',
  'sequence-learn','reactive-fit'].map(k=>'mistvale-evolution-'+k+'.mjs')])

export function forecast(model,g){
  const player=portable(model)
  return g.rows.map(t=>{
    const {i,seat,index,terrain,players,point,results}=t
    const p=point?.proposal, choice=p?select(player,p):'base'
    const retry=k=>p?order(model,p,k,results[k]):[]
    return {i,seat,index,terrain,players,n:g.plan.n,choice,
      first:retry('base'),next:retry(choice),results:{...results,learned:results[choice]}}
  })
}
// A measured retry costs all its replayed commands, even for identical
// completions. Never swap out an incumbent for a non-improvement.
export function retries(rows){
  const methods={
    shield:t=>['base','shield'],wait:t=>['base','wait'],
    ranked:t=>['base',t.first[0]?.name],joint:t=>[t.choice,t.next[0]?.name]
  }
  return Object.fromEntries(Object.entries(methods).map(([k,pick])=>{
    const s={seats:rows.length,start:0,trials:0,actions:0,identical:0,recovered:0,refined:0,wins:0}
    for(const t of rows){
      const [a,b]=pick(t),old=t.results[a]
      s.start+=+old.win
      if(!t.first.length)continue
      const next=t.results[b]
      s.trials++
      s.actions+=next.actions
      s.identical+=Number(old.hash===next.hash)
      if(better(old,next))s[old.win?'refined':'recovered']++
    }
    s.wins=s.start+s.recovered
    return [k,s]
  }))
}
export function cycle(n,verify=false){
  if(!Number.isSafeInteger(n)||n<33)throw Error('Expected batch >=33')
  let model={},last
  for(let i=33;i<=n;i++){
    const g=games(i)
    const plan={revision,n:i,source:g.key,hash:g.summary.hash,before:digest(model),parent:last?.key??null}
    const key=digest(plan),dir=join(home,'cycle',key)
    const rows=forecast(model,g)
    model=train(model,g.rows)
    const player=portable(model)
    const summary={key,hash:digest(rows),model:digest(model),player:digest(player),
      play:report(rows,[...modes,'learned']),search:retries(rows)}
    for(const [k,data] of Object.entries({plan,rows,model,player,summary}))write(dir,k,data,verify)
    last={key,dir,rows,plan,summary,model,player}
  }
  return last
}
export function book(n){return cycle(n,true)}
if(isMainThread&&import.meta.main){
  const {key,summary}=cycle(Number(process.argv[2]),process.argv.includes('--verify'))
  console.log(JSON.stringify({key,play:summary.play.all.arms,search:summary.search}))
}
