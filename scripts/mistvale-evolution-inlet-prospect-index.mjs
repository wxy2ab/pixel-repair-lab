// Offline-only supplement. Reuse complete contact snapshots and never
// treat a driver's choice between existing games as an additional game.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readdirSync,readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as parent,readIndex,applyRows,combine,build as refresh} from './mistvale-evolution-inlet-contact-index.mjs'
import {summarize} from './mistvale-evolution-inlet-coverage.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'

const ids={
  'incense-matches':'75f095ad67d0bea86ae13e160c712085308874c585dc599f5cfd511dd3a29f39',
  'prospect-gap':'26c495e7d3eb3b669667cf8a41d4102e0d7199bb8057afd90f9d691f5a9eab90',
  'prospect-cases':'7b16516c3651c2a3067cff22dec5a7e0cf583560cf0789b01d985f12ab270ca0'
}
const revision=digest(readFileSync(new URL(import.meta.url),'utf8'))
export const root=join(home,'..','inlet-prospect-index',revision)
const directory=k=>join(home,k,ids[k])
const cases='prospect-cases',gap='prospect-gap',incense='incense-matches'
const series=join(home,'contact-series','4e622b80734b3ede1b7d390cb9b121e3db624589b3d36b65f4cd3c18a4de72f7')
const name=(plan,n)=>plan.diagnostic?'case-'+plan.seats[n].join('-'):'map-'+(n+1)
function count(k){
  const dir=directory(k),spec=get(dir,'plan')
  let n=0
  while(n<(spec.jobs??spec.seats).length&&existsSync(join(dir,name(spec,n)+'.json')))n++
  return n
}
function latest(n){
  const p=readdirSync(parent).filter(k=>/^checkpoint-.*\.json$/.test(k))
    .map(k=>get(parent,k.slice(0,-5))).sort((a,b)=>b.stats.attempts-a.stats.attempts)[0]
  const min=n?get(directory(gap),'plan').jobs[n-1].j+1:0
  return p&&p.baseCounts.gap>=min?p:refresh()
}
export function read(key){
  assert.match(key,/^[a-f0-9]{64}$/)
  const dir=join(root,key),plan=get(dir,'plan'),summary=get(dir,'summary')
  const before=readIndex(plan.parent),patch=get(dir,'patch')
  assert.deepEqual([digest(plan),plan.split,summary.key,digest(before),digest(patch)],
    [key,'search',key,plan.source,summary.patch])
  const records=applyRows(before,patch)
  assert.equal(digest(records),summary.records)
  const pending=records.filter(t=>!t.frontier.length).map(t=>[t.i,t.seat])
  assert.deepEqual(pending,get(dir,'pending'))
  assert.equal(digest(pending),summary.pending)
  return records
}
export function build(key){
  if(key)assert.match(key,/^[a-f0-9]{64}$/)
  const frozen=key?get(join(root,key),'plan'):null
  const counts=frozen?.counts??Object.fromEntries(Object.keys(ids).map(k=>[k,count(k)]))
  const origin=frozen?get(join(parent,frozen.parent),'summary'):latest(counts[gap])
  const records=readIndex(origin.key),lookup=new Map(records.map(t=>[t.i+'/'+t.seat,t]))
  assert.equal(digest(records),origin.records)
  const bySeat=new Map(),seals={},panel=get(series,'plan')
  for(const [k,id] of Object.entries(ids)){
    const dir=directory(k),spec=get(dir,'plan')
    assert.deepEqual([spec.revision,spec.split],[id,'search'])
    if(k===cases)assert.equal(spec.source,digest(panel))
    assert.ok(Number.isSafeInteger(counts[k])&&counts[k]>=0&&counts[k]<=(spec.jobs??spec.seats).length)
    let chain=digest(spec)
    for(let n=0;n<counts[k];n++){
      const page=name(spec,n),p=get(dir,page),i=p.i
      const d=k===cases?dir:join(dir,String(i))
      let map,arms,rows,stamp
      if(k===cases){
        const j=panel.jobs.findIndex(t=>t.map.i===i)
        map=panel.jobs[j].map
        assert.deepEqual([i,p.seat],spec.seats[n])
        assert.equal(p.source,digest(get(series,'map-'+(j+1))))
        rows=[p]
        arms=spec.arms
        stamp=digest(spec)
        chain=digest([chain,p])
      }else{
        const meta=get(d,'plan'),job=spec.jobs[n]
        map=meta.map
        stamp=digest(meta)
        assert.deepEqual([p.key,meta.chain,p.chain,meta.split,map.i],[stamp,chain,chain,'search',i])
        if(k===gap){
          rows=get(d,'rows')
          arms=spec.menu.slice(1)
          assert.deepEqual([job.map,p.n,p.hash,rows.map(r=>r.seat)],[map,n,digest(rows),map.seats])
        }else{
          rows=p.rows
          arms=spec.methods
          assert.deepEqual([meta.job,job.i,rows.map(r=>r.seat)],[job,i,job.seats])
        }
        chain=digest(p)
      }
      for(const row of rows){
        const old=lookup.get(i+'/'+row.seat)
        assert.ok(row.i===i&&old?.attempts.some(t=>t.label==='base'&&t.link===row.links.base&&t.hash===row.results.base.hash))
        if(!bySeat.has(old))bySeat.set(old,[])
        for(const label of arms){
          const {one,link}=verified(d,stamp,map,row.seat,label)
          const {early,out,...y}=row.results[label]
          assert.deepEqual([terminal(one.data,row.seat),link,one.data.repairs],[y,row.links[label],[]])
          bySeat.get(old).push({stream:k,page,label,y,link})
        }
      }
    }
    seals[k]=chain
  }
  const patch=records.filter(t=>bySeat.has(t)).map(t=>combine(t,bySeat.get(t)))
  const plan={revision,ids,counts,seals,parent:origin.key,source:origin.records,split:'search',usage:'offline-only'}
  const tag=digest(plan),dir=join(root,tag)
  if(key)assert.equal(tag,key)
  const all=applyRows(records,patch),stats=summarize(all)
  const pending=all.filter(t=>!t.frontier.length).map(t=>[t.i,t.seat])
  const summary={key:tag,parent:origin.key,baseCounts:origin.baseCounts,counts,records:digest(all),
    patch:digest(patch),pending:digest(pending),stats}
  for(const [k,v] of Object.entries({plan,patch,pending,summary}))save(dir,k,v,!!key)
  assert.deepEqual(summarize(read(tag)),stats)
  return summary
}
async function follow(){
  const done=lock(root)
  try{
    for(;;){
      const g=count(gap),c=count(cases)
      const mark='checkpoint-'+Math.floor(g/4)+'-'+Number(g>=13)+'-'+Number(g===26)+'-'+Number(c===6)
      if(!existsSync(join(root,mark+'.json'))){
        const summary=build()
        save(root,mark,summary)
        console.log(JSON.stringify(summary))
      }
      if(g===26&&c===6||![gap,cases].some(k=>alive(directory(k))))break
      await wait(30000)
    }
  }finally{done()}
}
if(import.meta.main){
  if(process.argv[2]==='--follow')await follow()
  else console.log(JSON.stringify(build(process.argv[2])))
}
