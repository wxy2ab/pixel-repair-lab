// Fixed four-seat SEARCH cohort. Does not open a producer, a live queue,
// a development evaluation or any of the 24 paired terrain maps.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join,relative} from 'node:path'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {rootOf,verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {signals} from './mistvale-evolution-inlet-ground-index-view.mjs'

const eq=assert.deepEqual
const revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
const origin=join(home,'..')
export const root=join(origin,'inlet-ground-relay-index')
const transfer=join(origin,'inlet-ground-intercept-transfer','f292f16d622ed0263881b1544a07f549bdda4ea3e56d2c7c6288fce9f21e3365')
const relay=join(origin,'inlet-ground-relay','a5dd9f6ef2c5e47ed3ffa7e34b1b41e911df27e3324f31c555a0441bee740b91')
const control=join(relay,'control-6fb052b6e4e18137e875e02865d126d519246182b87e3fd5603a4a6dd7dc0a2b')
const wave=join(home,'pending-wave','0041cb4ab9422852864b5182af6068d831b709a56262e7a3e39f3f8e4ed1ce18')
const prospect=join(origin,'inlet-prospect-index','97719e45a658151a208203375f6cdd8ffa825dc60f027ea3d06de772fb34032a',
  '3103c7cf126a9e2032643a0870ad2ff74ef38398a4e2a233150d3e9d39828aa7')
const keys={
  transfer:'98d933b7ca528ddb5020169201e50cb207b17c8934df4715dd69ab5465fd2eb1',
  pair:'fb1309f99214a9db386fdc37fa031fd6345a33c818a2ed091160fc735a8b4e5a',
  teams:'da5a0dceaf90fdbccce9204c300da31002cb1871cf37adef1b40ce2470b7f539',
  relay:'d548265b0cebea9fbf265449616f111fbf1e4ed88096604f04591375f11c357d',
  main:'34c4d8354768fc487ac3a810edd5a5c9133a586205b3739b6acdabd7153bde8a',
  control:'d52ea1f658f8c71d5d8f0146e672df3f8da9d84277a875c6ae0bb774835fa658',
  post:'a6a016f2ba462af033568ae38577845504e68d7925db6fe9081d55622c8f2c94',
  patch:'76059d718775d16d9a22bdcc06ba2cf4cade596ae1c8cb880fef91f2ee91be17'
}
function read(){
  const a=get(transfer,'plan'),teams=get(transfer,'summary'),pairs=get(transfer,'pairs')
  const b=get(relay,'plan'),main=get(relay,'summary')
  const c=get(control,'plan'),post=get(control,'summary'),patch=get(prospect,'patch')
  const z=get(prospect,'plan'),w=get(wave,'plan')
  for(const [k,x] of Object.entries({transfer:a,teams,pair:pairs,relay:b,main,control:c,post,patch}))eq(digest(x),keys[k])
  for(const plan of [a,b,c,z,w])eq(plan.split,'search')
  eq([teams.key,pairs.key,pairs.rows,b.key,main.key,c.source,post.key,digest(z),digest(w)],
    [keys.transfer,keys.transfer,digest(teams.rows),keys.transfer,keys.relay,keys.relay,keys.control,prospect.slice(-64),a.source])
  eq([teams.rows.length,pairs.pairs.length,main.results.length,post.results.length],[8,2,16,3])
  let chain=a.source
  const visits=new Map()
  for(let n=1;n<=17;n++){
    const p=get(wave,'visit-'+n)
    eq([p.chain,p.n],[chain,n])
    chain=digest(p)
    visits.set(n,p)
  }
  eq(chain,a.seal)
  return {a,b,c,w,patch,visits,gap:join(home,'prospect-gap',z.ids['prospect-gap']),
    teams:teams.rows,pairs:pairs.pairs,main:main.results,post:post.results}
}
function game(job,dir,key,arm,link,y){
  const {map,seat,combat}=job,actor=arm==='base'?null:seat
  assert.match(arm,/^[a-z0-9-]+$/)
  const {one,link:actual,receipt}=verified(dir,key,map,actor,arm)
  const {data,orders}=one
  verifyTrace(data)
  eq([actual,receipt.n,receipt.hash,receipt.repairs,data.combat,terminal(data,seat)],
    [link,data.trace.length,y.hash,0,combat,y])
  for(const t of orders[seat])eq(data.trace[t.offset],[seat,t.round,t.action])
  const file=relative(origin,path(dir,map,actor,arm)).replaceAll('\\','/')
  assert.ok(!file.startsWith('..'))
  return {one,replay:{file,key,actor,arm}}
}
function historical(x,job){
  const {i,seat,map,rank,base,hashes}=job,j=x.w.jobs[rank-1],rows=[]
  eq([j.i,j.seat,j.map,j.base],[i,seat,map,base])
  let first
  function add(stream,page,label,link,y,dir,key){
    assert.ok(!y.win)
    const prior=rows.find(t=>t.link===link)
    const data=prior??game(job,dir,key,label,link,y)
    if(prior)eq(prior.y,y)
    if(!rows.length){
      first=data.one
      eq([link,label,y],[base.link,'base',base.y])
    }
    rows.push({stream,page,label,link,y,replay:data.replay})
  }
  if(j.source==='gap'){
    const r=x.patch.find(t=>t.i===i&&t.seat===seat)
    for(const {stream,page,label,link,hash} of r.attempts){
      const y=r.traces.find(t=>t.hash===hash)
      if(stream==='rally'){
        eq(link,base.link)
        add(stream,page,label,link,y)
      }else{
        const folder=stream==='prospect-gap'?x.gap:rootOf(stream),dir=join(folder,String(i))
        const p=get(folder,page),plan=get(dir,'plan')
        eq([p.i,plan.split,digest(plan)],[i,'search',p.key])
        add(stream,page,label,link,y,dir,p.key)
      }
    }
  }else{
    eq(j.source,'variety')
    const dir=join(rootOf('variety'),String(i)),p=get(rootOf('variety'),base.page)
    const plan=get(dir,'plan'),batch=get(dir,'rows'),row=batch.find(t=>t.seat===seat)
    eq([p.i,p.key,p.hash,plan.split,plan.map],[i,digest(plan),digest(batch),'search',map])
    for(const [label,y] of Object.entries(row.results))add('variety',base.page,label,row.links[label],y,dir,p.key)
  }
  eq(rows.length,j.attempts)
  const p=x.visits.get(rank)
  if(p){
    const dir=join(wave,'job-'+rank),ticket=get(dir,'plan')
    eq([digest(ticket),ticket.job],[p.key,digest(j)])
    for(const t of p.row.trials)add('pending-wave','visit-'+rank,t.arm,t.link,t.y,dir,p.key)
  }
  eq([...new Set(rows.map(t=>t.y.hash))],hashes)
  return {rows,first}
}

