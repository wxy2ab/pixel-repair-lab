// Frozen V13.9 occupies the same seat as V13.10 in the reference.
// Compare both policies against identical rivals. A seat-matched opponent
// rate is a separate quantity, estimated from the other board rotations.
import assert from 'node:assert/strict'
import {M} from './mistvale-v139-runtime.mjs'
import {inventory} from './audit-mistvale-v138.mjs'
import {panel as oldPanel,json as oldMeta,sets as oldSets,summary,won,timeout} from './mistvale-v138-maps.mjs'
import {panel as previous,json as priorMeta} from './mistvale-v139-data.mjs'
import {verifyGames} from './audit-mistvale-v135.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {sha} from './mistvale-parallel.mjs'
import {load} from './arena-mistvale-v1310.mjs'
import {hard,opponent,sets,schedule} from './mistvale-v1310-league.mjs'
import {panel,json,trainJob,write} from './mistvale-v1310-data.mjs'

const sum=(a,f)=>a.reduce((v,t)=>v+f(t),0)
const count=(a,f)=>a.filter(f).length
const pct=(a,b)=>b?Math.round(1000*a/b)/10:null
const majority=t=>timeout(t)&&2*t.result.hp[t.seat]>sum(t.result.hp,v=>v)
const strict=t=>t.config.townLimits?.actions===1&&t.config.townLimits.trade===1
const groups={all:()=>true,duel:t=>t.config.sides===2,three:t=>t.config.sides===3,
  four:t=>t.config.sides===4,tide4:t=>t.config.sides===4&&t.config.races[t.seat]===4,
  fog:t=>t.config.fog==='all',one:t=>t.config.townLimits?.actions===1,strict,hard:t=>hard(t.config),
  war:t=>t.config.mode==='war',city:t=>t.config.mode==='city',
  eliminate:t=>t.config.victory==='eliminate',leaders:t=>t.config.victory==='leaders'}
for(let race=0;race<6;race++)groups['race'+race]=t=>t.config.races[t.seat]===race

// Historical controls are subsets of previously registered panels. Only
// register their independent boards once, before introducing new seeds.
export function archives(files){
  const old={},seen=inventory(old)
  seen.training()
  const pick138=key=>{
    old[key]=oldMeta(key).sha
    return oldPanel(key)
  }
  const pick139=key=>{
    files['q-v139/'+key]=priorMeta(key).sha
    return previous(key)
  }
  seen.register('replication',pick138('control/opening').filter(t=>!t.seat))
  for(const key of [...Object.keys(oldSets),'history']){
    const a=pick138(key+(key==='history'?'/final':'/base'))
    seen.register(key,a.filter(t=>key==='tide'||!t.seat))
  }
  for(const [k,v] of Object.entries(old))files['q-v138/'+k]=v
  const {sha:source,raw}=priorMeta('diagnosis')
  assert.equal(source,sha(JSON.stringify(raw)))
  files['q-v139/diagnosis']=source
  seen.register('q-v139/diagnosis',raw)
  for(const k of ['train/1','train/2'])seen.register('q-v139/'+k,pick139(k))
  seen.register('q-v139/calibration',pick139('control/calibration').filter(t=>t.arm==='open'))
  for(const k of Object.keys(sets))seen.register('q-v139/'+k,pick139(k+'/base').filter(t=>!t.seat))
  return seen
}

function training(seen,files){
  const info={}
  for(const epoch of [1,2]){
    const id='train/'+epoch,rows=panel(id)
    files[id]=json(id).sha
    assert.ok(rows.length)
    for(const [i,t] of rows.entries()){
      const job=trainJob(epoch,i)
      assert.equal(t.i,job.i)
      assert.equal(t.seat,job.seat)
      assert.deepEqual(t.config,job.config)
      assert.match(t.openingHash,/^[a-f0-9]{64}$/)
      assert.match(t.terrainHash,/^[a-f0-9]{64}$/)
    }
    seen.register(id,rows)
    info[epoch]={maps:rows.length,sha:files[id]}
  }
  for(const key of ['school','holdout','confirmation']){
    const data=panel(key)
    files[key]=json(key).sha
    seen.register('q-v1310/'+key,data)
  }
  const seeds=new Set(json('drills').rows.map(r=>r.seed))
  assert.ok(seeds.size>=4)
  for(const key of ['train/1','train/2','school','holdout','head/base','transfer/base'])
    assert.ok(panel(key).every(t=>!seeds.has(t.config.seed)))
  return info
}

