// Offline training labels only. No game runtime, policy changes or rollouts.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {gunzipSync} from 'node:zlib'

const sha=()=>createHash('sha256')
const positive=n=>Number.isSafeInteger(n)&&n>0

function activity(trace,offset,seat,start,horizon){
  const promoted=new Set(),active=new Set(),attackers=new Set(),shots=new Set()
  for(let i=offset;i<trace.length;i++){
    const [k,round,a]=trace[i]
    if(round>=start+horizon)break
    if(k!==seat||round<start)continue
    if(a.kind==='promote')promoted.add(a.id)
    if(a.kind!=='attack')continue
    if(promoted.has(a.id))active.add(a.id)
    attackers.add(a.id)
    shots.add(a.id+'/'+round)
  }
  // One unit firing three times this round gets no repeat credit. The same
  // unit firing on three distinct turns gets two additional active turns.
  return {promotedAttackers:active.size,repeatTurns:shots.size-attackers.size,
    promotions:promoted.size}
}

// Include every direct child, including no-ops and duplicates from the other
// searcher. Do not compare a later, edited trajectory to the unedited root.
// A missing observation window cannot be treated as zero growth.
export function growthDeltas(row,horizon=8){
  assert.ok(positive(horizon),'Invalid observation horizon')
  const {config,seat,root,trace}=row
  assert.ok(positive(config.seed)&&config.seed<0x80000000,'Expected a training seed')
  if(row.split!==undefined)assert.equal(row.split,'search')
  assert.ok(Number.isInteger(seat)&&seat>=0&&seat<config.sides,'Invalid seat')
  assert.ok(Array.isArray(trace)&&trace.length&&root.hash&&positive(root.turns),'Missing training trace')
  const records=[]
  for(const [arm,path] of [['main',row],['probe',row.probe]]){
    if(!path)continue
    assert.equal(path.config.seed,config.seed)
    assert.equal(path.seat,seat)
    assert.equal(path.root.hash,root.hash,'Search roots differ')
    for(const [trial,r] of path.trials.entries()){
      if(r.parent!==-1)continue
      assert.equal(r.baseline.hash,root.hash,'Wrong root comparison')
      const {offset,round,kind,at,choice,after,suffix}=r
      assert.ok(Number.isSafeInteger(at)&&at>=0&&positive(round)&&positive(after.turns))
      assert.ok(Number.isSafeInteger(offset)&&offset>=0&&offset<trace.length&&
        trace[offset][0]===seat&&trace[offset][1]===round&&
        suffix?.[0]?.[0]===seat&&suffix[0][1]===round,'Invalid branch offset')
      assert.ok(typeof root.win==='boolean'&&typeof after.win==='boolean')
      const available=Math.min(root.turns,after.turns)-round+1
      let delta=null
      if(available>=horizon){
        const base=activity(trace,offset,seat,round,horizon)
        const alt=activity(suffix,0,seat,round,horizon)
        delta=Object.fromEntries(Object.keys(base).map(k=>[k,alt[k]-base[k]]))
      }
      records.push({arm,trial,kind,at,choice,round,available,
        label:{swing:Number(after.win)-Number(root.win),delta}})
    }
  }
  return records
}

// Select one strategic decision per map *before* inspecting its outcomes.
// Break ties by main search first, then by recorded trial order. A short
// suffix never causes a different, later branch to enter the sample.
export function summarizeGrowth(rows,horizon=8){
  assert.ok(positive(horizon))
  const seen=new Set()
  const counts=()=>({aligned:0,opposed:0,tied:0})
  const result={horizon,maps:0,directBranches:0,strategyMaps:0,shortWindow:0,
    eligible:0,flips:0,gained:0,lost:0,
    signals:{promotedAttackers:counts(),repeatTurns:counts(),promotions:counts()}}
  for(const row of rows){
    const seed=row.config.seed
    assert.ok(!seen.has(seed),'Repeated training map')
    seen.add(seed)
    result.maps++
    const records=growthDeltas(row,horizon)
    result.directBranches+=records.length
    let first
    for(const r of records)if(r.kind==='strategy'&&(!first||r.at<first.at))first=r
    if(!first)continue
    result.strategyMaps++
    const {swing,delta}=first.label
    if(!delta){result.shortWindow++;continue}
    result.eligible++
    if(!swing)continue
    result.flips++
    result[swing>0?'gained':'lost']++
    for(const [key,value] of Object.entries(delta)){
      const direction=swing*value
      result.signals[key][direction>0?'aligned':direction<0?'opposed':'tied']++
    }
  }
  return result
}

// Hash the ordered JSON array just as the trainer does, keeping only one
// compressed record and its parsed row in memory. Only read search files.
function* verifiedRows(book,load){
  assert.ok(positive(book.maps)&&book.hashes?.search,'Missing completed search manifest')
  const hash=sha().update('[')
  for(let i=0;i<book.maps;i++){
    const record=load(i),{row}=record
    assert.equal(row.i,i,'Wrong training map order')
    const json=JSON.stringify(row)
    assert.equal(sha().update(json).digest('hex'),record.hash,'Damaged training record')
    if(i)hash.update(',')
    hash.update(json)
    yield row
  }
  assert.equal(hash.update(']').digest('hex'),book.hashes.search,'Training search hash mismatch')
}

export function verifiedGrowth(book,load){
  const summary=summarizeGrowth(verifiedRows(book,load))
  return {stage:book.stage,search:book.hashes.search,...summary}
}

export function auditGrowth(stage){
  assert.ok(positive(stage)&&stage<=65535,'Expected a completed river stage')
  const dir=new URL('../training/mistvale/evolution/river/stage-'+String(stage).padStart(6,'0')+'/',import.meta.url)
  const book=JSON.parse(readFileSync(new URL('summary.json',dir),'utf8'))
  assert.equal(book.stage,stage)
  return verifiedGrowth(book,i=>JSON.parse(gunzipSync(readFileSync(new URL('search/'+i+'.json.gz',dir)))))
}

if(import.meta.main){
  const {values}=parseArgs({options:{stage:{type:'string',default:'3'}}})
  console.log(JSON.stringify(auditGrowth(Number(values.stage)),null,2))
}
