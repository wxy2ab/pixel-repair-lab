// Read complete SEARCH maps only. Never pool a counterfactual best-of with
// the win rate of a player that had to choose before playing.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as early,source,eligible} from './mistvale-evolution-inlet-lance-panel.mjs'
import {root as march} from './mistvale-evolution-inlet-lance-run.mjs'
import {root as volley} from './mistvale-evolution-inlet-lance-window.mjs'
import {root as pincer} from './mistvale-evolution-inlet-lance-pincer-study.mjs'
import {root as defer} from './mistvale-evolution-inlet-lance-defer-study.mjs'
import {root as market} from './mistvale-evolution-inlet-lance-market-loop.mjs'
const eq=assert.deepEqual
function read(dir,visit){
  if(!existsSync(join(dir,'plan.json')))return 0
  const plan=get(dir,'plan')
  let chain=digest(plan),i=0
  for(;i<plan.order.length;i++){
    if(!existsSync(join(dir,'closed-'+i+'.json')))break
    const s=get(dir,'closed-'+i)
    eq([s.i,s.j,s.chain],[i,plan.order[i],chain])
    visit(s,plan)
    chain=digest(s)
  }
  return i
}
export function compare(maps){
  const rows=maps.flatMap(m=>m.rows)
  const n=f=>rows.filter(f).length
  const flips=[]
  for(const {j,rows} of maps)for(const {seat,b,y} of rows){
    eq([b.win,y.win],[b.winner===seat,y.winner===seat])
    if(b.win!==y.win)flips.push({map:j+468000,seat,from:b.winner,to:y.winner,rounds:[b.rounds,y.rounds]})
  }
  return {maps:maps.length,seats:rows.length,base:n(r=>r.b.win),wins:n(r=>r.y.win),
    gained:n(r=>!r.b.win&&r.y.win),lost:n(r=>r.b.win&&!r.y.win),
    timeouts:[n(r=>r.b.timeout),n(r=>r.y.timeout)],flips}
}
export function report(){
  const paths={stride:join(early('stride'),'leaders'),convoy:join(early('convoy'),'leaders'),
    bank:march('bank','leaders'),volley:volley('volley','leaders'),pincer,defer}
  const progress={},streams={}
  for(const [name,dir] of Object.entries(paths)){
    const acc=[]
    progress[name]=read(dir,(s,plan)=>{
      const src=source(s.j)
      if(['pincer','defer'].includes(name)){
        const q=get(paths.volley,'plan'),parent=get(paths.volley,'closed-'+q.order.indexOf(s.j))
        eq([plan.parent,s.witness],[digest(q),digest(parent)])
        for(const t of s.rows)eq(t.volley,parent.rows[t.seat].y)
      }else eq(src.stamp,s.stamp)
      if(!eligible(src.m,'leaders'))return eq(s.rows,[])
      eq(s.rows.map(r=>[r.seat,r.b]),src.rows.map(r=>[r.seat,r.b]))
      acc.push({j:s.j,rows:s.rows})
    })
    streams[name]=acc
  }
  function summary(later){
    const selected=streams.volley.filter(s=>(s.j>=35)===later)
    const output={}
    for(const [name,all] of Object.entries(streams)){
      const matched=all.filter(s=>selected.some(t=>t.j===s.j))
      const items=matched.flatMap(m=>m.rows)
      output[name]={...compare(matched),rerun:items.filter(t=>['pincer','defer'].includes(name)?t.issued:t.rerun!==false).length}
    }
    output.groups=[2,3,4].map(n=>({players:n,...compare(selected.filter(m=>m.rows.length===n))}))
    return output
  }
  let totals=null
  progress.market=read(market,s=>{
    eq(source(s.j).stamp,s.stamp)
    if(s.data){
      const d=join(market,'map-'+s.j)
      eq([s.data.key,s.data.rows,s.data.player,s.state],['ticket','rows','player','state'].map(k=>digest(get(d,k))))
    }
    totals=s.totals
  })
  return {progress,market:totals,historical:summary(false),later:summary(true)}
}
if(import.meta.main)console.log(JSON.stringify(report()))
