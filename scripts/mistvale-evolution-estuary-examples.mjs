// Audit only the three archived Estuary training blocks. No fitting, new
// decisions, development maps, unsealed input directories or disk output.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {open} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-v136-forks.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'

const keys=[
  '3d72bca6681dc0bd64b73f669f60e9cddbceae9577e709366be44c217eb8f575',
  '8f197f5f5b15e418de40d8f9e20b2c563606bead7a6e66dd35e23264bb4be240',
  'a14f3246c340c83fe31ad516b12efcf60fc8a980b8c2d9e31eafbd9b501f51e9'
]
const banks=keys.map(key=>{
  const root=new URL('../training/mistvale/evolution/estuary/series/'+key+'/',import.meta.url)
  const get=name=>JSON.parse(readFileSync(new URL(name+'.json',root),'utf8'))
  const plan=get('plan'),rows=get('rows'),summary=get('summary')
  assert.deepEqual([digest(plan),summary.key,digest(rows)],[key,key,summary.hash])
  assert.equal(plan.split,'search')
  assert.ok(plan.maps.every(m=>m.index>=82&&m.index<=93&&m.config.seed<0x80000000))
  return {key,root,rows,plan}
})
const id=r=>r.i+'/'+r.seat
const trials=new Map()
for(const b of banks)for(const row of b.rows){
  const map=b.plan.maps.find(t=>t.i===row.i)
  const trial=trials.get(id(row))??{map,seat:row.seat,routes:{}}
  assert.deepEqual(map,trial.map)
  assert.ok(map.seats.includes(row.seat))
  for(const [arm,end] of Object.entries(row.results)){
    const other=trial.routes[arm]
    if(other)assert.deepEqual(other.end,end)
    trial.routes[arm]={b,end,link:row.links[arm]}
  }
  trials.set(id(row),trial)
}
assert.equal(trials.size,216)
assert.equal(banks[2].rows.length,89)
for(const b of banks){
  assert.equal(b.plan.opponent,banks[0].plan.opponent)
  assert.equal(b.plan.engine,banks[0].plan.engine)
  for(const m of b.plan.maps)assert.deepEqual(b.rows.filter(t=>t.i===m.i).map(t=>t.seat),m.seats)
}
const data=[...trials.values()]
assert.deepEqual(data.filter(t=>t.map.config.fog==='all').map(t=>t.map.i+'/'+t.seat).sort(),banks[2].rows.map(id).sort())
function comparison(a,b){
  const rows=data.filter(t=>t.routes[a]&&t.routes[b])
  const count=f=>rows.filter(t=>f(t.routes[a].end,t.routes[b].end)).length
  return {a,b,maps:new Set(rows.map(t=>t.map.i)).size,n:rows.length,
    first:count(x=>x.win),second:count((x,y)=>y.win),
    flips:count((x,y)=>!x.win&&y.win),drops:count((x,y)=>x.win&&!y.win),
    sameTrace:count((x,y)=>x.hash===y.hash)}
}
function read({map,seat,routes},arm){
  const {b,end,link}=routes[arm]
  const file=new URL('games/'+[map.i,seat,arm].join('-')+'.json.gz',b.root)
  const record=JSON.parse(gunzipSync(readFileSync(file)))
  const {request,one,receipt}=record
  assert.equal(digest([b.key,map.i,map.terrain,seat,arm]),request)
  assert.equal(digest([request,one,receipt]),link)
  assert.equal(record.link,link)
  const d=one.data
  assert.equal(d.terrain,map.terrain)
  const hash=digest(d.trace.map(t=>JSON.stringify(t)+'\n').join(''))
  assert.deepEqual([hash,hash,hash,d.trace.length],[d.hash,end.hash,receipt.hash,receipt.n])
  assert.deepEqual([d.result.winner,d.result.rounds,d.result.losses[seat],d.result.winner===seat],
    [end.winner,end.rounds,end.losses,end.win])
  assert.deepEqual(d.repairs,[])
  return one
}
function differing(x,y){
  let i=0
  while(i<x.length&&i<y.length&&JSON.stringify(x[i])===JSON.stringify(y[i]))i++
  assert.ok(i<x.length&&i<y.length)
  assert.deepEqual(x[i].slice(0,2),y[i].slice(0,2))
  const [k,r]=x[i]
  return {offset:i,seat:k,round:r,step:x.slice(0,i).filter(t=>t[0]===k&&t[1]===r).length+1}
}
function replay({map,seat},one){
  const g=open(map.config),{trace,result,combat}=one.data
  const details=[],seen=new Set(),starts=new Map(),first=[],attacks=[],names={},hires=[]
  const pending=new Map(one.orders[seat].map(e=>[e.offset,e]))
  const resources=v=>[v.gold[0],...['wood','stone','metal','gem','crystal'].map(k=>v.eco.stocks[0][k])]
  const coord=u=>[u.x,u.y]
  function visible(){
    const v=g.view()
    v.config.seed=0
    return M.v4Visible(v)
  }
  function discover(v,at,when){
    for(const u of v.units.filter(t=>t.side&&t.type==='leader'&&t.hp>0)){
      assert.ok(M.explored(v,u))
      if(!seen.has(u.id))first.push({at,when,id:u.id,side:(seat+u.side)%map.players,pos:coord(u),hp:u.hp})
      seen.add(u.id)
    }
  }
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,combat)
    assert.equal(digest(M.mapOf(g.s).tiles),map.terrain)
    for(const [i,[k,r,a]] of trace.entries()){
      assert.deepEqual([g.side,g.s.round],[k,r])
      const key=k+'/'+r
      if(!starts.has(key))starts.set(key,i)
      const at=[r,i-starts.get(key)+1]
      const v=k===seat?visible():null,event=pending.get(i)
      if(v){
        discover(v,at,'before')
        for(const u of v.units.filter(u=>!u.side)){
          const q=M.stats(u)
          names[u.id]??=[u.type,q.name.zh,u.hero?.id,q.reach,q.mp]
        }
      }
      const actor=g.s.units.find(u=>u.id===a.id)
      const target=g.s.units.find(u=>u.id===a.target)
      const hit=target?.type==='leader'&&['attack','skill'].includes(a.kind)&&target.side&&
        (k===seat||(target.side+k)%map.players===seat)?
        {at,seat:k,unit:actor.id,type:M.stats(actor).name.zh,from:coord(actor),target:target.id,pos:coord(target),hp:target.hp}:null
      const row={i,at,a,from:actor&&coord(actor),bank:v&&resources(v),stage:event?.stage}
      if(event){
        assert.equal(k,seat)
        assert.deepEqual([r,a],[event.round,event.action])
        if(event.target){
          const u=v.units.find(t=>t.id===event.target)
          assert.deepEqual([u.type,u.hp,u.side],['leader',event.hp,event.side])
        }
      }
      const events=g.act(a)
      assert.ok(events)
      if(hit){
        hit.left=target.hp
        hit.actorLeft=actor.hp
        attacks.push(hit)
      }
      if(v){
        if(a.kind==='hireHero')hires.push({at,hero:a.hero,id:events.find(e=>e.kind==='recruit')?.id})
        if(g.side===seat&&g.s.phase==='playing'&&a.kind!=='end'){
          const w=visible()
          discover(w,at,'after')
          row.after=resources(w)
        }
        details.push(row)
      }
    }
    assert.deepEqual(g.result(),result)
    return {combat,first,hires,names,attacks,details,result}
  }finally{g.dispose()}
}
const examples=[
  [2966,1,'opening','contact'],[3110,1,'opening','contact'],
  [3115,0,'opening','contact'],[3308,0,'opening','contact'],
  [3061,0,'contact','eyes'],[3061,2,'contact','eyes'],
  [3061,0,'contact','flight'],[3061,1,'contact','flight']
]
const memo=new Map()
function example(i,j,a,b){
  const t=trials.get(i+'/'+j)
  const routes=[a,b].map(arm=>{
    const key=[i,j,arm].join('/')
    if(!memo.has(key)){
      const one=read(t,arm)
      memo.set(key,{hash:one.data.hash,trace:one.data.trace,...replay(t,one)})
    }
    return memo.get(key)
  })
  assert.equal(routes[0].combat,routes[1].combat)
  const start=differing(...routes.map(r=>r.trace))
  assert.equal(start.seat,j)
  assert.deepEqual(routes[0].details.filter(e=>e.i<start.offset).map(({stage,...row})=>row),
    routes[1].details.filter(e=>e.i<start.offset).map(({stage,...row})=>row))
  const out={i,j,a,b,start}
  for(const [n,arm] of [a,b].entries()){
    const {first,hires,names,attacks,details,result}=routes[n]
    const at=details.findIndex(r=>r.i===start.offset)
    const {winner,rounds,losses,outAt,lordHP}=result
    out[arm]={first,hires,names,attacks,winner,rounds,losses:losses[j],outAt:outAt[j],hp:lordHP[j],
      head:details.slice(Math.max(at-1,0),at+4)}
    if(process.argv.includes('--detail'))out[arm].actions=details
  }
  return out
}
const undo=installKnownForts(M)
try{
  for(const b of ['contact','eyes','reach','flight','flank','roam'])
    console.log(JSON.stringify(comparison(b==='contact'?'opening':'contact',b)))
  const filter=process.argv.indexOf('--map')
  const selected=examples.filter(args=>filter<0||args[0]===Number(process.argv[filter+1]))
  assert.ok(selected.length,'No archived example for that map')
  for(const args of selected)console.log(JSON.stringify(example(...args)))
  const traces=new Set([...memo.values()].map(t=>t.hash)).size
  console.log(JSON.stringify({pairs:selected.length,archives:memo.size,traces}))
}finally{undo()}