function session(x,job,n){
  const {i,seat,map,base,hashes}=job,{rows,first}=historical(x,job)
  const start={arm:'base',link:base.link,one:first,start:1},trials=[start],seen=new Set(hashes)
  const b=x.b.jobs[n]
  eq([b.i,b.seat,b.map,b.combat],[i,seat,map,job.combat])
  function take(t,stream,dir,key,parent,entry,ticket){
    const {arm,link,y}=t
    eq([t.i,t.seat,t],[i,seat,get(dir,arm)])
    const {one,replay}=game(job,dir,key,arm,link,y)
    const diff=difference(one.data.trace,parent.one.data.trace)
    if(diff)eq(diff.now[0],seat)
    const novel=!seen.has(y.hash)
    if(t.novel!==undefined)eq(t.novel,novel)
    if(stream==='hold'){
      eq(t.diff,difference(one.data.trace,first.data.trace))
      eq(ticket.changed,difference(parent.one.data.trace,one.data.trace))
      assert.ok(diff.offset>=parent.signal.offset)
    }else eq(t.diff,diff)
    if(stream==='post'){
      const [phase,mode]=arm.split('-')
      const event=one.observations.find(e=>e.value.stage==='control')
      const ref=parent.one.orders[seat].find(e=>e.stage==='command/relay'&&e.phase===phase)
      eq([t.event,event.value.phase,event.value.mode,event.offset,diff.offset],[event,phase,mode,ref.offset,event.offset])
    }
    if(stream==='transfer'||stream==='hold')eq(t.signal,one.orders[seat].find(e=>e.stage==='command/intercept')??null)
    if(stream==='relay'||stream==='post')eq(y.win,t.recomputed)
    seen.add(y.hash)
    const item={stream,page:stream==='hold'?'pairs':'summary',label:arm,arm,link,y,one,replay,novel,
      control:parent.link,diff,start:entry,q:t.q??x.c.q,signal:t.signal??null,event:t.event??null,
      recomputed:t.recomputed??false,observations:one.observations.map(e=>[e.offset,e.value.stage??null]),
      commands:one.orders[seat].map(e=>[e.offset,e.stage,e.phase??null])}
    trials.push(item)
    return item
  }
  const teams=x.teams.filter(t=>t.i===i)
  eq(teams.map(t=>t.q),x.a.openings)
  eq(teams.map(({arm,y,link})=>({arm,y,link})),b.refs)
  const refs=teams.map(t=>take(t,'transfer',join(transfer,String(i)),keys.transfer,start,1))
  for(const p of x.pairs.filter(t=>t.control.i===i)){
    const ref=refs[p.control.k]
    eq(ref.arm,p.team)
    take(p.control,'hold',join(transfer,String(i)),keys.transfer,ref,ref.q.until+1,p)
  }
  eq(seen,new Set(b.known))
  for(const t of x.main.filter(t=>t.i===i)){
    eq(t.q,refs[t.k].q)
    take(t,'relay',join(relay,String(i)),keys.relay,refs[t.k],t.q.until+1)
  }
  if(i===x.c.map.i){
    const parent=trials.find(t=>t.arm==='strict-1')
    eq([map,seat,parent.link,parent.y.win],[x.c.map,x.c.seat,x.c.link,true])
    for(const t of x.post)take(t,'post',control,keys.control,parent,t.event.value.round)
  }
  return {i,seat,map,rank:job.rank,rows,trials}
}
function pack({i,seat,map,rank,rows,trials}){
  const extra=trials.slice(1).map(({one,...a})=>a)
  const result=indexSeat([...rows,...extra])
  for(const t of result.attempts.slice(rows.length))eq(t.weight,+t.novel)
  return {i,seat,map,rank,prior:rows.length,priorUnique:new Set(rows.map(t=>t.y.hash)).size,
    opening:trials[0].frames.opening,...result}
}
export function project(){
  const x=read(),sessions=x.a.selected.map((job,n)=>session(x,job,n))
  // The older maps carry the physical seat on the job, not the map.
  const frames=signals(sessions.map(({map,seat,trials})=>({map:{...map,seat},trials})),t=>t)
  const records=sessions.map(pack)
  const streams={},seats=[]
  for(const r of records){
    const {i,seat,prior,priorUnique,attempts,traces,frontier}=r
    const winners=traces.filter(t=>t.win)
    seats.push({i,seat,prior,priorUnique,attempts:attempts.length,unique:traces.length,wins:winners.length,
      timeouts:traces.filter(t=>t.timeout).length,frontier:frontier.length})
    for(const [j,t] of attempts.entries()){
      const group=j<prior?'prior':t.stream,s=streams[group]??={attempts:0,added:0,wins:0}
      s.attempts++;s.added+=t.weight
      s.wins+=t.weight*Number(winners.some(y=>y.hash===t.hash))
    }
  }
  const total=k=>seats.reduce((n,t)=>n+t[k],0)
  const stats={attempts:total('attempts'),unique:total('unique'),wins:total('wins'),unresolved:seats.filter(t=>!t.wins).length}
  eq([stats.wins,stats.unresolved],[2,3])
  const plan={revision,keys,source:x.a.source,seal:x.a.seal,split:'search',usage:'offline-only',scope:'fixed-transfer-4',
    records:digest(records),signals:digest(frames),report:digest({seats,streams,stats})}
  const summary={key:digest(plan),seats,streams,stats,frames:frames.length}
  return {plan,records,signals:frames,summary}
}
export function build(verifyKey){
  if(verifyKey!==undefined)assert.match(verifyKey,/^[a-f0-9]{64}$/)
  const data=project(),{key}=data.summary
  if(verifyKey)eq(key,verifyKey)
  for(const [k,v] of Object.entries(data))save(join(root,key),k,v,!!verifyKey)
  return data.summary
}
if(import.meta.main){
  const args=process.argv.slice(2)
  if(args.length===1&&args[0]==='--snapshot')console.log(JSON.stringify(build()))
  else if(args.length===2&&args[0]==='--verify')console.log(JSON.stringify(build(args[1])))
  else if(!args.length)console.log(JSON.stringify(project().summary))
  else throw Error('Expected --snapshot or --verify <key>')
}
