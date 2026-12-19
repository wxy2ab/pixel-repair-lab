// Retrospective only. Align each real fatal turn to the last public end
// command. Opponent inventories and subsequent commands never reach play.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest,save,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import * as data from './mistvale-evolution-inlet-lance-osprey-data.mjs'
import * as scan from './mistvale-evolution-inlet-lance-osprey-scan.mjs'
import * as school from './mistvale-evolution-inlet-lance-osprey-school.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-review.mjs')].sort())
export const root=join(home,'lance-osprey-review',revision)
export function inspect(t,trace,n){
  const {k,r,i,id}=t
  eq(trace[i].slice(0,2),[k,r])
  eq(trace[i][2].kind,'end')
  let start=i
  while(start&&trace[start-1][0]===k&&trace[start-1][1]===r)start--
  const own=trace.slice(start,i).map(x=>x[2]).filter(a=>a.id===id).map(a=>a.kind)
  const enemy=[]
  for(let j=i+1;j<trace.length;j++){
    const [seat,round,a]=trace[j]
    if(round*n+seat>=(r+1)*n+k)break
    if(a.kind==='attack'&&a.target===id){
      const preceding=trace.slice(i+1,j).filter(([s,q])=>s===seat&&q===round).map(z=>z[2])
      const count=(kind,item)=>preceding.filter(b=>b.kind===kind&&(b.item===item||b.order===item)).length
      enemy.push({seat,id:a.id,round,moves:preceding.filter(b=>b.kind==='move'&&b.id===a.id).length,
        wind:count('use','tailwind'),elixir:count('use','elixir'),march:count('order','march'),
        repeat:count('use','hourglass')+count('use','skyhorn')})
    }
  }
  return {own,enemy}
}
export function summarize(list){
  const n=f=>list.filter(f).length
  const choices=f=>n(t=>t.enemy.some(f))
  return {lost:list.length,missing:n(t=>!t.offered),endOffer:n(t=>t.onTime),
    attack:n(t=>t.enemy.length),early:n(t=>t.r<=10),wind:choices(a=>a.wind>0),
    elixir:choices(a=>a.elixir>0),repeat:choices(a=>a.repeat>0),march:choices(a=>a.march>0),
    chain:choices(a=>a.moves>=2),rush:choices(a=>a.moves>=3),several:n(t=>new Set(t.enemy.map(e=>e.id)).size>1),
    free:n(t=>t.free),leaderAttack:n(t=>t.own.includes('attack')),skill:n(t=>t.own.includes('skill')),
    fog:n(t=>t.fog),endedAsWin:n(t=>t.won)}
}
export function run(mode,n){
  const {from,limit}=school.plan,verify=mode==='verify'
  assert.ok((verify||mode==='run')&&Number.isInteger(n)&&n>from&&n<=limit&&scan.sealed(n-1))
  let top=digest(scan.plan),up=digest(data.plan),total=0,seats=0
  const rows=[],wins=[0,0,0],targets=[0,0,0],ceil=[0,0,0],offered=[0,0,0],tests=[]
  for(let j=0;j<n;j++){
    const a=data.load(j,up);up=a.next
    if(j<from)continue
    const entry=get(scan.root,'closed-'+j),src=source(j),{m}=src,d=control(src).data
    eq([entry.chain,entry.j,entry.stamp,a.t.stamp,a.t.trace],[top,j,src.stamp,src.stamp,d.hash])
    top=digest(entry)
    const part=m.players-2
    for(const {seat,b} of src.rows){
      seats++;targets[part]++;wins[part]+=+b.win;offered[part]+=+!!entry.seats[seat].initiative
      ceil[part]+=+(b.win||!!entry.seats[seat].initiative)
    }
    total+=a.rows.length
    for(const t of a.rows){
      if(!t.y[1])continue
      const {k,r,i,x,free}=t,{own,enemy}=inspect(t,d.trace,m.players)
      eq(+!!enemy.length,t.y[0])
      const first=entry.seats[k].initiative
      rows.push({j,k,r,i,free,own,enemy,won:src.rows[k].b.win,offered:!!first,onTime:first?.round===r,
        fog:x[18],gap:x[14],ring:x[13],geometry:x[1],shooters:x[8],load:x[7],type:m.config.victory})
    }
    if((j+1)%school.plan.step===0)tests.push(get(school.root,'through-'+(j+1)).test)
  }
  const report={revision,from,n,top,up,total,seats,targets,wins,offered,ceil,tests,
    all:summarize(rows),far:summarize(rows.filter(t=>!t.geometry)),
    near:summarize(rows.filter(t=>t.geometry)),missing:summarize(rows.filter(t=>!t.offered)),
    late:summarize(rows.filter(t=>t.geometry&&!t.offered&&!t.free)),rows}
  save(root,'through-'+n,report,verify)
  const {tests:_,rows:__,...out}=report
  console.log(root,JSON.stringify(out))
  return report
}
if(import.meta.main)run(process.argv[2]?.slice(2),Number(process.argv[3]??96))
