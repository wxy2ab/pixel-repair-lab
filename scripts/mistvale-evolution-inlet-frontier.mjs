// One offline training catalogue. All attempts keep their provenance.
// Do not use branch selection or post-game labels as player observations.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {home,get,digest,save,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

const revisions={
  lessons:'22f5a1f3aae9066d3f45f65f12eb7f12df9b73a5f0a0e3ba216b063929affbcc',
  'gap-retry':'1ea8f7e15b102a9c37398c0fdd6eb6ec6be1202b12a7bc1e03dc1127d2f0bbd8',
  closure:'24b84aceabe6cde361112bd74781b80ee1be94ec6d9f3c4ec319ec05c472fa59',
  rally:'923c97f147a50c96b6b727053bbcf2a3f43e5ce5d0580972710d2731e1f2fd8e',
  'rally-series':'c4a0466ac4f7889da7e6e9e579f208be6a7ff543baff5036e24a83047aa71898'
}
const paths=Object.fromEntries(Object.entries(revisions).map(([k,id])=>[k,join(home,k,id)]))
const streams=['variety','gap','polish','revisit','closure','gap-retry','rally','rally-series']
const root=join(home,'..','inlet-frontier')
const revision=digest(readFileSync(new URL(import.meta.url),'utf8'))
function source(k){return paths[k]??join(paths.lessons,k)}
const prefix=k=>k==='revisit'?'batch-':k==='polish'||k==='closure'?'visit-':k==='rally'?'page-':'map-'
function scope(){
  const counts={}
  for(const k of streams){
    const keys=new Set(readdirSync(source(k)))
    let n=0
    while(keys.has(prefix(k)+(n+(k==='revisit'?184:1))+'.json'))n++
    counts[k]=n
  }
  // The raw players can be slightly ahead of the verified export.
  counts['gap-retry']=Math.min(counts.gap,counts['gap-retry'])
  while(counts.rally&&get(paths.rally,'page-'+counts.rally).n>counts.gap)counts.rally--
  if(counts.gap<15)counts.rally=0
  return counts
}
export function indexSeat(records){
  const unique=new Map(),attempts=[]
  for(const {y,...from} of records){
    const hash=y.hash
    if(unique.has(hash))assert.deepEqual(unique.get(hash),y,'Conflicting outcome for a single trace')
    attempts.push({...from,hash,weight:Number(!unique.has(hash))})
    unique.set(hash,y)
  }
  const traces=[...unique.values()],wins=traces.filter(t=>t.win)
  const keep=wins.filter(w=>!wins.some(v=>improves(w,v)))
  const origin=records.filter(r=>['grid','variety','gap'].includes(r.stream)&&r.y.win)
  const original=origin.some(r=>r.y.win)
  const prior=origin.filter(t=>!origin.some(v=>improves(t.y,v.y)))
  return {attempts,traces,frontier:keep.map(t=>t.hash),original,
    rescued:!original&&wins.length>0,improved:prior.some(t=>keep.some(v=>improves(t.y,v)))}
}
export function catalogue(counts){
  const arenas=new Map(),seats=new Map(),terrain=new Set(),pages=[]
  function register(m,group){
    const {i,players}=m
    assert.ok(!arenas.has(i)&&!terrain.has(m.terrain)&&m.config.seed>0&&m.config.seed<0x80000000)
    assert.deepEqual(m.seats,Array.from({length:players},(_,k)=>k))
    terrain.add(m.terrain)
    arenas.set(i,{i,players,terrain:m.terrain,group})
    for(const seat of m.seats)seats.set(i+'/'+seat,[])
  }
  function add(i,seat,y,link,label,stream,page){
    const list=seats.get(i+'/'+seat)
    assert.ok(list&&y.hash.length===64&&link.length===64)
    assert.equal(y.win,y.winner===seat)
    list.push({y,link,label,stream,page})
  }
  function multi(t,i,stream,page){
    for(const [arm,y] of Object.entries(t.results))add(i,t.seat,y,t.links[arm],arm,stream,page)
  }
  for(let j=184;j<=210;j++){
    const name='batch-'+j,b=get(grid,name),dir=join(grid,''+j,b.grid),p=get(dir,'plan'),rows=get(dir,'rows')
    assert.deepEqual([p.index,p.config.split,digest(p),digest(rows)],[j,'search',b.grid,b.hash])
    pages.push(['grid',name,digest(b)])
    for(const m of p.maps)register(m,'grid')
    for(const t of rows)multi(t,t.i,'grid',name)
  }
  for(const stream of streams){
    const d=source(stream)
    for(let n=1;n<=counts[stream];n++){
      const name=prefix(stream)+(stream==='revisit'?n+183:n),p=get(d,name)
      pages.push([stream,name,digest(p)])
      if(!paths[stream]){
        const upstream=join(home,stream,p.source),stamp=get(upstream,name)
        assert.deepEqual([p.name,p.k,p.split,p.chain],[stream,name,'search',digest(stamp)])
        if(stream==='gap'||stream==='variety'){
          const raw=get(join(upstream,''+stamp.i),'plan')
          assert.deepEqual([raw.split,digest(raw)],['search',stamp.key])
          register(raw.map,stream)
        }
        for(const t of p.rows)add(t.i,t.seat,t.y,t.link,t.label,stream,name)
      }else if(stream==='closure'){
        const {i,seat}=p.job,folder=join(d,i+'-'+seat)
        const trials=p.labels.map(label=>get(folder,label))
        assert.equal(digest(trials),p.hash)
        for(const t of trials)add(i,seat,t.after,t.link,t.label,stream,name)
      }else if(stream==='gap-retry'){
        const dir=join(d,''+p.i),rows=get(dir,'rows'),plan=get(dir,'plan')
        assert.deepEqual([digest(plan),digest(rows),plan.split,plan.map.terrain],
          [p.key,p.hash,'search',arenas.get(p.i).terrain])
        for(const t of rows)multi(t,p.i,stream,name)
      }else{
        const rally=stream==='rally',dir=join(d,''+(rally?p.n:p.i))
        const batch=get(dir,rally?'records':'rows')
        assert.equal(digest(batch),p.hash)
        if(rally)assert.equal(batch.stamp.i,p.i)
        else assert.equal(get(dir,'plan').source,get(grid,'batch-'+p.index).grid)
        for(const t of batch.rows){
          assert.equal(t.i,p.i)
          // Reused base paths represent no further training example.
          assert.ok(seats.get(t.i+'/'+t.seat).some(r=>r.y.hash===t.results.base.hash))
          multi(t,p.i,stream,name)
        }
      }
    }
  }
  const result=[],stats={}
  for(const {i,players,group} of arenas.values()){
    const summary=stats[group]??={maps:0,seats:0,records:0,unique:0,wins:0,frontier:0,
      original:0,rescued:0,improved:0,unresolved:0}
    summary.maps++
    for(let seat=0;seat<players;seat++){
      const rows=seats.get(i+'/'+seat)
      assert.ok(rows.some(t=>t.stream===group&&t.label==='base'))
      const data=indexSeat(rows)
      summary.seats++
      summary.records+=rows.length
      summary.unique+=data.traces.length
      summary.wins+=data.traces.filter(t=>t.win).length
      summary.frontier+=data.frontier.length
      summary.original+=Number(data.original)
      summary.rescued+=Number(data.rescued)
      summary.improved+=Number(data.improved)
      summary.unresolved+=Number(!data.frontier.length)
      result.push({i,seat,...data})
    }
  }
  return {result,stats,pages,maps:[...arenas.values()]}
}
export function build(verifyKey){
  if(verifyKey)assert.match(verifyKey,/^[a-f0-9]{64}$/)
  const counts=verifyKey?get(join(root,verifyKey),'plan').counts:scope()
  const {result,stats,pages,maps}=catalogue(counts)
  const plan={revision,revisions,counts,pages,split:'search',usage:'offline-only',grid:grid.split(/[\\/]/).at(-1)}
  const key=digest(plan),dir=join(root,key)
  if(verifyKey)assert.equal(key,verifyKey)
  const pending=result.filter(t=>!t.frontier.length).map(t=>[t.i,t.seat])
  const summary={key,counts,stats,maps:digest(maps),records:digest(result),pending:digest(pending)}
  for(const [file,body] of Object.entries({plan,maps,records:result,pending,summary}))save(dir,file,body,!!verifyKey)
  return summary
}
if(import.meta.main)console.log(JSON.stringify(build(process.argv[2])))
