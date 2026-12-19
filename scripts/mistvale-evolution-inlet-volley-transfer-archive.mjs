// Check archived commands against both the event records and complete engine
// logs. A recorded suggestion on its own does not count as a changed action.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {isDeepStrictEqual as same} from 'node:util'
import {get,home,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {context,learn} from './mistvale-evolution-inlet-variety-learn.mjs'

export const source='26c495e7d3eb3b669667cf8a41d4102e0d7199bb8057afd90f9d691f5a9eab90'
const root=join(home,'prospect-gap',source)
const prior=join(home,'gap','3ec8cb971de9e601d9923b4edeb9798342faf038cbbcce3f99fe8f3628f17c02')
export const menu=['base','focus','relay','screen']
const seal='bc3fbb8c1df5709fd18d5f0fd5633957628b86ad8227ebe0355d961dea213486'
const stage=e=>e?.why??'fallback'
export function proof(one,seat,mode){
  const orders=one.orders[seat],events=one.observations,steps=new Map()
  const counts={rush:0,opening:0,finish:0,redirect:0,boost:0,focus:0}
  let last=-1,prior
  for(const e of orders){
    const {offset,action,round,why}=e
    assert.ok(offset>last&&Number.isSafeInteger(offset))
    last=offset
    assert.deepEqual(one.data.trace[offset],[seat,round,action])
    assert.ok(Object.hasOwn(counts,why))
    counts[why]++
    steps.set(offset,e)
    if(e.stage==='command/assault'){assert.equal(why,'rush');continue}
    assert.ok(round>=14)
    const {offset:j,value:q}=events[steps.size-counts.rush-1]
    assert.deepEqual([j,q.round,q.mode],[offset,round,mode])
    if(mode==='focus'){
      assert.deepEqual([e.stage,q.stage],['command/salvo','battery'])
      if(why==='boost')assert.deepEqual([action.kind,action.order],['order','charge'])
      else assert.deepEqual([why,action.kind,action.target,action.id],['focus','attack',q.target,q.shooters[0]])
    }else{
      assert.deepEqual([e.stage,q.stage,q.why,q.action,action.kind],['command/volley','volley',why,action,'attack'])
      if(why==='opening'){
        assert.equal(action.target,q.target)
        assert.notEqual(action.id,q.partner)
        assert.ok(q.kill>=.5&&q.kill<=1&&q.score>=8)
        assert.ok(Math.abs(q.left.reduce((n,[,p])=>n+p,0)-1)<1e-7)
        prior={offset,round,q}
      }else{
        assert.deepEqual([prior.offset+1,prior.round,prior.q.partner],[offset,round,action.id])
        assert.equal(why,action.target===prior.q.target?'finish':'redirect')
        if(why==='redirect')assert.equal(mode,'screen')
        prior=null
      }
    }
  }
  assert.equal(orders.length-counts.rush,events.length)
  return {steps,counts}
}
export function divergence(left,right,seat){
  const a=left.data.trace,b=right.data.trace
  let offset=0
  while(offset<a.length&&offset<b.length&&same(a[offset],b[offset]))offset++
  if(offset===a.length&&offset===b.length){
    assert.equal(left.data.hash,right.data.hash)
    return null
  }
  assert.notEqual(left.data.hash,right.data.hash)
  const [k,r,x]=a[offset],[j,s,y]=b[offset]
  assert.deepEqual([k,j,r],[seat,seat,s])
  const label=u=>stage(u.orders[seat].find(e=>e.offset===offset))
  const attack=x.kind==='attack'&&y.kind==='attack'
  const diff=!attack?'kind':x.target!==y.target?x.id===y.id?'target':'both':x.id!==y.id?'shooter':'weapon'
  return {offset,round:r,why:[label(left),label(right)],actions:[x,y],diff}
}
export function archive(visit){
  const spec=get(root,'plan'),summary=get(root,'summary'),history=[],out=[]
  assert.deepEqual([digest(spec),digest(summary),spec.parent,spec.split,spec.menu,spec.freeze,spec.jobs.length],
    ['7c9890e8a05c765bf80690c80717fe6d4dab7b5cd89202fa85fdc3f71f228598',seal,digest(get(prior,'plan')),'search',menu,13,26])
  const maps=spec.jobs.map(t=>t.map)
  assert.equal(new Set(maps.map(m=>m.terrain)).size,26)
  assert.equal(new Set(maps.map(m=>m.config.seed)).size,26)
  assert.deepEqual(maps.slice(0,13).map(m=>m.cell),maps.slice(13).map(m=>m.cell))
  let chain=digest(spec)
  for(const [n,{map:m,j}] of spec.jobs.entries()){
    const {i,players,cell}=m,d=join(root,''+i),raw=join(prior,''+i)
    assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
    const page=get(root,'map-'+(n+1)),p=get(d,'plan'),rows=get(d,'rows')
    const old=get(prior,'map-'+(j+1)),earlier=get(raw,'rows')
    assert.deepEqual([page.n,page.i,page.chain,page.key,page.hash,page.source],[n,i,chain,digest(p),digest(rows),digest(old)])
    assert.deepEqual([old.key,old.hash,old.i,old.j],[digest(get(raw,'plan')),digest(earlier),i,j])
    const model=learn(history.slice(0,13),context(m.config),menu)
    assert.deepEqual(p,{chain,map:m,model,n,j,split:'search'})
    assert.deepEqual(rows.map(r=>r.seat),m.seats)
    assert.equal(rows.length,players)
    const base=verified(raw,old.key,m,null,'base')
    for(const row of rows){
      const {seat,links,results}=row,before=earlier[seat]
      assert.deepEqual([row.i,row,links.base,results.base],[i,get(d,'seat-'+seat),base.link,before.results.base])
      const games={},counts={}
      for(const arm of menu){
        const {one,receipt,link}=arm==='base'?base:verified(d,page.key,m,seat,arm)
        const q=one.data
        assert.deepEqual([link,q.combat,q.terrain,q.repairs,receipt.n,receipt.hash,terminal(q,seat)],
          [links[arm],base.one.data.combat,m.terrain,[],q.trace.length,q.hash,results[arm]])
        games[arm]=one
        if(arm==='base')continue
        const checked=proof(one,seat,arm)
        counts[arm]=checked.counts
        assert.deepEqual(row.actions[arm],one.observations.map(e=>[e.offset,e.value.stage,e.value.why??null]))
      }
      const priorResults=Object.values(before.results)
      const oldWins=priorResults.filter(y=>y.win)
      const extra=[],better=[],seen=new Set(priorResults.map(y=>y.hash))
      for(const a of menu){
        const y=results[a]
        if(seen.has(y.hash))continue
        extra.push(a)
        if(y.win&&oldWins.every(b=>y.losses<=b.losses&&y.rounds<=b.rounds&&(y.losses<b.losses||y.rounds<b.rounds)))better.push(a)
        seen.add(y.hash)
      }
      assert.deepEqual(row.credit,{extra,better,rescued:!oldWins.length&&!!better.length,improved:!!oldWins.length&&!!better.length})
      const differences={}
      for(const [z,a] of menu.entries())for(const b of menu.slice(z+1))
        differences[a+'/'+b]=divergence(games[a],games[b],seat)
      const item={i,seat,players,cell,board:n>=13?2:1,model:model.order,results,credit:row.credit,counts,differences}
      visit?.(m,item,games)
      out.push(item)
    }
    chain=digest(page)
    history.push({i,x:model.x,results:rows.map(r=>r.results)})
  }
  assert.deepEqual([chain,out.length],[summary.chain,72])
  return out
}
