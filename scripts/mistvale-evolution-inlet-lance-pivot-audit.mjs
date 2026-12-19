// Read-only SEARCH audit. Do not import the game engine or invoke a policy.
// Freeze the exact prefix: pivot-forks continues writing later visits.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {basename,join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {setPriority,constants} from 'node:os'
import {home,grid,digest,get} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
const root=join(home,'pivot-forks','a771452e70895e0d22aa82fa7ce6a09ae310b6decd45c5a1c0fd4d42db2102d1')
const pivot=join(home,'pivot-data','51c98ce13f5132c16e0bd76bdbab1c2f6b67a7a6ff89fa7ea00c8641036ace05')
const forecast=join(home,'shoal-forecast','603df8fe5c8755b03a32ba6ea47863ca68b2feb16cc8a2ddba0ad2b01c5cd84d')
const parent='b099869d62ba98fbe3e2b254e38195374271059443bffc87e019f0c1815163e0'
export const frozen=Object.freeze({through:1347,seal:'06bd94819cf12547d53f4040968d4fd00d9454df0b103f36246ecfda193d61f1'})
const planHash='39e58a7835172ca13aa711eb0acc3b1026cd01fcbb8271417173f7daecc03c6c'
const tails=['base','guild','line'],openings=['caravan','foundry']
const id=t=>t.i+'/'+t.seat
const period=t=>t.index<=200?'train':t.index<=204?'cal':'gridReview'
const outcome=(d,seat)=>({hash:d.hash,win:d.result.winner===seat,winner:d.result.winner,
  timeout:d.result.reason==='timeout',rounds:d.result.rounds,losses:d.result.losses[seat],actions:d.trace.length})

function boards(plan){
  const summary=get(pivot,'summary'),policy=get(pivot,'plan'),records=new Map()
  eq([digest(summary),summary.plan,policy.split,summary.pages.length],[plan.source,digest(policy),'search',27])
  for(const [j,h] of summary.pages.entries()){
    const index=184+j,page=get(pivot,'batch-'+index),stamp=get(grid,'batch-'+index)
    eq([digest(page),page.index,page.hash,page.grid,page.rows.length],[h,index,digest(page.rows),stamp,72])
    const dir=join(grid,String(index),stamp.grid),spec=get(dir,'plan'),rows=get(dir,'rows')
    eq([digest(spec),spec.parent,spec.config.split,spec.index,digest(rows)],
      [stamp.grid,parent,'search',index,stamp.hash])
    for(const t of page.rows){
      const n=spec.tasks.findIndex(q=>id(q)===id(t)),task=spec.tasks[n],row=rows[n]
      const m=spec.maps.find(q=>q.i===t.i)
      eq([t.index,Math.floor(t.i/36),t.terrain,t.race,t.rule,t.invest.round,t.results,id(row)],
        [index,index,m.terrain,m.config.races[t.seat],m.config.victory,1,row.results,id(t)])
      assert.ok(m.config.townLimits?.actions&&m.config.seed>0&&m.config.seed<0x80000000)
      assert.ok(!records.has(id(t)))
      records.set(id(t),{t,m,task,row,spec,dir,key:stamp.grid})
    }
  }
  eq(records.size,1944)
  return records
}

// Validate both archive links, the recorded action hash and the terminal
// label. Replay legality was checked by the original producer, not here.
function trace(dir,key,m,role,arm,link,seat,y){
  const file=join(dir,'games',[m.i,role??'all',arm].join('-')+'.json.gz')
  const a=JSON.parse(gunzipSync(readFileSync(file))),{request,one,receipt}=a,d=one.data
  eq([request,a.link,digest([request,one,receipt])],[digest([key,m.i,m.terrain,role,arm]),link,link])
  eq([d.terrain,d.repairs,receipt.hash,receipt.n,receipt.repairs],[m.terrain,[],d.hash,d.trace.length,0])
  const hash=createHash('sha256'),count=m.seats.map(()=>0)
  for(const action of d.trace){hash.update(JSON.stringify(action)+'\n');count[action[0]]++}
  eq([hash.digest('hex'),count,outcome(d,seat)],[d.hash,d.result.commands,y])
  eq(y.win&&!y.timeout,y.win)
  return one
}
function original({m,t,task,spec,row,dir,key},arm){
  const source=task.items.find(q=>q.arm===arm)
  eq(source.from,arm)
  if(source.link){
    eq(source.link,row.links[arm])
    key=spec.stamp.key
    dir=join(home,'resume',parent,String(t.index),key)
  }
  return trace(dir,key,m,arm==='base'?null:t.seat,arm,row.links[arm],t.seat,t.results[arm])
}

