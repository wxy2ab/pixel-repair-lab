// A map is the resampling unit. Never rotate the single-seat Tide panel,
// and never pool a historical replay or a different league into fresh.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {M} from './mistvale-v137-runtime.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {load} from './arena-mistvale-v138.mjs'
import {compare} from './audit-mistvale-v136.mjs'
import {verifyGames} from './audit-mistvale-v135.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {sha,src,rows} from './mistvale-parallel.mjs'
import {panel as previous,json as previousMeta} from './mistvale-v137-panels.mjs'
import {panel,path,json,write,opponent,sets,schedule,sample,won,timeout,summary} from './mistvale-v138-maps.mjs'

const count=(a,f)=>a.filter(f).length
const pct=(a,b)=>Math.round(a*1000/b)/10
const majority=t=>timeout(t)&&t.result.hp[t.seat]*2>t.result.hp.reduce((s,x)=>s+x,0)
const tide4=t=>t.config.sides===4&&t.config.races[t.seat]===4
const groups={all:()=>true,duel:t=>t.config.sides===2,three:t=>t.config.sides===3,
  four:t=>t.config.sides===4,tide4}
const archives=dir=>readdirSync(dir,{recursive:true}).filter(s=>s.endsWith('.jsonl'))
  .map(s=>s.replaceAll('\\','/')).sort()

// Rebuild the public layout and turn limit. A training fork need not
// have recorded a terrain hash, so a seed-only comparison is inadequate.
export function opening(config){
  const game=open(config)
  try{
    const s=game.view(),map=M.mapOf(s)
    return {terrainHash:sha(JSON.stringify(map.tiles)),limit:map.limit,
      openingHash:sha(JSON.stringify([map,s.units,s.gold,s.eco]))}
  }finally{game.dispose()}
}
function registerHistorical(){
  const seeds=new Set(),terrains=new Set()
  // Include prior development, search, race experiments and all released
  // holdouts, even when a board appeared in more than one experiment.
  const root=path('../')
  const folders=readdirSync(root).filter(k=>/^q-v(?:1[0-2][a-z]?|13[1-7]?)$/.test(k)).sort()
  for(const name of ['q-v13',...Array.from({length:7},(_,i)=>'q-v13'+(i+1))])
    assert.ok(folders.includes(name),'Missing history '+name)
  let files=0
  for(const name of folders){
    const dir=new URL(name+'/',root)
    for(const file of archives(dir)){
      files++
      for(const t of rows(new URL(file,dir))){
        const seed=t.config?.seed??t.seed,terrain=t.terrainHash??t.terrain
        if(Number.isInteger(seed))seeds.add(seed)
        if(typeof terrain==='string')terrains.add(terrain)
      }
    }
  }
  return {seeds,terrains,files}
}
export function inventory(files){
  const old=registerHistorical(),seeds=new Map(),terrains=new Set()
  const summary={historical:{files:old.files,seeds:old.seeds.size,terrains:old.terrains.size}}
  function register(k,draws){
    const report=summary[k]={records:draws.length,maps:0,reused:0,historicalSeeds:0,historicalTerrain:0}
    const limits=new Map()
    for(const {config,seat,terrainHash,openingHash} of draws){
      const {seed,sides,races}=config
      assert.ok(Number.isSafeInteger(seed)&&Number.isInteger(seat)&&seat>=0&&seat<sides)
      assert.equal(sides,races.length)
      if(limits.has(seed)){
        assert.equal(k,'training','Duplicate evaluation board '+seed)
        assert.deepEqual(config,seeds.get(seed))
        report.reused++
        continue
      }
      const built=opening(config)
      if(terrainHash)assert.equal(terrainHash,built.terrainHash)
      if(openingHash)assert.equal(openingHash,built.openingHash)
      assert.ok(!seeds.has(seed),'Cross-split seed '+seed)
      assert.ok(!terrains.has(built.terrainHash),'Cross-split terrain '+seed)
      seeds.set(seed,config)
      terrains.add(built.terrainHash)
      limits.set(seed,built.limit)
      report.maps++
      report.historicalSeeds+=Number(old.seeds.has(seed))
      report.historicalTerrain+=Number(old.terrains.has(built.terrainHash))
    }
    const expected=k==='history'?report.maps:0
    assert.equal(report.historicalSeeds,expected,k+' overlap with prior seeds')
    assert.equal(report.historicalTerrain,expected,k+' overlap with prior tiles')
    return limits
  }
  function training(){
    // Later experimental epochs do not enter the released comparison.
    const entries=archives(path('train/')).filter(k=>/^[1-3]\.jsonl$/.test(k))
    assert.equal(entries.length,3,'Missing training data')
    const draws=[]
    for(const file of entries){
      const id='train/'+file.slice(0,-6),url=path(id+'.jsonl')
      files[id]=sha(src(url))
      const data=rows(url)
      const info=existsSync(path(id+'.json'))?json(id):{}
      if(info.sha)assert.equal(files[id],info.sha)
      if(info.epoch){
        assert.equal(data.length,info.maps)
        for(const [i,{config,seat,enemy,i:j}] of data.entries())
          assert.deepEqual({config,seat,enemy,i:j},sample(info.epoch,i))
      }
      for(const {config,seat,terrainHash,openingHash} of data)draws.push({config,seat,terrainHash,openingHash})
    }
    register('training',draws)
    const branches=[]
    for(const id of ['repair/1','repair/2']){
      const data=panel(id)
      files[id]=json(id).sha
      for(const [i,t] of data.entries()){
        const job=sample('repair-'+json(id).pass,i)
        assert.deepEqual({i:t.i,config:t.config,seat:t.seat,enemy:t.enemy},job)
        branches.push(t)
      }
    }
    register('repair',branches)
  }
  return {summary,register,training}
}

