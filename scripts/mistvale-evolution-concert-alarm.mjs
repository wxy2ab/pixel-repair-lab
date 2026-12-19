// Retrospective only. Include the opponent's orders ONLY in diagnostics
// and in the offline choice of a restart turn. Never hand them to a player.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,baseline,design} from './mistvale-evolution-pivot-source.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {catalog} from './mistvale-evolution-concert-rescue.mjs'
import {home} from './mistvale-evolution-concert-games.mjs'

export function windows(trace,seat,lord){
  const rows=[]
  let current,side,round,orders=[]
  for(const [k,r,a] of trace){
    if(k!==side||r!==round){side=k;round=r;orders=[]}
    if(seat===k){
      if(a.kind==='end'){
        const acted=orders.some(t=>t.id===lord&&['move','attack','skill'].includes(t.kind))
        current={round:r,acted,attacks:[]}
        rows.push(current)
      }
    }else if(current&&a.kind==='attack'&&a.target===lord){
      const uses=item=>orders.filter(t=>t.kind==='use'&&t.item===item)
      current.attacks.push({seat:k,round:r,id:a.id,dew:uses('elixir').filter(t=>t.id===a.id).length,
        wind:uses('tailwind').length,moves:orders.filter(t=>t.kind==='move'&&t.id===a.id).length})
    }
    orders.push(a)
  }
  return rows
}
export function describe(w){
  const list=w.attacks
  const several=k=>list.some(t=>t[k]>=2)
  return {targeted:!!list.length,multiple:list.length>=2,idle:!w.acted,group:new Set(list.map(t=>t.id)).size>=2,
    different:new Set(list.map(t=>t.seat)).size>1,dew:several('dew'),wind:several('wind'),
    burst:several('dew')||several('wind'),mobile:several('moves')}
}
export function timeline(rows){
  const split={}
  for(const t of rows){
    const w=t.windows.at(-1)
    for(const k of ['all',t.baseline.win?'won':'failed',t.solved?'covered':'missing',
      'players'+t.players,'town'+t.town]){
      const x=split[k]??={n:0,wins:0,timeouts:0}
      x.n++
      x.wins+=+t.baseline.win
      x.timeouts+=+t.baseline.timeout
      for(const [key,v] of Object.entries(describe(w)))x[key]=(x[key]??0)+Number(v)
    }
  }
  return split
}
export function setup(){
  const from=join(home,'../adapt/catalog',catalog)
  const original=get(from,'rows'),hash=digest(original)
  assert.equal(hash,get(from,'summary').hash)
  assert.equal(digest(get(from,'plan')),catalog)
  const source=Array.from({length:10},(_,n)=>design(n+33))
  const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-evolution-council-games.mjs',
    'mistvale-evolution-pivot-source.mjs'])
  const plan={revision,catalog,hash,keys:source.map(t=>t.key)}
  const key=digest(plan),dir=join(home,'alarm',key)
  return {original,source,plan,key,dir}
}
export function book(){
  const {plan,key,dir}=setup(),summary=get(dir,'summary'),rows=get(dir,'rows')
  assert.equal(summary.key,key)
  assert.deepEqual(plan,get(dir,'plan'))
  assert.equal(digest(rows),summary.hash)
  return {key,rows,summary}
}
export function run(verify=false){
  const {original,source,plan,key,dir}=setup(),fetch=input()
  const rows=source.flatMap(b=>b.tasks.map(t=>{
    const {i,seat,index,players,terrain}=t
    const saved=original.find(r=>r.i===i&&r.seat===seat)
    assert.deepEqual([saved.terrain,saved.baseline],[t.terrain,t.source])
    const src=fetch(t),old=baseline(t,src).data
    const {config}=src.proof.row,g=open(config)
    try{
      const lord=g.s.units.find(u=>u.side===seat&&u.type==='leader')
      const series=windows(old.trace,seat,lord.id)
      assert.ok(series.length)
      return {i,seat,index,players,terrain,baseline:t.source,solved:!!saved.wins.length,
        town:config.townLimits?.actions??0,windows:series}
    }finally{g.dispose()}
  }))
  assert.equal(rows.length,540)
  const summary={key,hash:digest(rows),counts:timeline(rows)}
  for(const [k,value] of Object.entries({plan,rows,summary}))write(dir,k,value,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)run(process.argv.includes('--verify'))
