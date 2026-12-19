// Compare all arms on the same seats. A live win, a rescue of a baseline
// loss, a strict improvement, and a new archive solution are separate events.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {source,archive,menu} from './mistvale-evolution-inlet-volley-transfer-archive.mjs'
import {root,revision} from './mistvale-evolution-inlet-volley-transfer-proof.mjs'

const sum=(ts,f)=>ts.reduce((n,t)=>n+Number(f(t)),0)
const count=(ts,f)=>ts.filter(f).length
const histogram=(ts,f)=>Object.fromEntries([...Map.groupBy(ts,f)].map(([k,g])=>[k,g.length]))
const table=(ks,f)=>Object.fromEntries(ks.map(k=>[k,f(k)]))
const arms=menu.slice(1)
const maps=ts=>[...Map.groupBy(ts,t=>t.i).values()]
const pair=t=>t.differences['relay/screen']
const signature=t=>pair(t)?.why.join('/')??'same'
const better=(b,y)=>y.win&&(!b.win||(b.rounds>=y.rounds&&b.losses>=y.losses&&
  (b.rounds>y.rounds||b.losses>y.losses)))
const won=(t,a)=>t.results[a].win

// All seats on the same board share the same sign flip. A small descriptive
// randomization check, not an independent evaluation or a correction for mining.
export function balance(ts,a,b){
  const gaps=maps(ts).map(rs=>count(rs,t=>won(t,a))-count(rs,t=>won(t,b)))
  const delta=sum(gaps,x=>x)
  let sums=[0]
  for(const n of gaps)if(n)sums=sums.flatMap(x=>[x-n,x+n])
  return {delta,up:count(gaps,n=>n>0),down:count(gaps,n=>n<0),equal:count(gaps,n=>n===0),
    twoSided:count(sums,x=>Math.abs(x)>=Math.abs(delta))/sums.length}
}
export function status(ts,a){
  const fixed=typeof a==='string'
  const rows=ts.map(t=>{
    const k=fixed?a:a(t),b=t.results.base,y=t.results[k]
    return {b,y,only:y.win&&menu.every(j=>k===j||!t.results[j].win)}
  })
  return {wins:count(rows,r=>r.y.win),timeouts:count(rows,r=>r.y.timeout),
    rescued:count(rows,({b,y})=>!b.win&&y.win),lost:count(rows,({b,y})=>b.win&&!y.win),
    improved:count(rows,({b,y})=>b.win&&better(b,y)),exclusive:count(rows,r=>r.only),
    different:count(rows,({b,y})=>b.hash!==y.hash)}
}
export function budget(ts,order,limit){
  assert.ok([1,2,3].includes(limit))
  let rescues=0,polished=0,timeouts=0,calls=0,commands=0,duplicates=0
  for(const t of ts){
    const route=order(t)
    assert.deepEqual([...route].sort(),arms)
    const b=t.results.base,seen=new Set([b.hash])
    for(const a of route.slice(0,limit)){
      const y=t.results[a]
      calls++
      commands+=y.actions
      timeouts+=Number(y.timeout)
      if(seen.has(y.hash))duplicates++
      seen.add(y.hash)
      if(!better(b,y))continue
      if(b.win)polished++
      else rescues++
      break
    }
  }
  return {calls,commands,timeouts,duplicates,rescues,polished}
}
const locked=t=>t.model.slice(1)
const diagnostic=t=>t.players===3?'screen':t.players===4?'relay':'base'
const hindsight=t=>t.players===3?['screen','focus','relay']:['relay','focus','screen']
export function orderFromFirst(training){
  const orders=new Map()
  for(const [cell,ts] of Map.groupBy(training,t=>t.cell)){
    assert.ok(ts.every(t=>t.board===1))
    const values=table(arms,a=>status(ts,a))
    const key=a=>[values[a].rescued,values[a].improved,-values[a].timeouts]
    const ranked=arms.slice().sort((a,b)=>{
      const x=key(a),y=key(b)
      for(let j=0;j<x.length;j++)if(x[j]!==y[j])return y[j]-x[j]
      return 0
    })
    orders.set(cell,ranked)
  }
  return t=>orders.get(t.cell)
}
function describe(ts){
  const redirected=ts.filter(t=>t.split?.screen.why==='redirect')
  const volley=ts.filter(t=>t.split)
  return {maps:maps(ts).length,seats:ts.length,
    outcomes:table(menu,a=>status(ts,a)),screenVsRelay:balance(ts,'screen','relay'),
    branches:histogram(ts,signature),changed:volley.length,
    differentWinner:count(ts,t=>won(t,'relay')!==won(t,'screen')),
    redirects:redirected.length,afterRemoval:count(redirected,t=>!t.split.screen.first.left),
    sameShotLater:count(redirected,t=>t.later.sameAttack!==null),
    targetHitLater:count(redirected,t=>t.later.targetHit!==null),
    calls:sum(volley,t=>t.split.calls),all:count(ts,t=>menu.some(a=>won(t,a))),
    rescuedInArchive:count(ts,t=>t.credit.rescued),improvedInArchive:count(ts,t=>t.credit.improved),
    active:table(arms,a=>{
      const n=ts[0].counts[a]
      return {seats:count(ts,t=>a==='focus'?t.counts[a].focus:t.counts[a].opening),
        orders:table(Object.keys(n),k=>sum(ts,t=>t.counts[a][k])),
        firstChange:histogram(ts,t=>t.differences['base/'+a]?.why[1]??'same')}
    })}
}
function campaign(ts,order){
  const choices={locked,sameCell:order,hindsight}
  for(const a of arms)for(const b of arms)if(a!==b)
    choices[a+'/'+b]=()=>[a,b,...arms.filter(k=>k!==a&&k!==b)]
  return {all:describe(ts),byPlayers:table([2,3,4],n=>describe(ts.filter(t=>t.players===n))),
    firstChoice:histogram(ts,t=>locked(t)[0]),hindsight:status(ts,diagnostic),
    budgets:table(Object.keys(choices),a=>[1,2,3].map(k=>budget(ts,choices[a],k)))}
}
function transport(first,last){
  const rank=orderFromFirst(first),blocks=Map.groupBy([...first,...last],t=>t.cell)
  assert.equal(blocks.size,13)
  const cells=[...blocks].map(([cell,rows])=>{
    const a=rows.filter(t=>t.board===1),b=rows.filter(t=>t.board===2)
    assert.equal(a.length,b.length)
    const score=ts=>({i:ts[0].i,pair:balance(ts,'screen','relay').delta,
      wins:menu.map(k=>count(ts,t=>won(t,k))),
      rescue:arms.map(k=>count(ts,t=>!won(t,'base')&&won(t,k)))})
    return {cell,first:score(a),second:score(b),reused:rank(b[0]),locked:locked(b[0])}
  })
  const persistence=table(arms,k=>{
    const j=arms.indexOf(k)
    const f=cells.filter(c=>c.first.rescue[j]),s=cells.filter(c=>c.second.rescue[j])
    return {first:f.length,second:s.length,both:f.filter(c=>s.includes(c)).length}
  })
  return {cells,persistence,first:campaign(first,rank),second:campaign(last,rank)}
}

