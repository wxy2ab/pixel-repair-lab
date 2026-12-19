// Immutable SEARCH-only crosswalk. No games are launched. The old streams
// have different numbering, owners of receipts and meanings for "column".
import assert from 'node:assert/strict'
import {basename,dirname,join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-lance-starling-open.mjs')].sort())
export const root=join(home,'lance-starling-open',revision)
const pins={
  'selfplay-loop':['f6c04fa122154b2b3aef1c4e855d08239b37d232b559e537a20d20d5d2ebbacd','7e0ca6e3eaf11bb43d26199c3fb2c721cc14fd5344253fb3b4bc373b97141bec'],
  'refuge-run':['cc0b241445aaff936f083c180cd881bf5b0431c0f4dd57bdb69b9718f7934fb0','9af4d801c22ba47d7ee1b7a0cfc7aca617733ab05f771d31d511c9eeb5fb2933'],
  'refuge-all':['ac45e96d0cb703e371005ca702f2e08a2fdf9cadd9695a3bd3df4b93d69a88ea','fdbf25e5f40baac37ecc75a76da41944cf665457c6f629846db51cc02bc362e3'],
  'refuge-retry':['3b33e794795b145b9127360e8c6b55239d103b705ab5ab99109a6a4fdb983427','de832d2b45a4c7021e7df1f128bcf3ff1b929ddf6c9493fb5a20453858878961'],
  'scout-fit':['d72e9420f381373c09b4ed2b83ba6108ca0dd19930152a725713703e377c7bec','09c280f3352b60defc02fa36112b7ddc11d79663d66a212a389bfa2fea22135a'],
  'rival-panel':['2c9dee48f51be27c52b41c46579f85220c33c01f09efeeee9e5cb069a9b4dcd0','6351755297ac2d63e99ada5e6398c447a93bc154e002f3cfc2b3524f484461de'],
  'rival-factor':['8b6bf2322fac6c4c2825c368bca62135334118c97915b41b9cb31dc691e0552e','d727dc9a0de0d4c7d986fac9fbd4081ad9121e316fdabee069c549593e4b431c'],
  'rival-hunt':['ad2d48db3f5d1b7cd60f549facdc3e0ce2b76442f20a67d4fd3a3e7b8e9fd390','acf3bca20ba03406253e1b82c592a6174f8171eddf856d9e57149909925dbc7b']
}
const end=134
const indices=n=>Array.from({length:n},(_,i)=>i)
const opponent='c42b61a24e790a6ee9c3aad672f42042a54473ce7dbe6dea6e02bc3399c34354'
const offense=['marksman','pair','repeat'],defense=['keep','travel','escort']
const extras=indices(6).map(i=>'v'+i)
const scout=[...offense,...defense,...extras]
const regroup=['wait','rally','wing3','hunt0','focus']
const main=n=>n===3?'marksman':'pair'
const target=n=>indices(n-2).map(i=>'rank'+(i+1))
const fixed=n=>[...new Set([main(n),...target(n),'hunt0','focus','rally','v3','v5',...scout,...regroup])]
export const plan={revision,split:'search',opponent,end,pins,
  rule:'All physical seats on every 3/4-player unlimited leader board. Independent refits per count, chronological whole maps. No promotion.',
  cost:'Base already paid. Each proposed new arm costs its full trace up to the remaining two-parent budget. No free trial deduplication.'}

function index(name){
  const [rev,seal]=pins[name],d=join(home,name,rev),p=get(d,'plan')
  eq([p.split,p.revision],['search',rev])
  let chain=digest(p)
  const pages=new Map()
  const byMap=name==='rival-hunt'
  for(const k of byMap?p.maps:indices(end+1)){
    const r=get(d,'closed-'+k)
    eq(r.chain,chain)
    if(name==='scout-fit'||name==='refuge-retry')eq(r.k,k)
    else eq(r.j,k)
    assert.ok(!pages.has(r.j)&&r.j>=0&&r.j<=end)
    chain=digest(r)
    pages.set(r.j,{seal:r,hash:chain,dir:join(d,'map-'+r.j)})
  }
  eq(chain,seal)
  return {p,pages}
}
function source(){
  const [origin,guard,initial,retry,model,panel,factor,hunt]=Object.keys(pins).map(index)
  eq([origin.p.opponent,guard.p.source,initial.p.source,retry.p.source,model.p.trials],
    [opponent,digest(origin.p),digest(origin.p),digest(initial.p),digest(retry.p)])
  eq([panel.p.source,factor.p.source,factor.p.pilot,hunt.p.upstream,hunt.p.opponent],
    [model.p.revision,digest(panel.p),hunt.p.revision,digest(panel.p),opponent])
  const pages=[],seen=new Set()
  for(const j of indices(end+1)){
    const [o,g,a,r,s,p,f,h]=[origin,guard,initial,retry,model,panel,factor,hunt].map(q=>q.pages.get(j))
    eq([g.seal.source,a.seal.source,r.seal.source,s.seal.stamp,p.seal.source,f.seal.parent],
      [o.hash,o.hash,a.hash,r.hash,o.hash,p.hash])
    const ticket=get(o.dir,'ticket'),{m}=ticket
    eq([ticket.chain,ticket.j,digest(ticket),m.i,m.players,m.seats],
      [o.seal.chain,j,o.seal.ticket,468000+j,m.config.sides,indices(m.players)])
    assert.ok(m.config.seed>0&&m.config.seed<0x80000000&&!seen.has(m.terrain))
    seen.add(m.terrain)
    const eligible=[3,4].includes(m.players)&&m.config.victory==='leaders'&&!m.config.townLimits?.actions
    eq([!!p.seal.page,!!f.seal.result,!!h],[eligible,eligible,eligible&&j<=90])
    if(eligible)pages.push({j,m,o,g,a,r,s,p,f,h})
  }
  return pages
}
function readPage(owner,m,field='key',rows=true){
  const {dir,seal}=owner,t=get(dir,'ticket'),key=digest(t)
  eq([key,t.m,t.chain,t.j],[seal[field],m,seal.chain,seal.j])
  const page={dir,key,t}
  if(rows){
    page.rows=get(dir,'rows')
    eq([digest(page.rows),page.rows.map(t=>t.seat)],[seal.rows,m.seats])
  }
  return page
}
export function checkFrame(m,seat,frame,v,base){
  const n=m.players,{choices,offset}=frame
  eq([frame.seat,offset,choices.length],[seat,base.trace.findIndex(([k,r])=>k===seat&&r===4),n-1])
  assert.ok(offset>=0&&v?.length===31&&v.every(Number.isFinite))
  eq(v.slice(1,5),[0,+(n===3),+(n===4),+(m.config.mode==='city')])
  eq(choices.map(c=>c.side).sort(),indices(n).slice(1))
  for(const [i,{x}] of choices.entries()){
    assert.ok(x.length===45&&x.every(Number.isFinite))
    eq(x.slice(1,6),[+(n===3),+(n===4),+(m.config.mode==='city'),0,1])
    eq([x[9],x[17],x[18]],[0,+(i===0),i/2])
  }
  // Exclude post-hoc threat, winner, timeout and physical identifiers.
  return {n,v,targets:choices.map(t=>t.x)}
}
const prefix=(d,n)=>digest(d.trace.slice(0,n))
function before(d,seat,round){
  const index=d.trace.findIndex(([k,r])=>k===seat&&r>=round)
  return prefix(d,index===-1?d.trace.length:index)
}
export function auditPath(one,b,seat,off){
  const {data:d,orders}=one
  eq([d.combat,d.terrain,d.repairs,orders.length],[b.combat,b.terrain,[],b.result.commands.length])
  eq(prefix(d,off),prefix(b,off))
  for(const [i,events] of orders.entries())if(i!==seat)eq(events,[])
  let last=off-1
  for(const e of orders[seat]){
    assert.ok(e.offset>last)
    eq(d.trace[e.offset],[seat,e.round,e.action])
    last=e.offset
  }
  if(!orders[seat].length)eq(d.hash,b.hash)
}
// One training record per unique trajectory within this physical seat.
// Keep all executable names for paid backtests and conditional training.
export function collapse(entries){
  const groups=[],seen=new Map()
  for(const [name,e] of Object.entries(entries)){
    const y=e.y
    if(seen.has(y.hash)){
      const u=seen.get(y.hash)
      eq(u.y,y)
      u.names.push(name)
    }else{
      const u={names:[name],y}
      seen.set(y.hash,u);groups.push(u)
    }
  }
  return groups
}
function joinMap({j,m,o,g,a,r,s,p,f,h}){
  const base=readPage(o,m,'ticket'),guard=readPage(g,m,'link'),initial=readPage(a,m,'link')
  const retry=readPage(r,m),model=readPage(s,m),panel=readPage(p,m,'key',false)
  const factor=readPage(f,m,'key',false),hunt=h&&readPage(h,m)
  const n=m.players,primary=main(n),page=p.seal.page
  const ref=verified(base.dir,base.key,m,null,'base'),b=ref.one.data
  eq([ref.receipt.repairs,b.repairs,b.hash,ref.receipt.hash,page.hash,page.i,page.n,page.terrain],
    [0,[],b.hash,b.hash,b.hash,m.i,n,m.terrain])
  eq([guard.t.base,initial.t.base,initial.t.defense,retry.t.upstream,retry.t.k,model.t.k],
    [o.hash,o.hash,g.hash,a.hash,r.seal.k,s.seal.k])
  eq([panel.t.source,panel.t.arm,factor.t.source,f.seal.result.n,page.rows.map(t=>t.seat),
    f.seal.result.rows.map(t=>t.seat)],[o.hash,primary,o.hash,n,m.seats,m.seats])
  if(hunt)eq([hunt.t.panel,hunt.t.base,hunt.t.source],[p.hash,ref.link,o.hash])
  const frames=[],labels=[]
  for(const seat of m.seats){
    const row=model.rows[seat],z=f.seal.result.rows[seat],t=page.rows[seat]
    const {base:b0,ys,links,...frame}=t
    const control=terminal(b,seat)
    eq([base.rows[seat].baseline,base.rows[seat].b,b0,z.base,row.b,row.i,row.n,retry.rows[seat].b],
      [ref.link,control,control,control,control,m.i,n,control])
    eq([row.arms,row.v,row.v,frame],[retry.rows[seat].arms,retry.rows[seat].v,initial.rows[seat].v,panel.t.view.rows[seat]])
    eq([Object.keys(row.arms).sort(),ys.length,links.length],[[...scout].sort(),n-1,n-1])
    const x=checkFrame(m,seat,frame,row.v,b)
    frames.push(x)
    const entries={base:{owner:'selfplay-loop',arm:'base',link:ref.link,y:control}}
    const r6={}
    function add(owner,arm,k,y,link){
      const q=verified(owner.dir,owner.key,m,seat,arm),d=q.one.data
      eq([q.receipt.repairs,q.receipt.hash,q.link,terminal(d,seat)],[0,y.hash,link,y])
      auditPath(q.one,b,seat,frame.offset)
      if([...regroup,'v5'].includes(k)){
        eq(before(d,seat,5),before(b,seat,5))
        r6[k]=before(d,seat,6)
      }
      const ix=target(n).indexOf(k)
      if(ix!==-1&&q.one.orders[seat].length)
        eq(q.one.orders[seat][0].opponent,frame.choices[ix+1].side)
      entries[k]={owner:basename(dirname(dirname(owner.dir))),arm,link,y}
    }
    for(const k of scout){
      const owner=defense.includes(k)?guard:offense.includes(k)?initial:retry
      const {y,link}=row.arms[k]
      eq(owner.rows[seat].arms[k],row.arms[k])
      add(owner,k,k,y,link)
    }
    eq([ys[0],links[0],z.column,z.links.column,z.v5,z.links.v5],
      [entries[primary].y,entries[primary].link,ys[0],links[0],entries.v5.y,entries.v5.link])
    for(const [k,name] of target(n).entries())add(panel,primary+'-'+name,name,ys[k+1],links[k+1])
    for(const k of regroup)add(k==='hunt0'&&hunt?hunt:factor,k,k,z[k],z.links[k])
    eq([r6.rally,r6.hunt0,r6.focus],[r6.v5,r6.wing3,r6.wing3])
    eq(Object.keys(entries).sort(),['base',...fixed(n)].sort())
    if(s.seal.traces.length)eq(s.seal.traces[seat].y,entries[row.selected].y)
    const traces=collapse(entries)
    const receipts=Object.fromEntries(Object.entries(entries).map(([k,{y,...v}])=>[k,v]))
    labels.push({seat,offset:frame.offset,prefix:prefix(b,frame.offset),traces,receipts,scout:row.selected})
  }
  return {j,i:m.i,terrain:m.terrain,n,mode:m.config.mode,frames,labels}
}

// A live decision uses only this seat's R4 information and earlier maps.
// One observation per map per action on average. Repeated trajectories do
// not vote for an entire family just because it has more executable names.
function similarity(x,u,a){
  const rank=target(x.n).indexOf(a)+1
  const l1=(v,w)=>v.reduce((s,y,j)=>s+Math.min(1,Math.abs(y-w[j])),0)/v.length
  return Math.exp(-1.2*Math.abs(x.v[4]-u.v[4])-2*l1(x.v,u.v)-2*l1(x.targets[rank],u.targets[rank]))/x.n
}
export function pick(history,x){
  const earlier=history.filter(t=>t.x.n===x.n)
  const arms=fixed(x.n)
  const value=arms.map(a=>{
    let mass=0,change=0,risk=0
    for(const {x:u,y} of earlier){
      const w=similarity(x,u,a),d=+y[a].win- +y.base.win
      mass+=w;change+=w*d;risk+=w*w*Math.abs(d)
    }
    return {a,score:(change-.35*Math.sqrt(.25+risk))/(mass+1)}
  }).sort((a,b)=>b.score-a.score)
  return {arm:value[0].score>0?value[0].a:'base',value}
}
const better=(b,y)=>y.win&&(!b.win||y.rounds<=b.rounds&&y.losses<=b.losses&&
  (y.rounds<b.rounds||y.losses<b.losses))
// The offline scheduler is allowed the result of the already completed
// parent. For a later try, favor earlier maps still unsolved by prior tries.
export function queue(history,x,won){
  const todo=fixed(x.n),order=[]
  let rows=history.filter(t=>t.x.n===x.n&&t.y.base.win===won)
  while(todo.length){
    const scores=todo.map(a=>{
      let success=0,cost=0
      for(const {x:u,y} of rows){
        const w=similarity(x,u,a)
        success+=w*Number(better(y.base,y[a]))
        cost+=w*Math.min(3,y[a].actions/y.base.actions)
      }
      return (.1+success)/(1+cost)
    })
    const [a]=todo.splice(scores.indexOf(Math.max(...scores)),1)
    order.push(a)
    rows=rows.filter(({y})=>!better(y.base,y[a]))
  }
  return order
}
export function paid(b,order,read){
  const cap=2*b.actions,steps=[]
  let spent=0,hit=null
  for(const a of order){
    if(spent>=cap)break
    const room=cap-spent,{cost,y}=read(a,room)
    assert.ok(Number.isInteger(cost)&&cost>0&&cost<=room)
    if(y)eq(cost,y.actions)
    else eq(cost,room)
    spent+=cost
    steps.push({a,cost,complete:!!y})
    if(y&&better(b,y)){hit=a;break}
  }
  return {cap,spent,steps,hit}
}
function assess(history,x,row,live){
  const y=Object.fromEntries(row.traces.flatMap(({names,y})=>names.map(a=>[a,y])))
  const b=y.base,read=(a,room)=>y[a].actions>room?{cost:room}:{cost:y[a].actions,y:y[a]}
  const adaptive=queue(history,x,b.win)
  const before=paid(b,fixed(x.n),read),after=paid(b,adaptive,read)
  const won=row.traces.filter(t=>t.y.win)
  const pareto=won.filter(t=>!won.some(v=>better(t.y,v.y))).map(t=>t.y.hash)
  return {y,live:live.arm,scout:row.scout,unique:row.traces.length,pareto,
    fixed:before,learned:after,unsolved:!won.length}
}
const sum=(rows,f)=>rows.reduce((s,r)=>s+Number(f(r)),0)
export function stats(rows){
  const count=f=>sum(rows,f)
  function live(name){
    const won=t=>t.y[t[name]].win
    return {wins:count(won),saved:count(t=>!t.y.base.win&&won(t)),lost:count(t=>t.y.base.win&&!won(t))}
  }
  function budget(name){
    const hit=t=>!!t[name].hit
    return {saved:count(t=>!t.y.base.win&&hit(t)),polished:count(t=>t.y.base.win&&hit(t)),
      cut:count(t=>t[name].steps.some(e=>!e.complete)),spent:count(t=>t[name].spent),cap:count(t=>t[name].cap)}
  }
  return {maps:new Set(rows.map(t=>t.i)).size,seats:rows.length,
    entries:count(t=>Object.keys(t.y).length),distinct:count(t=>t.unique),frontier:count(t=>t.pareto.length),
    base:count(t=>t.y.base.win),scout:live('scout'),blind:live('live'),
    fixed:budget('fixed'),learned:budget('learned'),
    possible:count(t=>!t.y.base.win&&!t.unsolved),
    atRisk:count(t=>t.y.base.win&&Object.values(t.y).some(y=>!y.win)),
    unresolved:count(t=>t.unsolved)}
}
export function run(verify=false){
  save(root,'plan',plan,verify)
  let chain=digest(plan)
  const history=[],all=[]
  for(const page of source()){
    const {frames,labels,...meta}=joinMap(page),d=join(root,'map-'+page.j)
    const choices=frames.map(x=>pick(history,x))
    const commit={chain,...meta,frames,choices,seen:history.length}
    save(d,'commit',commit,verify)
    const decisions=frames.map((x,k)=>assess(history,x,labels[k],choices[k]))
    save(d,'labels',labels,verify)
    save(d,'decisions',decisions,verify)
    const seal={chain,j:meta.j,commit:digest(commit),labels:digest(labels),decisions:digest(decisions)}
    save(root,'closed-'+meta.j,seal,verify)
    chain=digest(seal)
    // The whole current board has been scored before training on any seat.
    for(const [seat,t] of decisions.entries()){
      history.push({x:frames[seat],y:t.y})
      all.push({...meta,seat,...t})
    }
    console.log('closed',meta.j,meta.n,decisions.flatMap((t,k)=>t.unsolved?[k]:[]))
  }
  const grouped=f=>Object.fromEntries([...Map.groupBy(all,f)].map(([name,rows])=>[name,stats(rows)]))
  const unresolved=all.filter(t=>t.unsolved).map(({j,i,n,mode,seat,unique,y})=>({j,i,n,mode,seat,unique,base:y.base}))
  const summary={chain,total:stats(all),players:grouped(t=>t.n),scenarios:grouped(t=>t.n+'-'+t.mode),unresolved}
  save(root,'summary',summary,verify)
  return summary
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  assert.ok(['--run','--verify'].includes(process.argv[2]))
  console.log(root)
  console.log(JSON.stringify(run(process.argv[2]==='--verify')))
}
