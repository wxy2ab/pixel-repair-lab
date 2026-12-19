import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {example,attempt,older,extra} from './mistvale-evolution-harbor-optimize.mjs'
import {read} from './mistvale-evolution-harbor-signals.mjs'
import {home,id} from './mistvale-evolution-harbor-games.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const revision=version([import.meta.url,...['harbor-optimize','toll-learn','campaign-stats'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export function study(games,events){
  const lookup=new Map(events.map(t=>[id(t),t]))
  const data=games.map(g=>example(g,lookup.get(id(g))))
  const complete=[...older,...extra]
  const arms={fixed:[older,'fixed'],history:[older,'past'],extended:[complete,'past'],
    grouped:[complete,'grouped'],context:[complete,'context']}
  const summary={},rows=[]
  for(const [i,g] of games.entries()){
    if(g.index===33)continue
    const prev=data.filter(t=>t.x.index<g.index),current=data[i]
    const log={}
    for(const [name,[menu,mode]] of Object.entries(arms))
      log[name]=attempt(prev,current,menu,mode,2)
    rows.push({index:g.index,i:g.i,seat:g.seat,players:g.players,won:g.original.win,town:g.town,log})
  }
  for(const [label,ts] of Object.entries({all:rows,open:rows.filter(t=>!t.town),limited:rows.filter(t=>t.town)})){
    const count=t=>Object.fromEntries(Object.keys(arms).map(k=>{
      const n=t.map(s=>s.log[k]),success=n.filter(l=>l.success).length
      return [k,{n:n.length,success,first:n.filter(l=>l.success&&l.path.length===1).length,
        attempts:n.reduce((v,l)=>v+l.path.length,0),actions:n.reduce((v,l)=>v+l.actions,0)}]
    }))
    const changes=ts.map(t=>({...t,results:Object.fromEntries(Object.entries(t.log).map(([arm,a])=>
      [arm,{win:a.success,hash:digest(a.path),timeout:false}]))}))
    summary[label]={counts:count(ts),rescue:count(ts.filter(t=>!t.won)),improve:count(ts.filter(t=>t.won)),
      paired:report(changes,Object.keys(arms)).all.pairs}
  }
  assert.equal(data.length,540)
  assert.equal(rows.length,486)
  return {data,rows,summary}
}
export function run(source,verify=false){
  assert.match(source,/^[a-f0-9]{64}$/)
  const archive=join(home,'archive',source),games=get(archive,'games'),event=read('base')
  assert.equal(digest(games),get(archive,'summary').games)
  const plan={source,revision,games:digest(games),events:event.key,labels:event.summary.hash}
  const key=digest(plan),dir=join(home,'study',key)
  const {data,rows,summary:results}=study(games,event.rows)
  const summary={key,rows:digest(rows),data:digest(data),results}
  for(const [k,v] of Object.entries({plan,rows,data,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,counts:results.all.counts,rescue:results.all.rescue}))
}
if(import.meta.main)run(process.argv[2],process.argv.includes('--verify'))