const kinds=[...M.v139Names.slice(1),'focus']
const operations=['move','attack','skill','order','complete','stop','early']
function validate(t,arm){
  let previous=0
  for(const f of t.trace){
    assert.ok(Number.isInteger(f.round)&&f.round>previous&&f.round<=t.result.rounds)
    previous=f.round
    assert.ok(Number.isInteger(f.n)&&f.n>=0)
    assert.ok(f.name==='base'||f.n>0&&kinds.includes(f.name))
    if(f.skill)assert.ok(Object.hasOwn(M.skills,f.skill))
    if(arm==='base')assert.notEqual(f.name,'focus')
  }
  for(const [key,n] of Object.entries(t.events)){
    const [kind,op]=key.split('/')
    assert.ok(kinds.includes(kind)&&operations.includes(op)&&key===kind+'/'+op,key)
    assert.ok(Number.isSafeInteger(n)&&n>0&&t.trace.some(f=>f.name===kind))
    if(arm==='base')assert.notEqual(op,'early')
  }
  const actions=op=>sum(kinds,k=>t.events[k+'/'+op]??0)
  assert.ok(actions('skill')<=t.stats.skills&&actions('attack')<=t.stats.attacks)
  for(const k of kinds){
    const resolved=sum(['complete','early','stop'],op=>t.events[k+'/'+op]??0)
    assert.ok(resolved<=count(t.trace,f=>f.name===k))
  }
}
function plans(rows){
  const trace=rows.flatMap(t=>t.trace),chosen=trace.filter(f=>f.name!=='base')
  // Both versions use the same denominator, including only turns where
  // at least one proposal existed. V13.9 omits empty turns from its log.
  const offered=count(trace,f=>f.n>0)
  const offeredGames=count(rows,t=>t.trace.some(f=>f.n>0))
  const selectedGames=count(rows,t=>t.trace.some(f=>f.name!=='base'))
  const plannedSkillIds={}
  for(const f of chosen)if(f.skill)plannedSkillIds[f.skill]=(plannedSkillIds[f.skill]??0)+1
  function tally(filter){
    const orders=op=>sum(rows,t=>sum(filter,k=>t.events[k+'/'+op]??0))
    const selected=count(chosen,f=>filter.includes(f.name))
    const complete=orders('complete'),early=orders('early'),stopped=orders('stop'),resolved=complete+early
    return {selected,complete,completion:pct(complete,selected),early,resolved,resolution:pct(resolved,selected),
      stopped,unfinished:selected-resolved-stopped,skillOrders:orders('skill'),attacks:orders('attack'),
      moves:orders('move'),orders:orders('order')}
  }
  return {offeredGames,selectedGames,gameAdoption:pct(selectedGames,offeredGames),
    offered,candidates:sum(trace,f=>f.n),adoption:pct(chosen.length,offered),...tally(kinds),
    byKind:Object.fromEntries(kinds.map(k=>[k,tally([k])])),plannedSkillIds}
}
function score(rows){
  const s=summary(rows),turns=sum(rows,t=>t.turns[t.seat]),skills=sum(rows,t=>t.stats.skills)
  return {...s,losses:s.games-s.wins-s.timeouts,rate:pct(s.wins,s.games),
    afterExit:s.timeouts-s.activeTimeouts,turns,skills,skillGames:count(rows,t=>t.stats.skills>0),
    skillsPer100Turns:pct(skills,turns),attacks:sum(rows,t=>t.stats.attacks),usage:plans(rows)}
}
function changes(now,ref,pair){
  const rescued=count(now,(t,i)=>timeout(ref[i])&&won(t))
  const defeated=count(now,(t,i)=>timeout(ref[i])&&!timeout(t)&&!won(t))
  const added=count(now,(t,i)=>timeout(t)&&!timeout(ref[i]))
  const changed=count(now,(t,i)=>t.actionsSHA256!==ref[i].actionsSHA256)
  const fromMajority=summary(now.filter((_,i)=>majority(ref[i])))
  const addedMajority=count(now,(t,i)=>majority(t)&&!majority(ref[i]))
  assert.equal(rescued+defeated-added,count(ref,timeout)-count(now,timeout))
  assert.equal(pair.gained-pair.lost,count(now,won)-count(ref,won))
  return {...pair,changed,rescued,defeated,added,netTimeouts:rescued+defeated-added,fromMajority,addedMajority}
}
export function report(key,final,base){
  const out={rival:opponent(key)},pairedRows=paired(final,base),rotations=evaluate(final)
  for(const [i,t] of final.entries()){
    validate(t,'final')
    validate(base[i],'base')
    if(t.actionsSHA256===base[i].actionsSHA256){
      assert.deepEqual(t.result,base[i].result)
      assert.deepEqual(t.stats,base[i].stats)
      assert.deepEqual(t.turns,base[i].turns)
    }
  }
  for(const [name,keep] of Object.entries(groups)){
    const a=final.filter(keep),b=base.filter(keep)
    if(!a.length)continue
    // Race-specific opponent rates always come from the complete rotations.
    if(!rotations[name])assert.ok(name==='strict'||name==='hard')
    const {v124Wins:rivalWins,v124Seats:rivalSeats,v124Rate:rivalRate,...metrics}=rotations[name]??evaluate(a).all
    out[name]={base:score(b),final:score(a),
      finalVsBase:changes(a,b,pairedRows[name]??paired(a,b).all),
      matched:{...metrics,rivalWins,rivalSeats,rivalRate}}
  }
  return out
}