// In the other archive, how soon was this target shot during the same turn?
// The histories diverge after the first changed action, so later attacks are
// timing evidence only, not a causal estimate of one attack's value.
export function later(d,trace,seat){
  const {offset,round,actions:[,a]}=d
  const out={sameAttack:null,targetHit:null}
  for(let j=offset;j<trace.length;j++){
    const [k,r,x]=trace[j]
    if(r!==round||k!==seat)break
    if(x.kind!=='attack'||x.target!==a.target)continue
    out.targetHit??=j-offset
    if(x.id===a.id&&x.attack===a.attack)out.sameAttack??=j-offset
  }
  return out
}
export function report(verify){
  const dir=join(root,revision),proof=get(dir,'proof'),rows=get(dir,'rows')
  assert.deepEqual(proof,{revision,source,hash:digest(rows),split:'search',seats:72})
  assert.equal(proof.hash,'22b74e0687cdc5224bf6fb0bd61442ae1f83051b67e90bd02b1f1030344ca222')
  const recalc=archive((map,t,games)=>{
    if(pair(t)?.why[1]==='redirect')t.later=later(pair(t),games.relay.data.trace,t.seat)
  })
  for(const [j,t] of rows.entries()){
    const {split,...other}=t,{later,...checked}=recalc[j]
    assert.deepEqual(other,checked)
    if(later)t.later=later
  }
  const first=rows.filter(t=>t.board===1),last=rows.filter(t=>t.board===2)
  assert.ok(rows.every(t=>t.model[0]==='base'))
  const stats=transport(first,last)
  const cases=rows.filter(t=>won(t,'relay')!==won(t,'screen')).map(t=>({
    i:t.i,seat:t.seat,board:t.board,players:t.players,round:pair(t).round,offset:pair(t).offset,
    outcomes:table(menu,a=>won(t,a)?'win':t.results[a].timeout?'timeout':'loss'),
    credit:t.credit,relay:t.split.relay,screen:t.split.screen,later:t.later??null}))
  const signature=digest([proof,digest(readFileSync(new URL(import.meta.url),'utf8'))])
  const summary={signature,proof,stats,cases}
  save(dir,'summary-'+signature,summary,verify)
  console.log(dir,signature)
  return summary
}
if(import.meta.main)report(process.argv.includes('--verify'))