function verifySingle(records,jobs){
  assert.equal(records.length,jobs.length)
  for(const [j,t] of records.entries()){
    const {i,config,seat,result:r}=t
    assert.deepEqual({i,config,seat},jobs[j])
    assert.ok(tide4(t))
    for(const hash of [t.terrainHash,t.openingHash,t.actionsSHA256])assert.match(hash,/^[a-f0-9]{64}$/)
    for(const xs of [t.turns,r.commands,r.outAt,r.city,r.hp,r.survivors,r.lordHP])assert.equal(xs.length,4)
    for(const xs of [t.turns,r.commands])assert.ok(xs.every(x=>Number.isInteger(x)&&x>0))
    const alive=[]
    for(const [k,c] of r.city.entries()){
      const complete=config.mode!=='city'||c.buildings>=config.buildings&&(config.project==='off'||c.project>=3)
      assert.equal(c.complete,complete)
      assert.equal(r.outAt[k]===null,r.hp[k]>0)
      assert.equal(r.outAt[k]===null,r.survivors[k]>0)
      if(r.outAt[k]===null)alive.push(k)
      else assert.ok(r.outAt[k]>0&&r.outAt[k]<=r.rounds)
    }
    if(r.winner===null){
      assert.ok(timeout(t))
      assert.ok(alive.length>1||alive.length===1&&!r.city[alive[0]].complete)
    }else{
      assert.equal(r.reason,'expedition')
      assert.deepEqual(alive,[r.winner])
      assert.ok(r.city[r.winner].complete)
    }
  }
}

function score(rows,limits){
  const s=summary(rows)
  const decisive=count(rows,t=>{
    const {seat,result:r}=t,limit=limits.get(t.config.seed)
    assert.ok(Number.isInteger(r.rounds)&&r.rounds>0&&r.rounds<=limit)
    assert.ok(Number.isInteger(r.losses[seat])&&r.losses[seat]>=0)
    return won(t)&&r.lordHP[seat]>0&&r.losses[seat]<=1&&5*r.rounds<=2*limit
  })
  return {...s,losses:s.games-s.wins-s.timeouts,rate:pct(s.wins,s.games),
    eliminatedTimeouts:s.timeouts-s.activeTimeouts,decisive,decisiveRate:pct(decisive,s.games)}
}
function difference(current,ref,pair){
  // The same commands in the same opening must produce the same ending.
  for(const [i,t] of current.entries())if(t.actionsSHA256===ref[i].actionsSHA256){
    assert.deepEqual(t.result,ref[i].result)
    assert.deepEqual(t.turns,ref[i].turns)
  }
  const from=accept=>{
    const rows=current.filter((_,i)=>accept(ref[i]))
    const wins=count(rows,won),timeouts=count(rows,timeout)
    return {games:rows.length,wins,losses:rows.length-wins-timeouts,timeouts,majorityTimeouts:count(rows,majority)}
  }
  const wins=from(won),losses=from(t=>!won(t)&&!timeout(t)),timeouts=from(timeout)
  const added=wins.timeouts+losses.timeouts
  assert.equal(pair.gained,losses.wins+timeouts.wins)
  assert.equal(pair.lost,wins.losses+wins.timeouts)
  assert.equal(added+timeouts.timeouts,count(current,timeout))
  return {...pair,changed:count(current,(t,i)=>t.actionsSHA256!==ref[i].actionsSHA256),
    rescued:timeouts.wins,defeated:timeouts.losses,added,netTimeouts:timeouts.wins+timeouts.losses-added,
    fromWins:wins,fromLosses:losses,fromTimeouts:timeouts,
    majority:from(majority),newMajority:count(current,(t,i)=>majority(t)&&!majority(ref[i]))}
}

