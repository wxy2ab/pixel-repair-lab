// Retrospective only, using saved commands. No calls to an AI, match,
// act or locate. "Back" means same recruit type or same hero, not tile.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {book,validate,continuation} from './mistvale-evolution-ledger-games.mjs'
import {names} from './mistvale-evolution-ledger-play.mjs'
import {baseline} from './mistvale-evolution-pivot-source.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const home=join(root,'training/mistvale/evolution/ledger-orders')
const revision=version([import.meta.url,...['ledger-games','ledger-play','council-games','pivot-source',
  'fork-play','campaign-stats','rescue'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const purchase=a=>a.kind==='hireHero'||a.kind==='recruit'
const product=a=>a.kind==='hireHero'?a.hero:a.type
const item=a=>a.op??a.kind
const orders=new Set(['economy','hireHero','recruit','equip','use','promote','bond','talent','levelHero'])
const indexBy=(list,f,fn)=>Object.fromEntries(Array.from(Map.groupBy(list,f),([k,g])=>[k,fn(g)]))
const sum=(list,fn)=>list.reduce((s,x)=>s+Number(fn(x)),0)

// Include the decision itself, but no order preceding it. A missing
// own next turn is never confused with an observed turn with no buys.
export function windowOf(trace,seat,point){
  const {offset,round,proposal}=point,original=proposal.original.action
  const same=a=>a.kind===original.kind&&product(a)===product(original)
  const turns=[null,null]
  for(let j=offset;j<trace.length;j++){
    const [k,r,a]=trace[j]
    if(r>round+1)break
    if(k!==seat)continue
    assert.ok(r>=round)
    const w=turns[r-round]??={first:a,commands:0,orders:[],counts:{},same:[]}
    w.commands++
    if(!orders.has(a.kind))continue
    w.orders.push({offset:j,action:a})
    const name=item(a)
    w.counts[name]=(w.counts[name]??0)+1
    if(same(a))w.same.push(j)
  }
  const [now,next]=turns
  assert.ok(now)
  const again=now.same[0]===offset?'atDecision':now.same.length?'laterThisTurn':
    !next?'noNextTurn':next.same.length?'nextOnly':'notInTwoTurns'
  return {now,next,again}
}
function result(t,data,score){
  const r=data.result
  return {...score,reason:r.reason,survivors:r.survivors[t.seat],lordHP:r.lordHP[t.seat],
    hp:r.hp[t.seat],outAt:r.outAt[t.seat]}
}
function stage(t,src,row,group){
  for(const k of ['i','index','players','seat','terrain'])assert.equal(row[k],t[k])
  assert.equal(t.k,'staged')
  const {point}=row,{seat}=t,base=baseline(t,src),old=base.data
  const arm=(mode,link,game,score)=>{
    const {data}=game
    const w=point?windowOf(data.trace,seat,point):null
    if(point){
      const turn=continuation(data,t,point)
      assert.deepEqual(turn,row.turn[mode])
      assert.equal(turn.repeated,w.now.same.length>0)
    }
    assert.deepEqual(score,row.results[mode])
    return {link,repairs:game.repairs?.length??0,result:result(t,data,score),window:w}
  }
  const arms={base:arm('base',t.link,base,t.source)}
  if(point){
    assert.deepEqual(old.trace[point.offset],[seat,point.round,point.proposal.original.action])
    assert.ok(purchase(point.proposal.original.action))
  }
  for(const mode of names){
    if(!point?.proposal.choices[mode]){
      assert.deepEqual(row.results[mode],t.source)
      assert.ok(!row.trials[mode]&&!row.turn[mode])
      continue
    }
    const file=join(group.dir,mode,t.i+'-'+seat+'.json.gz')
    const {request,game,link}=packed(file)
    assert.equal(request,digest([group.key,t,src.proof,src.env.config.policy,mode,point]))
    assert.equal(link,digest([request,game]))
    assert.deepEqual(row.trials[mode],{link,repairs:game.repairs.length})
    const score=validate(t,old,point,mode,game),xs=game.data.trace
    const branch=arm(mode,link,game,score)
    let change=null
    if(score.hash===t.source.hash){
      assert.deepEqual(old.trace,xs)
      assert.deepEqual(old.result,game.data.result)
    }else{
      const j=xs.findIndex((x,j)=>JSON.stringify(x)!==JSON.stringify(old.trace[j]))
      assert.ok(j>=point.offset&&j<old.trace.length)
      assert.deepEqual(xs[j].slice(0,2),old.trace[j].slice(0,2))
      assert.equal(xs[j][0],seat)
      change={offset:j,round:xs[j][1],original:old.trace[j][2],action:xs[j][2],delayed:j>point.offset}
    }
    if(mode!=='save')assert.equal(change?.offset,point.offset)
    const first=branch.window.now.first
    const quoted=mode==='save'?null:point.proposal.choices[mode].cost
    const windows=[branch.window.now,branch.window.next]
    const used=mode==='supply'?windows.findIndex(w=>w?.orders.some(({action:a})=>a.kind==='use'&&a.item===first.type)):null
    arms[mode]={...branch,request,change,quoted,used}
  }
  assert.equal(Object.keys(arms).length,1+Object.keys(row.trials).length)
  return {id:t.i+'/'+seat,index:t.index,i:t.i,seat,players:t.players,terrain:t.terrain,
    combat:old.combat,point,arms}
}

function paired(list){
  const count=f=>sum(list,f)
  const wins=count(x=>x.after.result.win),baseWins=count(x=>x.base.result.win)
  const gained=count(x=>x.gained),lost=count(x=>x.lost)
  assert.equal(gained-lost,wins-baseWins)
  return {n:list.length,maps:new Set(list.map(x=>x.row.i)).size,changed:count(x=>!!x.after.change),
    delayed:count(x=>!!x.after.change?.delayed),baseWins,wins,gained,lost,net:gained-lost,
    baseTimeouts:count(x=>x.base.result.timeout),timeouts:count(x=>x.after.result.timeout),
    repairs:count(x=>x.after.repairs),lossDelta:count(x=>x.after.result.losses-x.base.result.losses)}
}
function totals(list){
  const count=f=>sum(list,f),now=x=>!!x.after.window.now.same.length,next=x=>!!x.after.window.next?.same.length
  const both=list.filter(x=>x.after.window.next&&x.base.window.next)
  function tally(pairs,k){
    const add=side=>{
      const counts={}
      for(const x of pairs)for(const [a,n] of Object.entries(x[side].window[k].counts))counts[a]=(counts[a]??0)+n
      return counts
    }
    return {pairs:pairs.length,base:add('base'),after:add('after')}
  }
  return {...paired(list),first:indexBy(list,x=>item(x.after.window.now.first),paired),
    sameNow:count(now),sameNowChanged:count(x=>now(x)&&!!x.after.change),hasNext:count(x=>!!x.after.window.next),
    nextAny:count(next),nextOnly:count(x=>next(x)&&!now(x)),bothTurns:count(x=>next(x)&&now(x)),
    sameByNext:count(x=>now(x)||next(x)),byReturn:indexBy(list,x=>x.after.window.again,paired),
    counts:{now:tally(list,'now'),nextForBoth:tally(both,'next')}}
}
function describe(rows,mode){
  const list=rows.filter(r=>r.arms[mode]).map(row=>{
    const base=row.arms.base,after=row.arms[mode],a=base.result.win,b=after.result.win
    return {row,base,after,gained:!a&&b,lost:a&&!b}
  })
  const original=x=>x.row.point.proposal.original.action.kind
  const choice=x=>x.after.window.now.first
  const groups={byOriginal:indexBy(list,original,totals),byPlayers:indexBy(list,x=>x.row.players,paired),
    byCap:indexBy(list,x=>x.row.point.proposal.board.cap,paired),byBatch:indexBy(list,x=>x.row.index,paired)}
  if(mode==='draft')groups.bySwap=indexBy(list,x=>original(x)+'->'+choice(x).kind,totals)
  if(mode==='supply')groups.byProduct=indexBy(list,x=>choice(x).type,xs=>({...paired(xs),
    usedNow:sum(xs,x=>x.after.used===0),firstUsedNext:sum(xs,x=>x.after.used===1)}))
  const flips=list.filter(x=>x.gained||x.lost).map(({row,after,gained})=>({
    id:row.id,index:row.index,round:row.point.round,offset:row.point.offset,
    gained,change:after.change,again:after.window.again}))
  return {...totals(list),...groups,flips}
}
export function analyze(through=39,verify=false){
  assert.ok(Number.isSafeInteger(through)&&through>=33&&through<=42)
  const inputs=Array.from({length:through-32},(_,j)=>book(j+33))
  const plan={revision,through,inputs:inputs.map(g=>({index:g.plan.n,cycle:g.db.plan.cycle,
    key:g.key,hash:g.summary.hash,summary:digest(g.summary)}))}
  const key=digest(plan),dir=join(home,'through-'+through,key)
  const fetch=input(),rows=[],scores=[],terrains=new Set()
  for(const group of inputs){
    const start=rows.length
    for(const [j,t] of group.db.tasks.entries()){
      const r=group.rows[j]
      rows.push(stage(t,fetch(t),r,group))
      scores.push({i:t.i,seat:t.seat,players:t.players,results:r.results})
      if(!t.seat){
        assert.ok(!terrains.has(t.terrain),'Repeated map')
        terrains.add(t.terrain)
      }
    }
    const n=group.summary.trials
    assert.equal(sum(group.rows,x=>Object.keys(x.trials).length),n)
    console.log(JSON.stringify({index:group.plan.n,seats:rows.length-start,trials:n}))
  }
  const all=report(scores,['base',...names])
  assert.equal(all.all.maps,terrains.size)
  const summary={key,hash:digest(rows),n:rows.length,maps:terrains.size,
    eligible:sum(rows,x=>!!x.point),baseRepairs:sum(rows,x=>x.arms.base.repairs),all,
    modes:Object.fromEntries(names.map(k=>[k,describe(rows,k)]))}
  for(const k of names){
    const v=summary.modes[k],full=all.all.pairs[k+'VsBase']
    assert.deepEqual([v.gained,v.lost,v.changed],[full.gained,full.lost,full.changed])
  }
  for(const [k,v] of Object.entries({plan,rows,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,through,seats:rows.length,eligible:summary.eligible,arms:all.all.arms}))
  return {dir,plan,rows,summary}
}
if(import.meta.main){
  const {values}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'}}})
  analyze(Number(values.through??39),values.verify)
}