export function verifyFixtures(key,rows){
  const jobs=schedule(key)
  assert.equal(verifyGames(rows,jobs),36)
  assert.equal(rows.length,108)
  for(const n of [2,3,4]){
    const a=rows.filter(t=>t.config.sides===n)
    assert.equal(a.length,n*12)
    assert.equal(count(a,groups.hard),4*n)
    for(let i=0;i<n;i++)for(let j=0;j<6;j++)assert.equal(count(a,t=>t.seat===i&&t.config.races[i]===j),2)
  }
  for(let j=0;j<6;j++)assert.equal(count(rows,t=>groups.hard(t)&&t.config.races[t.seat]===j),6)
}

export async function audit(){
  const files={},seen=archives(files)
  const hashes={base:await load('base'),final:await load('final')}
  const result={files,hashes,inventory:seen.summary,training:training(seen,files),
    intervals:'95% paired bootstrap by map stratified by player count, 4000 draws. Null for sparse or constant intervals.',
    adoption:'Percent of turns with at least one candidate on which a combination was selected.',
    completion:'Percent of selected combinations that issued the last order. Resolution also counts an earlier target elimination.',
    skills:'Actual casts include all activations. Skill orders count only those inside combinations. Planned skill IDs describe selections.',
    hard:'Full fog, size 4, elimination, one town action, trade, build, train and craft per turn.'}
  for(const key of Object.keys(sets)){
    function get(arm){
      const id=key+'/'+arm,data=panel(id),meta=json(id)
      files[id]=meta.sha
      assert.equal(meta.digest,hashes[arm])
      assert.equal(meta.arm,arm)
      assert.equal(meta.rival,opponent(key))
      verifyFixtures(key,data)
      const shared=key==='head'&&arm==='base'
      assert.equal(meta.simulations,shared?36:108)
      for(const [k,v] of Object.entries(summary(data)))assert.equal(meta[k],v)
      for(const [i,t] of data.entries()){
        for(const n of [t.stats.attacks,t.stats.skills])assert.ok(Number.isSafeInteger(n)&&n>=0)
        if(shared){
          assert.equal(t.actionsSHA256,data[i-t.seat].actionsSHA256)
          assert.deepEqual(t.result,data[i-t.seat].result)
        }
      }
      return data
    }
    const base=get('base'),final=get('final')
    seen.register('q-v1310/'+key,base.filter(t=>!t.seat))
    result[key]=report(key,final,base)
  }
  return result
}
if(import.meta.main)write('audit',await audit())