export function boundary(d,seat){
  const cut=d.trace.findIndex(([k,r])=>k===seat&&r===5)
  return {cut,prefix:cut<0?null:digest(d.trace.slice(0,cut))}
}
export function samePrefix(before,after,seat,offset,first){
  assert.ok(Number.isSafeInteger(offset)&&offset>0)
  eq([after.combat,after.terrain],[before.combat,before.terrain])
  eq([boundary(before,seat).cut,boundary(after,seat).cut],[offset,offset])
  eq(after.trace.slice(0,offset),before.trace.slice(0,offset))
  if(first)eq(after.trace[offset][2],first)
}
// Only public information is present under input. Keep every arm in a
// fixed order even when the offline search tried the likely winner first.
export function sample(t,opening,snap,prefix,offset,result){
  eq(Object.keys(result).sort(),['base','continue','guild','line'])
  assert.ok(openings.includes(opening))
  eq([t.invest.round,snap.x.round],[1,5])
  assert.ok([snap.x,snap.stats].every(q=>Object.values(q).every(Number.isFinite)))
  const {index,i,seat,terrain,rule,race,invest}=t
  return {index,i,seat,terrain,prefix,offset,input:{opening,rule,race,invest,
    enlist:{x:snap.x,stats:snap.stats,preview:snap.preview}},
    results:Object.fromEntries(['continue',...tails].map(a=>[a,result[a]]))}
}

function laterBoards(){
  const plan=get(forecast,'plan'),stamp=get(forecast,'stamp'),keys=new Set()
  eq([plan.split,digest(plan)],['search',stamp.plan])
  let chain=digest(stamp)
  for(let b=1;b<=9;b++){
    const rows=get(forecast,'rows-'+b),s=get(forecast,'closed-'+b)
    eq([s.b,s.chain,s.rows],[b,chain,digest(rows)])
    chain=digest(s)
    for(const t of rows)if(t.c.slots)keys.add(t.terrain)
  }
  eq([chain,keys.size],['54bf6ba6675aee10e8bf6466357df012274d9a095062cda4159e30a1765917df',216])
  return keys
}
export function summary(rows){
  const count=f=>rows.filter(f).length
  const group=Map.groupBy(rows,t=>t.terrain)
  const score={seats:rows.length,uniqueSeats:new Set(rows.map(id)).size,maps:group.size,
    fullSeatMaps:[...group.values()].filter(rs=>new Set(rs.map(r=>r.seat)).size===rs[0].input.invest.players).length}
  const a=t=>t.results.continue
  score.baselineWins=count(t=>a(t).win)
  score.baselineTimeouts=count(t=>a(t).timeout)
  score.rescuable=count(t=>!a(t).win&&tails.some(k=>t.results[k].win))
  score.atRisk=count(t=>a(t).win&&tails.some(k=>!t.results[k].win))
  for(const k of tails){
    const b=t=>t.results[k]
    const gained=count(t=>!a(t).win&&b(t).win),lost=count(t=>a(t).win&&!b(t).win)
    score[k]={wins:count(t=>b(t).win),gained,lost,net:gained-lost,
      timeouts:count(t=>b(t).timeout),newTimeouts:count(t=>!a(t).timeout&&b(t).timeout),
      identical:count(t=>a(t).hash===b(t).hash)}
  }
  return score
}

