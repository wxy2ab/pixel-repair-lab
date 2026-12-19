// Offline SEARCH only. Each row is one actual public attack proposal at a
// verified trace prefix. A missing alternative has no inferred outcome.
import assert from 'node:assert/strict'
import {basename,join} from 'node:path'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {checked} from './mistvale-evolution-inlet-watchtower-ledger-core.mjs'
import {root as scan} from './mistvale-evolution-inlet-watchtower-scan.mjs'
import {root as raw,verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {root as feed,read as page,examples,complete} from './mistvale-evolution-inlet-selfplay-attack-feed.mjs'
import {root as loop} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {read as board} from './mistvale-evolution-inlet-ladder-source.mjs'
import {action,styles} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {alternatives,features} from './mistvale-evolution-inlet-watchtower-choice.mjs'

const eq=assert.deepEqual
const revision=createHash('sha256').update(readFileSync(new URL(import.meta.url))).digest('hex')
export const root=join(home,'../rl','impact-feed-'+revision.slice(0,18))
const heads={
  feed:'da02f451af3bef6ca300fecb2fdc12b127101c3863e5ac41926802731aa0a8a5',
  loop:'3fc99807d54c3329aaee395fc05cefaede84eb3ca34ba36a2ea4dff669196db0'
}
let cached
function inputs(){
  if(cached)return cached
  const p=get(feed,'plan'),q=get(loop,'plan'),t=get(raw,'plan'),s=get(scan,'plan')
  eq([p.split,q.split,t.split,s.split],['search','search','search','search'])
  eq([p.revision,q.revision,t.revision,s.revision],[feed,loop,raw,scan].map(d=>basename(d)))
  eq([p.pages,p.trial,q.source,t.source,t.opponent,t.maps],[36,digest(t),digest(p),digest(s),q.opponent,s.maps])
  const plan={revision,split:'search',heads,feed:{id:p.revision,pages:36,plan:digest(p),
    trial:p.trial,scan:t.source,shoal:s.shoal,controller:'Shoal on one seat, V13.12 on every other seat'},
    loop:{id:q.revision,maps:193,plan:digest(q),controller:'V13.12 self-play on all seats'},opponent:q.opponent,
    scope:'Only points with at least one played alternative. Group by terrain, seat and prefix. Hold out whole terrains.',
    actions:'options includes the original index. Other entries without a trial have unknown outcomes. Collapse aliases by target and weapon.',
    labels:'b and y are full terminal results. A switch restarts the current turn planner. Only unconditional trials were chosen blind to b.',
    leakage:'Never pass terminal results, archive IDs, route, weights, offsets, hashes or future choices to a player.'}
  cached={plan,s}
  return cached
}

function mapCheck(m){
  assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
  eq([m.players,m.seats],[m.config.sides,m.config.races.map((_,j)=>j)])
}
function origin(s,m,seat,arm){
  const entry=s.rows.find(t=>t.i===m.i&&t.seat===seat)
  assert.ok(entry&&/^[a-zA-Z0-9-]+$/.test(arm))
  const d=join(home,'variety',s.variety,String(m.i)),r=get(d,'rows')[seat]
  eq([digest(r),r.seat],[entry.original,seat])
  const item=verified(d,entry.folder,m,arm==='base'?null:seat,arm)
  eq(item.link,r.links[arm])
  return item
}
// For offline replay only. m and data include private engine inputs.
// Use selfplay-replay.replay(M,mask,m,data,listen,observe) to expose a
// seed-free protected view. Never construct player features from data.
export function parent(row){
  const {s}=inputs(),{source,j,i,seat,arm,offset,round,prior,link,b,terrain,prefix}=row
  let m,item
  if(source==='feed'){
    m=s.maps.find(t=>t.i===i)
    assert.ok(m&&Math.floor(s.maps.indexOf(m)/6)===j)
    item=origin(s,m,seat,arm)
  }else{
    assert.ok(source==='loop'&&Number.isInteger(j)&&j>=0&&j<193)
    const dir=join(loop,'map-'+j),ticket=get(dir,'ticket'),key=digest(ticket)
    eq(key,get(loop,'closed-'+j).ticket)
    m=ticket.m
    item=verified(dir,key,m,null,'base')
  }
  mapCheck(m)
  eq([m.i,m.terrain],[i,terrain])
  const data=checked(m,seat,item,link,b)
  eq(data.trace[offset],[seat,round,prior])
  eq(digest(data.trace.slice(0,offset)),prefix)
  return {m,data,link}
}

function point(source,j,m,seat,ordinal,arm,event,ref,b){
  const {i,terrain,players}=m,{data}=ref.one,{offset,round,prior,index,options,picks}=event
  eq(data.trace[offset],[seat,round,prior])
  eq([prior.kind,prior.target,prior.attack],['attack',options[index].target,options[index].attack])
  eq(new Set(options.map(t=>t.target+'/'+t.attack)).size,options.length)
  assert.ok(alternatives(event).length)
  return {source,j,i,terrain,seat,players,ordinal,arm,offset,round,prefix:digest(data.trace.slice(0,offset)),
    prior,role:event.role,hp:event.hp,index,options,picks,b,link:ref.link,trials:[]}
}
function add(row,m,event,ref,item,label,route,link,y){
  const {offset,...view}=event,{k,v,w}=label,a=action(event,k)
  assert.ok(alternatives(event).includes(k))
  const aliases=styles.filter(s=>event.picks[s]===event.picks[k])
  assert.ok(!row.trials.some(t=>t.a.target===a.target&&t.a.attack===a.attack))
  const d=checked(m,row.seat,item,link,y)
  verifyPrefix(ref.one.data,d,row.seat,event,a)
  const changes=item.one.orders[row.seat].filter(t=>t.stage==='command/watchtower')
  eq(changes.map(t=>[t.offset,t.action,t.event,t.why]),[[offset,a,view,k]])
  eq([v.length,v,label.won,label.delta],[33,features(m.config,event,k),row.b.win,+y.win-Number(row.b.win)])
  assert.ok(w>0&&Number.isFinite(w))
  const unconditional=row.source==='feed'||label.unconditional
  eq(unconditional,['fixed','live','probe'].includes(route))
  row.trials.push({k,aliases,route,unconditional,a,y,v,w,link,delta:label.delta,better:label.better,preference:label.preference})
}

function watch(out,s,claim){
  let chain=digest(get(feed,'plan'))
  for(let j=0;j<36;j++){
    const {rows,labels,pairs,receipt}=page(j)
    eq([receipt.b,receipt.chain],[j,chain])
    chain=digest(receipt)
    const maps=s.maps.slice(j*6,j*6+6)
    complete(maps,rows)
    maps.forEach(claim)
    const ys=[],ps=[]
    for(const r of rows){
      const {seat,arm,first,results,links}=r,m=maps.find(t=>t.i===r.i)
      eq([r.terrain,r.players],[m.terrain,m.players])
      const ex=examples(m.config,r)
      ys.push(...ex.labels);ps.push(...ex.pairs)
      if(!first)continue
      const ref=origin(s,m,seat,arm)
      checked(m,seat,ref,links.shoal,results.shoal)
      const t=point('feed',j,m,seat,0,arm,first,ref,results.shoal)
      eq(t.prefix,r.prefix)
      for(const l of ex.labels){
        const q=verified(raw,inputs().plan.feed.trial,m,seat,l.k)
        add(t,m,first,ref,q,l,'fixed',links[l.k],results[l.k])
      }
      out.push(t)
    }
    eq([ys,ps],[labels,pairs])
    if(j%6===5)console.log('feed',j+1,out.length)
  }
  eq(chain,heads.feed)
}
function selfplay(out,claim){
  let chain=digest(get(loop,'plan')),events=0
  for(let j=0;j<193;j++){
    const {m,rows,labels,ref,traces,source}=board(j,chain)
    chain=source
    claim(m)
    let idx=0
    for(const r of rows){
      const {seat,b}=r
      checked(m,seat,ref,r.baseline,b)
      events+=r.events.length
      const states=new Map()
      for(const {t,q} of traces[seat]){
        const e=r.events[t.ordinal]
        if(!states.has(e.offset))states.set(e.offset,point('loop',j,m,seat,t.ordinal,'base',e,ref,b))
        const l=labels[idx++]
        eq([l.ordinal,l.k,l.route],[t.ordinal,t.k,t.route])
        add(states.get(e.offset),m,e,ref,q,l,t.route,t.link,t.y)
      }
      out.push(...Array.from(states.values()).sort((a,b)=>a.offset-b.offset))
    }
    eq(idx,labels.length)
    if(j%36===35)console.log('loop',j+1,out.length)
  }
  eq(chain,heads.loop)
  return events
}
function stats(rows){
  const trials=rows.flatMap(t=>t.trials),available=rows.reduce((n,t)=>n+t.options.length-1,0)
  return {points:rows.length,terrains:new Set(rows.map(t=>t.terrain)).size,alternatives:available,
    recorded:trials.length,unknown:available-trials.length,unconditional:trials.filter(t=>t.unconditional).length,
    incomplete:rows.filter(t=>t.options.length-1>t.trials.length).length,
    missingStyle:rows.filter(t=>alternatives(t).length>t.trials.length).length,
    multiple:rows.filter(t=>t.trials.length>1).length,mergedAliases:trials.reduce((n,t)=>n+t.aliases.length-1,0),
    gains:trials.filter(t=>t.delta===1).length,losses:trials.filter(t=>t.delta===-1).length}
}
function summary(plan,rows,loopEvents){
  assert.ok(rows.every(t=>t.trials.length>0))
  eq(new Set(rows.map(t=>[t.terrain,t.seat,t.prefix].join('/'))).size,rows.length)
  const by=Object.groupBy(rows,t=>t.source)
  return {plan:digest(plan),rows:digest(rows),feed:stats(by.feed),loop:stats(by.loop),all:stats(rows),
    loopEvents,loopUntried:loopEvents-by.loop.length}
}
export function read(){
  const {plan}=inputs(),rows=get(root,'rows'),receipt=get(root,'summary')
  eq(get(root,'plan'),plan)
  eq(summary(plan,rows,receipt.loopEvents),receipt)
  return rows
}
export function run(verify=false){
  const {plan,s}=inputs(),rows=[],seen=new Set()
  function claim(m){
    mapCheck(m)
    assert.ok(!seen.has(m.terrain),'Repeated terrain')
    seen.add(m.terrain)
  }
  watch(rows,s,claim)
  const events=selfplay(rows,claim)
  eq(seen.size,409)
  const receipt=summary(plan,rows,events)
  save(root,'plan',plan,verify)
  save(root,'rows',rows,verify)
  save(root,'summary',receipt,verify)
  return receipt
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2]
  assert.ok(['--run','--verify'].includes(mode))
  console.log(root)
  console.log(JSON.stringify(run(mode==='--verify')))
}