export function report(k,{base,fixed,final,limits}){
  const rival=opponent(k),rotations=k!=='tide'
  const out={rival,rotations}
  if(k==='history')out.historicalReplay=true
  const matched=rotations?compare(final,base,rival):null
  const basePairs=matched?.paired??paired(final,base)
  const fixedPairs=fixed&&paired(final,fixed)
  for(const [name,accept] of Object.entries(groups)){
    const a=final.filter(accept),b=base.filter(accept),f=fixed?.filter(accept)
    if(!a.length)continue
    const r=out[name]={base:score(b,limits),final:score(a,limits),vsBase:difference(a,b,basePairs[name])}
    if(f){
      r.fixed=score(f,limits)
      r.vsFixed=difference(a,f,fixedPairs[name])
    }
    if(matched){
      r.matched=matched.report[name]
      assert.equal(r.matched.games,r.final.games)
      assert.equal(r.matched.wins,r.final.wins)
    }
  }
  return out
}

export async function audit(){
  const files={},seen=inventory(files)
  seen.training()
  const replication=panel('control/opening')
  files['control/opening']=json('control/opening').sha
  seen.register('replication',replication.filter(t=>!t.seat))
  const hashes={base:await load('base'),fixed:await load('fixed'),final:await load('final')}
  const result={files,hashes,inventory:seen.summary,
    decisive:'Win with a surviving lord, at most one own casualty and at most 40% of the turn limit used.',
    intervals:'95% paired bootstrap by map, stratified by side count, 4000 draws. Null for sparse or degenerate intervals.',
    historyNote:'Reused V13.7b relay maps and archived references. Hero availability in fog was corrected for V13.8.'}
  const combined={base:[],fixed:[],final:[],limits:new Map()}
  for(const k of [...Object.keys(sets),'history']){
    const jobs=schedule(k),single=k==='tide'
    const maps=count(jobs,t=>single||!t.seat)
    function get(arm){
      const historical=k==='history'&&arm!=='final'
      const id=historical?'relay/'+(arm==='fixed'?'reserveCorps':arm):k+'/'+arm
      const data=historical?previous(id):panel(id),meta=historical?previousMeta(id):json(id)
      files[historical?'q-v137/'+id:id]=meta.sha
      if(single)verifySingle(data,jobs)
      else assert.equal(verifyGames(data,jobs),maps)
      if(!historical){
        assert.equal(meta.digest,hashes[arm],id)
        assert.equal(meta.arm,arm)
        assert.equal(meta.rival,opponent(k))
        assert.equal(meta.simulations,arm==='base'&&!single?maps:data.length)
        for(const [key,value] of Object.entries(summary(data)))assert.equal(meta[key],value)
      }
      if(arm==='base'&&!single)for(const [i,t] of data.entries()){
        assert.equal(t.actionsSHA256,data[i-t.seat].actionsSHA256)
        assert.deepEqual(t.result,data[i-t.seat].result)
        assert.ok(!t.stats)
      }
      return data
    }
    const base=get('base'),fixed=k==='mirror'?null:get('fixed'),final=get('final')
    const limits=seen.register(k,base.filter(t=>single||!t.seat))
    assert.equal(limits.size,maps)
    result[k]=report(k,{base,fixed,final,limits})
    if(k==='random'||k==='shift'){
      combined.base.push(...base)
      combined.fixed.push(...fixed)
      combined.final.push(...final)
      for(const [seed,n] of limits)combined.limits.set(seed,n)
    }
  }
  result.fresh=report('fresh',combined)
  return result
}
if(import.meta.main)write('evaluation',await audit())