// The returned rows require three actually executed R5 alternatives.
// Identical-prefix aliases are checked separately and excluded from training.
export function read({through,seal}=frozen){
  assert.ok(Number.isSafeInteger(through)&&through>=1&&through<=3888)
  assert.match(seal,/^[0-9a-f]{64}$/)
  const plan=get(root,'plan')
  eq([digest(plan),plan.revision,plan.split,plan.usage],[planHash,basename(root),'search','offline-only'])
  const records=boards(plan),later=laterBoards(),seen=new Set(),rows=[],reused=[]
  const counts=Object.fromEntries(openings.map(k=>[k,{jobs:0,missing:0,original:0,repeat:0,noView:0}]))
  let chain=digest(plan)
  for(let n=1;n<=through;n++){
    const page=get(root,'visit-'+n),dir=join(root,'job-'+n),meta=get(dir,'plan'),job=plan.jobs[n-1]
    eq([page.chain,meta.chain,meta.job,page.job,meta.split,digest(meta)],[chain,chain,job,job,'search',page.key])
    chain=digest(page)
    const {arm,seat}=job,r=records.get(id(job)),{t,m,row}=r,stats=counts[arm]
    stats.jobs++
    eq([meta.link,job.pass],[row.links[arm],+(n>1944)])
    const one=original(r,arm),{cut,prefix}=boundary(one.data,seat),key=id(job)+'/'+prefix
    const reason=cut<0?'no-turn-five':prefix===t.enlist?.prefix?'original':seen.has(key)?'repeat':null
    eq([meta.cut,meta.prefix,meta.reason,page.marks.map(v=>v.label)],[cut,prefix,reason,meta.order.map(v=>v.arm)])
    seen.add(key)
    const result={continue:t.results[arm]}
    if(reason){
      eq([page.marks,meta.snap],[[],null])
      if(reason==='no-turn-five'){stats.missing++;continue}
      if(reason==='repeat'){stats.repeat++;continue}
      stats.original++
      // These tails came from the old baseline, not from pivot-forks.
      for(const k of tails){
        const branch=original(r,k)
        samePrefix(one.data,branch.data,seat,cut,t.enlist.preview[k])
        result[k]=t.results[k]
      }
      reused.push(sample(t,arm,t.enlist,prefix,cut,result))
      continue
    }
    eq(page.marks.map(v=>v.label).sort(),tails)
    for(const {label,link,y} of page.marks){
      const branch=trace(dir,page.key,m,seat,label,link,seat,y)
      samePrefix(one.data,branch.data,seat,cut,meta.snap?.preview[label])
      result[label]=y
    }
    if(!meta.snap){stats.noView++;continue}
    rows.push(sample(t,arm,meta.snap,prefix,cut,result))
  }
  eq(chain,seal)
  const byOpening=Object.fromEntries(openings.map(arm=>{
    const rs=rows.filter(t=>t.input.opening===arm)
    return [arm,{...summary(rs),reused:summary(reused.filter(t=>t.input.opening===arm))}]
  }))
  const byPeriod=Object.fromEntries(['train','cal','gridReview'].map(k=>[k,summary(rows.filter(t=>period(t)===k))]))
  const seats=Map.groupBy(rows,id)
  const report={through,seal,rows:digest(rows),counts,all:summary(rows),byOpening,byPeriod,
    bothOpenings:[...seats.values()].filter(rs=>new Set(rs.map(t=>t.input.opening)).size===2).length,
    overlap:{grid:rows.filter(t=>records.get(id(t)).t.terrain===t.terrain).length,
      originalPrefix:rows.filter(t=>records.get(id(t)).t.enlist?.prefix===t.prefix).length,
      series:rows.filter(t=>later.has(t.terrain)).length}}
  return {rows,report}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const [n,seal,...extra]=process.argv.slice(2)
  assert.ok(!extra.length&&!!n===!!seal)
  console.log(JSON.stringify(read(n?{through:Number(n),seal}:frozen).report,null,2))
}
