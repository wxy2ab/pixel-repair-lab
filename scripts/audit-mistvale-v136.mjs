// Compare one challenger per seat against the same frozen rivals. Only
// fresh and transfer are new evidence. Never pool them with reused maps.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {oldMaps as priorMaps,verifyGames,summarize} from './audit-mistvale-v135.mjs'
import {policyDigest} from './arena-mistvale-v135.mjs'
import {path,json,read,write,opp,reference,schedule,digest,won,timeout} from './arena-mistvale-v136.mjs'
import {sha,src} from './mistvale-parallel.mjs'

const panels={fresh:432,transfer:216,prior:432,replay:324,head:324,war:636}
const active=t=>Object.keys(t.actions).length>0
const changed=(a,b)=>a.actionsSHA256!==b.actionsSHA256
const prior='../q-v135/'
const unseen=k=>k==='fresh'||k==='transfer'

// The earlier inventory includes the historic and V13.5 training boards.
// Include the V13.5 holdouts and every available V13.6 development draw
// before registering the two new panels against each other.
export function oldMaps(){
  const seen=priorMaps()
  for(const folder of [prior+'coast',prior+'diagnosis',prior+'outcomes',
    ...['fresh','transfer','replay','head','war'].map(k=>prior+k),
    'camp','league','dev','advanced','check','school','train','search']){
    const dir=path(folder+'/')
    if(!existsSync(dir))continue
    for(const file of readdirSync(dir).filter(f=>f.endsWith('.jsonl'))){
      for(const t of read(folder+'/'+file.slice(0,-6))){
        const seed=t.config?.seed??t.seed,terrain=t.terrainHash??t.terrain
        if(Number.isInteger(seed))seen.seeds.add(seed)
        if(typeof terrain==='string')seen.terrains.add(terrain)
      }
    }
  }
  return seen
}

export function loadPanel(key,split,files,seen){
  const records=read(key),meta=json(key)
  const hash=sha(src(path(key+'.jsonl')))
  assert.equal(hash,meta.sha,key)
  assert.equal(records.length,panels[split])
  assert.equal(meta.games,records.length)
  assert.equal(meta.wins,records.filter(won).length)
  assert.equal(meta.timeouts,records.filter(timeout).length)
  const maps=verifyGames(records,schedule(split),seen)
  files[key]=hash
  if(key.startsWith('../')){
    const previous=json(prior+'audit')
    const id=key.startsWith(prior)?key.slice(prior.length):key
    assert.equal(hash,previous.files[id],key)
    if(key.startsWith(prior)){
      assert.equal(meta.rival,opp(split))
      assert.equal(meta.key,id)
      assert.equal(meta.maps,maps)
      assert.equal(meta.digest,policyDigest('final'))
      assert.equal(meta.changed,records.filter(active).length)
    }
  }else{
    const arm=key.split('/')[1]
    assert.ok(['base','final'].includes(arm))
    assert.equal(meta.id,split+'/'+arm)
    assert.equal(meta.rival,opp(split))
    assert.equal(meta.maps,maps)
    assert.equal(meta.digest,digest(arm))
    assert.equal(meta.active,records.filter(active).length)
    if(arm==='base')assert.equal(meta.active,0)
  }
  return records
}

function tally(data){
  const games=data.length,wins=data.filter(won).length,timeouts=data.filter(timeout).length
  return {games,wins,timeouts,losses:games-wins-timeouts}
}

// summarize checks seat, configuration, opening and map hashes for every
// pair and bootstraps by map, keeping all seat rotations together.
export function compare(current,base,rival){
  const report=summarize(current,base,rival)
  for(const [i,t] of current.entries())if(!changed(t,base[i])){
    assert.deepEqual(t.result,base[i].result,'Different results for identical orders')
    assert.deepEqual(t.turns,base[i].turns)
  }
  const group=f=>tally(current.filter((t,i)=>timeout(base[i])&&f(t,base[i])))
  report.active=current.filter(active).length
  report.changed=current.filter((t,i)=>changed(t,base[i])).length
  report.activeTimeouts=group(active)
  report.changedTimeouts=group(changed)
  report.playingTimeouts=group((_,b)=>b.result.outAt[b.seat]===null)
  // A positive value means fewer timeouts. A timeout turned into a defeat
  // contributes to this count, but never to wins or paired gains.
  report.netTimeouts=report.timeouts.games-report.totalTimeouts
  const {wins,losses,timeouts,paired,newTimeouts}=report
  assert.equal(report.netTimeouts,timeouts.wins+timeouts.losses-newTimeouts.games)
  assert.equal(paired.all.gained,timeouts.wins+losses.wins)
  assert.equal(paired.all.lost,wins.timeouts+wins.losses)
  assert.equal(report.changedTimeouts.wins,timeouts.wins)
  assert.equal(report.changedTimeouts.losses,timeouts.losses)
  assert.equal(report.playingTimeouts.games+report.eliminated.games,timeouts.games)
  return report
}

// Follow V13.4's 126 unresolved seats through both subsequent releases.
// Keeping the old denominator prevents the 18 new V13.5 timeouts from
// being mistaken for cases that had already stalled in V13.4.
export function history(current,base,files){
  const old=loadPanel('../q-v134/ember/replay','replay',files)
  const previous=loadPanel('../q-v133/head/final','replay',files)
  const report=summarize(current,old,'v131',previous)
  const subset=f=>tally(current.filter((_,i)=>timeout(old[i])&&f(base[i])))
  report.stillTimedOut=subset(timeout)
  report.priorWins=subset(won)
  report.priorLosses=subset(t=>!timeout(t)&&!won(t))
  report.newIn135=tally(current.filter((_,i)=>!timeout(old[i])&&timeout(base[i])))
  assert.deepEqual([report.stillTimedOut.games,report.priorWins.games,report.priorLosses.games,report.newIn135.games],
    [103,17,6,18])
  return report
}

export function audit(){
  const seen=oldMaps(),files={}
  const result={digest:digest('final'),baselineDigest:digest('base'),files,
    oldCount:seen.seeds.size,oldTerrains:seen.terrains.size}
  for(const split of Object.keys(panels)){
    const base=loadPanel(reference(split),split,files,unseen(split)?seen:null)
    const current=loadPanel(split+'/final',split,files)
    const report=compare(current,base,opp(split))
    if(split==='replay')report.historical=history(current,base,files)
    result[split]=report
  }
  assert.equal(result.fresh.report.all.maps,144)
  assert.equal(result.transfer.report.all.maps,72)
  return result
}

if(import.meta.main){
  const result=audit()
  write('audit',result)
  for(const split of Object.keys(panels)){
    const {report,paired,timeouts,newTimeouts}=result[split]
    console.log(split,report.all.wins,report.all.timeouts,paired.all.gapCI,timeouts,newTimeouts)
  }
}
