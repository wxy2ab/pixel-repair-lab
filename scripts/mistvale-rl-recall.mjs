// Replay the archived SEARCH behavior labels, without choosing any new moves.
// The unassisted draw never sees the target. A separate stream reproduces
// the exact BC draw before its optional replacement and checks every menu.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createReadStream,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createInterface} from 'node:readline'
import {createGunzip} from 'node:zlib'
import {get,digest,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {actionKey,menu,newTurn,record,sample,random} from './mistvale-rl-menu.mjs'

const version='45a439a05f92c31c920fc698b0e0b28f98649eeca19f3d41cfe912975b13b295'
const root=join(home,'../rl',version)
const output=join(home,'../../../../.local-data/mistvale-rl/recall')
const eq=assert.deepEqual

// Probability of inclusion for a specific raw candidate. One mandatory
// draw per non-end kind, then uniform draws from the remaining pool.
export function probability(all,target,cap){
  if(!target||!all.includes(target))return 0
  if(all.length<=cap||target.kind==='end')return 1
  const groups=new Map()
  for(let i=1;i<all.length;i++){
    const {kind}=all[i]
    groups.set(kind,(groups.get(kind)??0)+1)
  }
  const n=groups.get(target.kind),slots=cap-1
  if(groups.size>=slots)return [...groups.keys()].indexOf(target.kind)<slots?1/n:0
  return 1/n+(1-1/n)*(slots-groups.size)/(all.length-1-groups.size)
}

const counts=()=>({labels:0,full:0,natural:0,expected:0,emitted:0,forced:0})
const add=(dst,row)=>{for(const k in dst)dst[k]+=row[k]}
const rate=(a,b)=>b?a/b:null
function report(s){
  return {...s,missing:s.labels-s.full,fullRate:rate(s.full,s.labels),
    naturalRate:rate(s.natural,s.labels),expectedRate:rate(s.expected,s.labels),
    forcedRate:rate(s.forced,s.emitted)}
}
export function summary(rows){
  const total=counts(),byKind={},byOp={}
  for(const {all,kinds,ops} of rows){
    add(total,all)
    for(const [k,v] of Object.entries(kinds))add(byKind[k]??=counts(),v)
    for(const [k,v] of Object.entries(ops))add(byOp[k]??=counts(),v)
  }
  const rates=obj=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,report(v)]))
  return {all:report(total),kinds:rates(byKind),ops:rates(byOp)}
}
function note(hash,{i,k,r,raw,chosen,options}){
  hash.update(JSON.stringify([i,k,r,raw,chosen,options])+'\n')
}
export function meter(seed,cap){
  const rand=random(seed),paired=random(seed),hash=createHash('sha256')
  const all=counts(),kinds={},ops={}
  function step(candidates,a,i,k,r){
    // One continuous, unassisted stream, even for labels outside the menu.
    const slate=sample(candidates,rand,cap)
    const key=actionKey(a),target=candidates.find(b=>actionKey(b)===key)
    const row={labels:1,full:Number(!!target),natural:Number(slate.includes(target)),
      expected:probability(candidates,target,cap),emitted:0,forced:0}
    // BC skipped missing labels and singletons. Reconstruct its exact
    // draw only for verification, never feeding labels back to rand.
    if(target&&candidates.length>1){
      row.emitted=1
      const options=sample(candidates,paired,cap)
      let chosen=options.indexOf(target)
      if(chosen===-1){
        row.forced=1
        chosen=1+Math.floor(paired()*(cap-1))
        options[chosen]=target
      }
      note(hash,{i,k,r,raw:candidates.length,chosen,options})
    }
    add(all,row);add(kinds[a.kind]??=counts(),row)
    if(a.kind==='economy')add(ops[a.op]??=counts(),row)
  }
  return {step,finish:()=>({...summary([{all,kinds,ops}]),menus:hash.digest('hex')})}
}
async function archivedMenus(dir,expected){
  const path=join(dir,'observations.gz')
  eq(digest(readFileSync(path).toString('base64')),expected)
  const hash=createHash('sha256')
  const input=createReadStream(path).pipe(createGunzip())
  for await(const line of createInterface({input,crlfDelay:Infinity}))note(hash,JSON.parse(line))
  return hash.digest('hex')
}
async function analyze({M,mask},mapAt,replay,traceHash,j,cap){
  const m=mapAt(j),dir=join(root,'history',String(j))
  const {meta,data,stats,digest:obs}=get(dir,'episode')
  eq([meta.mode,meta.start,meta.j,meta.terrain,meta.revision,meta.cap,meta.seed],
    ['bc',1,j,m.terrain,version,cap,20771+j])
  eq(traceHash(data.trace),data.hash)
  const states=m.seats.map(()=>({})),counter=meter(meta.seed,cap)
  replay(M,mask,m,{...data,repairs:[]},()=>true,(v,a,i,k,r)=>{
    const s=states[k]
    if(s.r!==r){s.r=r;s.turn=newTurn(v)}
    counter.step(menu(M,v,s.turn),a,i,k,r)
    record(s.turn,a)
  })
  const row=counter.finish()
  eq([row.all.labels,row.all.full,row.all.emitted],[stats.total,stats.covered,stats.n])
  for(const [k,v] of Object.entries(row.kinds))
    eq([v.emitted,v.missing],[stats.kinds[k]??0,stats.missed[k]??0])
  eq(row.menus,await archivedMenus(dir,obs))
  return {j,hash:data.hash,observations:obs,...row}
}
export async function run(indices=[]){
  const schedule=get(root,'schedule'),{warm,cap}=schedule
  eq([schedule.split,schedule.version,warm,cap],['search',version,[102,94,53,48,49,50],48])
  const maps=indices.length?indices:warm
  assert.ok(maps.every(j=>warm.includes(j))&&new Set(maps).size===maps.length)
  const {mapAt}=await import('./mistvale-rl-arena.mjs')
  const {runtime}=await import('./mistvale-evolution-inlet-ladder-arena-game.mjs')
  const {replay}=await import('./mistvale-evolution-inlet-selfplay-replay.mjs')
  const {traceHash}=await import('./mistvale-evolution-rescue.mjs')
  const rt=runtime(),rows=[]
  try{
    for(const j of maps){
      const row=await analyze(rt,mapAt,replay,traceHash,j,cap)
      rows.push(row)
      console.log(JSON.stringify({j,...row.all}))
    }
  }finally{rt.close()}
  const report={version,cap,split:'search',maps,rows,
    warm:summary(rows.filter(x=>x.j!==50)),held:summary(rows.filter(x=>x.j===50))}
  const key=digest(report)
  save(output,key,report)
  console.log(JSON.stringify({file:join(output,key+'.json'),warm:report.warm.all,held:report.held.all}))
  return report
}
if(import.meta.main)await run(process.argv.slice(2).map(Number))
