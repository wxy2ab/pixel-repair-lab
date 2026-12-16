import assert from 'node:assert/strict'
import {verifyGames} from './audit-mistvale-v135.mjs'
import {oldMaps,compare} from './audit-mistvale-v136.mjs'
import {read as prior} from './arena-mistvale-v136.mjs'
import {panel,panels,write,schedule,json,rival,timeout,hash,summary,baselinePath} from './mistvale-v137-panels.mjs'
import {driver,releaseHash,validate} from './arena-mistvale-v137.mjs'
import {interventions,digest} from './learn-mistvale-v137.mjs'
import {M} from './mistvale-v136-runtime.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {sha} from './mistvale-parallel.mjs'

function traceSummary(data,base){
  const usage={},counters={turns:0,scheduled:0,paused:0,active:0,windows:0,changed:0,replacements:0}
  for(const [i,t] of data.entries()){
    counters.changed+=+(t.actionsSHA256!==base[i].actionsSHA256)
    counters.active+=+(Object.keys(t.actions).length>0)
    let last
    for(const v of t.trace){
      counters.turns++
      if(v.plan==='base'){last=v;continue}
      const u=usage[v.plan]??={started:0,rounds:0,paused:0,complete:0}
      counters.scheduled++;u.rounds++
      if(v.start===v.round){counters.windows++;u.started++}
      if(last&&v.start===last.start&&v.plan!==last.plan)counters.replacements++
      if(v.round-v.start+1===M.v137Duration(v.plan))u.complete++
      if(v.pause){u.paused++;counters.paused++}
      last=v
    }
  }
  return {usage,...counters}
}
function stalling(data){
  const a=data.filter(timeout)
  const left=a.filter(t=>t.result.outAt[t.seat]===null)
  const count=f=>left.filter(t=>f(t.result,t.seat)).length
  return {total:a.length,eliminated:a.length-left.length,stillPlaying:left.length,
    leaderless:count((r,i)=>!r.lordHP[i]),majority:count((r,i)=>r.hp[i]*2>r.hp.reduce((s,n)=>s+n)),
    cityOnly:count(r=>r.outAt.filter(t=>t===null).length===1)}
}
export async function audit(){
  const seen=oldMaps()
  for(const k of ['fresh/base','transfer/base','direct/versus135','safety/base']){
    for(const t of prior(k)){seen.seeds.add(t.config.seed);seen.terrains.add(t.terrainHash)}
  }
  const baseline=hash([]),release=releaseHash(),files={}
  const load=id=>{const a=panel(id);files[id]=json(id).sha;return a}
  const result={baseline,release,oldSeeds:seen.seeds.size,oldTerrain:seen.terrains.size,files}
  const training=json('fit/model')
  for(const [id,d] of Object.entries(training.sources)){
    assert.equal(json(id).sha,d)
    assert.ok(['/school/','/extra/'].some(k=>('/'+id).startsWith(k)))
  }
  assert.equal(training.digest,hash(['operations','sequence','company','policy']))
  const {weights}=await driver('final','final')
  assert.equal(json('fit/selection').weights,sha(JSON.stringify(weights)))
  for(const [k,n] of Object.entries({...panels,replay:36})){
    const jobs=schedule(k),base=load(baselinePath(k))
    assert.equal(verifyGames(base,jobs,k==='replay'?undefined:seen),n*3)
    if(k==='replay')assert.deepEqual(summary(base),{games:324,wins:118,timeouts:121})
    else assert.equal(json(k+'/base').digest,baseline)
    if(rival(k)==='v135')for(const [i,t] of base.entries()){
      assert.equal(t.actionsSHA256,base[i-t.seat].actionsSHA256)
      assert.deepEqual(t.result,base[i-t.seat].result)
    }
    if(k==='school'||k==='extra'){
      for(const {start,options} of Object.values(interventions)){
        if(k==='extra'&&start<29)continue
        for(const name of options){
          const id=k+'/'+name
          const rows=load(id)
          assert.equal(json(id).digest,digest(name))
          assert.equal(training.sources[id],files[id])
          const trials=base.slice()
          let j=0
          for(const [i,b] of base.entries()){
            if(b.frames.length<start)continue
            const t=rows[j++]
            assert.equal(t.index,i)
            assert.equal(t.openingHash,b.openingHash)
            assert.deepEqual(t.frames[0],b.frames[start-1])
            if(!Object.keys(t.actions).length)assert.equal(t.actionsSHA256,b.actionsSHA256)
            trials[i]={...b,...t}
          }
          assert.equal(j,rows.length)
          const meta=json(id)
          for(const [k,v] of Object.entries(summary(trials)))assert.equal(meta[k],v)
        }
      }
      continue
    }
    const arms=k==='dev'?Object.keys(training.profiles):k==='final'?['final','rethink','fixed']:['final']
    for(const arm of arms){
      const id=k+'/'+arm,rows=load(id),meta=json(id)
      const opt=await driver(k,arm)
      assert.equal(meta.digest,opt.digest)
      assert.equal(meta.rival,rival(k))
      assert.equal(verifyGames(rows,jobs),n*3)
      for(const [j,t] of rows.entries())validate(t,base[j],jobs[j],opt.reconsider)
      const trace=traceSummary(rows,base)
      if(!opt.reconsider)assert.equal(trace.replacements,0)
      if(k==='dev')continue
      const stats=compare(rows,base,rival(k))
      const key=opt.fixed?'fixed':opt.reconsider?'rethink':k
      result[key]={...stats,trace,remaining:stalling(rows),before:stalling(base)}
      console.log(key,stats.paired.all,stats.timeouts,stats.newTimeouts,trace.windows)
    }
  }
  result.commitment=paired(load('final/final'),load('final/rethink'))
  result.timing=paired(load('final/final'),load('final/fixed'))
  return result
}
if(import.meta.main)write('audit',await audit())
