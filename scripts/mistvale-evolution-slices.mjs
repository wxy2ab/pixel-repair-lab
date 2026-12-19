// Read-only analysis of completed development panels. No arena runner, replay,
// training state, or live policy fingerprint is needed to verify an archive.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {gunzipSync} from 'node:zlib'
import {schedule} from './mistvale-evolution-arena.mjs'
import {summarize} from './mistvale-evolution-arena-stats.mjs'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {summary as endings} from './mistvale-v138-maps.mjs'

const training=fileURLToPath(new URL('../training/mistvale/',import.meta.url))
const fullFog=c=>c.fog==='all'
const strict=c=>['actions','build','trade','train','craft'].every(k=>c.townLimits?.[k]===1)
const eliminate=c=>c.victory==='eliminate'
const criteria={fullFog,strictEconomy:strict,strictCity:c=>strict(c)&&c.mode==='city',
  fullFogStrict:c=>fullFog(c)&&strict(c),eliminate}

function archive(dir){
  const frozen=read(join(dir,'frozen.json'))
  const {settings,candidate,baseline,source}=frozen
  assert.equal(settings.split,'dev','Only development panels can be analyzed')
  const summary=read(join(dir,'summary.json')),key=digest(frozen)
  assert.equal(summary.complete,true,'Incomplete panel')
  assert.equal(summary.key,key,'Changed frozen panel')
  const jobs=schedule(settings),games=join(dir,'games'),hashes=[]
  assert.equal(readdirSync(games).filter(s=>s.endsWith('.json.gz')).length,jobs.length,'Unexpected game count')
  const rows=jobs.map((job,i)=>{
    const file=join(games,String(i).padStart(7,'0')+'.json.gz')
    const record=JSON.parse(gunzipSync(readFileSync(file)))
    assert.equal(record.key,key,'Wrong panel in '+file)
    assert.equal(record.hash,digest(record.row),'Changed game in '+file)
    const {orders,...row}=record.row
    assert.deepEqual(row.job,job,'Wrong schedule in '+file)
    const counts=job.config.races.map(()=>0)
    for(const [k] of orders){
      assert.ok(Number.isInteger(k)&&k>=0&&k<counts.length,'Invalid seat in '+file)
      counts[k]++
    }
    assert.deepEqual(counts,row.result.commands,'Wrong command counts in '+file)
    hashes.push(record.hash)
    return row
  })
  const records=digest(hashes)
  assert.equal(summary.records,records,'Changed game manifest')
  assert.deepEqual(summary,{complete:true,key,settings,candidateHash:digest(candidate),
    baselineHash:digest(baseline),records,...summarize(rows,settings)},'Changed arena summary')
  return {rows,summary,source,baseline:typeof baseline==='string'?baseline:summary.baselineHash}
}

// The arena supplies one reference game per stream. Count its endings once
// per matched physical seat so both arms have exactly the same denominator.
function metrics(stats,rows,include){
  if(!stats)return null
  const candidate=[],base=[]
  let ref
  for(const {job:{seat,config},result} of rows){
    if(seat===-1)ref=result
    else if(include(config)){
      candidate.push({result,seat})
      base.push({result:ref,seat})
    }
  }
  function arm(sample,expected){
    const {games,wins,timeouts,activeTimeouts,majorityTimeouts}=endings(sample)
    assert.deepEqual([games,wins,timeouts],[stats.games,expected.wins,expected.timeouts])
    return {...expected,activeTimeouts,majorityTimeouts}
  }
  return {...stats,candidate:arm(candidate,stats.candidate),base:arm(base,stats.base),
    timeoutReduction:stats.base.timeouts?1-stats.candidate.timeouts/stats.base.timeouts:null}
}

// summarize expects complete 2/3/4-player blocks. Keep all games for each
// matching index, renumber only the block index and take just the requested
// player count. No rotations or streams are discarded within a selected map.
function intersection(rows,settings,sides,include){
  const indices=new Map()
  for(const {job:{i,config,stream,seat}} of rows)
    if(config.sides===sides&&stream===0&&seat===-1&&include(config))indices.set(i,indices.size)
  if(!indices.size)return null
  const panel=rows.filter(r=>indices.has(r.job.i)).map(r=>({...r,job:{...r.job,i:indices.get(r.job.i)}}))
  const stats=summarize(panel,{...settings,maps:indices.size}).bySides[sides]
  return metrics(stats,panel,c=>c.sides===sides)
}

export function slices(name,{root=training,verify=false}={}){
  assert.match(name??'',/^[A-Za-z0-9][A-Za-z0-9_-]{0,47}$/)
  const {rows,summary,source,baseline}=archive(join(root,'evolution-arena',name))
  const {key,settings,candidateHash,baselineHash,records,simulations,referenceGames,method}=summary
  const bySides={}
  for(const n of [2,3,4]){
    const group=bySides[n]=metrics(summary.bySides[n],rows,c=>c.sides===n)
    for(const [label,include] of Object.entries(criteria))
      group[label]=intersection(rows,settings,n,include)
  }
  const report={schema:1,name,key,source,settings,candidateHash,baseline,baselineHash,records,
    simulations,referenceGames,method,targets:{winRateBySides:{2:.70,3:.50,4:.40},timeoutReduction:.50},
    all:metrics(summary.all,rows,()=>true),bySides,
    fullFog:metrics(summary.byFog.all,rows,fullFog),
    strictEconomy:metrics(summary.byTownLimits.strict,rows,strict),
    eliminate:metrics(summary.byVictory.eliminate,rows,eliminate),
    byRace:summary.byRace,byMode:summary.byMode,
    notes:{
      scope:'Descriptive development results only. Groups overlap. Intervals are per group without adjustment for multiple comparisons.',
      groups:'Strict economy requires actions, build, trade, train and craft caps of one. Strict city also requires city mode. A null group has no maps.',
      timeoutReduction:'One minus the candidate to baseline timeout ratio. Undefined with zero baseline timeouts.',
      endings:'Active timeouts count seats still in play. Majority timeouts count seats with over half of final HP. Both are descriptive counts.',
      costs:'Attacks per turn measure activity. Milliseconds per decision measure recorded driver time including search.',
      unavailable:'No midgame advantage labels, economic flows, big-win definition, isolated inference timing or human games. Advantage conversion, resource efficiency, big wins and human strength cannot be assessed.'
    }}
  const path=join(root,'evolution','slices',name+'.json')
  if(verify||existsSync(path))assert.deepEqual(read(path),report,'Changed slice report')
  else save(path,report)
  return report
}

if(import.meta.main){
  const {values:{name,verify,help}}=parseArgs({options:{
    name:{type:'string'},verify:{type:'boolean'},help:{type:'boolean'}}})
  if(help)console.log('node scripts/mistvale-evolution-slices.mjs --name DEV_PANEL [--verify]')
  else{
    const {settings,records,all,bySides}=slices(name,{verify})
    const counts=group=>group&&[group.maps,group.games,group.candidate.wins,group.base.wins,
      group.candidate.timeouts,group.base.timeouts]
    const compact=group=>Object.fromEntries(['overall',...Object.keys(criteria)]
      .map(k=>[k,counts(k==='overall'?group:group[k])]))
    console.log(JSON.stringify({name,settings,records,
      columns:['maps','games','wins','baseWins','timeouts','baseTimeouts'],all:counts(all),
      bySides:Object.fromEntries(Object.entries(bySides).map(([n,g])=>[n,compact(g)]))},null,2))
  }
}
