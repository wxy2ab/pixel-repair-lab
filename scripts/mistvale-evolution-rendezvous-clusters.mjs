// Retrospective diagnosis of the first encounter label. Nothing in this
// module is imported into prediction, training or the live game.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {gap} from './mistvale-evolution-rendezvous-zones.mjs'

const groups=['dev-5','dev-6','dev-7','dev-8','dev-9','dev-10']
const size=(a,k)=>new Set(a.map(k)).size
const sum=(a,f)=>a.reduce((s,t)=>s+Number(f(t)),0)
const ratio=(n,d)=>d?n/d:null
const separation=(p,q)=>Math.max(gap(p.own,q.own),gap(p.foe,q.foe))
const same=(p,q)=>p.other===q.other&&separation(p,q)<=3
function stronger(a,b){
  if(!b)return true
  for(let j=0;j<a.rank.length;j++)if(a.rank[j]!==b.rank[j])return a.rank[j]>b.rank[j]
  return false
}
function best(window){
  let top=null
  for(const center of window){
    const members=window.filter(t=>same(center,t))
    const own=size(members,t=>t.own.id),foe=size(members,t=>t.foe.id)
    if(Math.min(own,foe)<2)continue
    const rank=[Math.min(own,foe),own+foe,members.length,-sum(members,t=>separation(center,t)),-center.offset]
    const option={center,rank,own,foe,start:members[0].clock,end:members.at(-1).clock,
      offsets:members.map(t=>t.offset)}
    if(stronger(option,top))top=option
  }
  return top
}

// Each combat order contributes one attacker and one primary defender.
// The observer's cycle may span two physical rounds.
export function clusters(events,seat,openingOnly=false){
  const local=[]
  for(const e of events){
    if(e.actor!==seat&&e.defender!==seat)continue
    assert.ok(e.actor!==e.defender&&e.from.id!=null&&e.to.id!=null&&
      !e.from.z&&!e.to.z&&['attack','skill'].includes(e.kind))
    const initiated=e.actor===seat,clock=e.round-Number(e.actor<seat)
    if(openingOnly&&local.length&&clock>local[0].clock+2)break
    assert.ok(!local.length||local.at(-1).offset<e.offset&&local.at(-1).clock<=clock)
    local.push({clock,offset:e.offset,other:initiated?e.defender:e.actor,own:initiated?e.from:e.to,
      foe:initiated?e.to:e.from})
  }
  const first=local[0]??null
  let opening=null,earliest=null,peak=null
  for(let i=0;i<local.length;i++){
    if(i&&local[i].clock===local[i-1].clock)continue
    let j=i
    while(j<local.length&&local[j].clock<=local[i].clock+2)j++
    const t=best(local.slice(i,j))
    if(!i)opening=t
    if(openingOnly)break
    if(!t)continue
    earliest??=t
    if(stronger(t,peak))peak=t
  }
  return {first,opening,earliest,peak}
}

// An offline target, never a feature. Return the *original* recorded
// event so callers can use the same seat mapping as nextClash().
export function mainCluster(events,seat){
  const {opening}=clusters(events,seat,true)
  return opening?events.find(e=>e.offset===opening.center.offset):null
}

function score(prediction,target,seat,players,errors){
  const tests=prediction.zones.map(z=>errors(z,target,seat,players))
  return {...tests[0],any:tests.some(t=>t.hit)}
}
function batch(group,{read,digest,packed,frames,outcomes,readLane,errors}){
  const observed=frames(group),labels=outcomes(observed),events=packed(join(labels.dir,'events.json.gz'))
  const {rows,summary,dir}=readLane(group)
  assert.equal(digest(events),labels.seal.events)
  assert.equal(summary.source,digest(observed.seal))
  assert.equal(summary.truth,digest(labels.seal))
  const raw=packed(join(dir,'predictions.json.gz'))
  assert.equal(summary.raw,digest(raw))
  assert.deepEqual(read(join(dir,'predictions.json')),{model:summary.model,source:summary.source,data:summary.raw})
  const lookup=new Map(raw.map(t=>[t.id+'@'+t.offset,t]))
  assert.equal(lookup.size,observed.seal.frames)
  let j=0
  const seats=observed.rows.map((r,i)=>{
    const {id,seat,terrain}=r,players=r.frames[0].observation.players
    const actual=clusters(events[i],seat),{first}=actual
    assert.equal(mainCluster(events[i],seat)?.offset,actual.opening?.center.offset)
    assert.equal(labels.set[i].id,id)
    const points=labels.set[i].decisions.map(({offset,actual:a,round})=>{
      const t=rows[j++]
      assert.deepEqual([t.id,t.offset,t.seat,t.round,t.players],[id,offset,seat,round,players])
      assert.deepEqual(t,{...lookup.get(id+'@'+offset),actual:a})
      const lead=first?1+first.clock-round:null
      assert.equal(a?.step??null,first&&lead<=5?lead:null)
      if(a)assert.deepEqual([a.offset,a.own,a.foe,a.other],[first.offset,first.own,first.foe,first.other])
      const outcome=target=>score(t.prediction,target,seat,players,errors)
      const point={id,terrain,players,offset,round,lead,first:a?outcome(first):null}
      for(const key of ['opening','earliest','peak']){
        const c=actual[key]
        if(c)point[key]={lead:1+c.center.clock-round,last:1+c.end-round,...outcome(c.center)}
      }
      return point
    })
    return {id,seat,group,terrain,players,points,...actual}
  })
  assert.equal(j,rows.length)
  assert.equal(seats.length,108)
  assert.equal(size(seats,s=>s.terrain),36)
  return {group,seats,refs:{group,model:summary.model,observations:summary.source,events:labels.seal.events,
    predictions:summary.raw,paired:summary.data,targets:summary.truth}}
}

const early=n=>n>=3&&n<=5
function performance(rows,key){
  const n=rows.length,tests=rows.map(p=>p[key]),hits=sum(tests,e=>e.hit),any=sum(tests,e=>e.any)
  return {frames:n,seats:size(rows,t=>t.id),maps:size(rows,t=>t.terrain),top:hits,topRate:ratio(hits,n),
    top3:any,top3Rate:ratio(any,n),correctSeat:sum(tests,e=>e.correct),
    meanOwn:ratio(sum(tests,e=>e.own),n),meanFoe:ratio(sum(tests,e=>e.foe),n),meanMax:ratio(sum(tests,e=>e.max),n)}
}
function paired(rows,key){
  const first=performance(rows,'first'),cluster=performance(rows,key)
  const gained=sum(rows,p=>p[key].hit&&!p.first.hit),lost=sum(rows,p=>!p[key].hit&&p.first.hit)
  assert.equal(gained-lost,cluster.top-first.top)
  return {first,cluster,gained,lost,deltaPP:ratio(100*(gained-lost),rows.length)}
}
function unique(rows){return [...Map.groupBy(rows,p=>p.id).values()].map(a=>a[0])}
function describe(seats,key='opening'){
  const present=seats.filter(t=>t[key]),n=present.length
  const member=sum(present,t=>t[key].offsets.includes(t.first.offset))
  const nearby=sum(present,t=>same(t.first,t[key].center))
  const otherFoe=sum(present,t=>t.first.other!==t[key].center.other)
  const points=present.flatMap(t=>t.points)
  const ahead=points.filter(p=>early(p[key].lead)),common=ahead.filter(p=>early(p.lead))
  const strict=common.filter(p=>p[key].last<=5)
  const originallyEarly=points.filter(p=>early(p.lead))
  return {seats:seats.length,withFirst:sum(seats,t=>!!t.first),cluster:n,none:seats.length-n,
    firstInCluster:member,firstInClusterRate:ratio(member,n),firstSameArea:nearby,
    otherFoe,sameFoeOutsideArea:n-nearby-otherFoe,meanDelay:ratio(sum(present,t=>t[key].center.clock-t.first.clock),n),
    clusterLead3to5:performance(ahead,key),clusterEarliestPerSeat:performance(unique(ahead),key),
    byLead:Object.fromEntries([3,4,5].map(k=>[k,performance(ahead.filter(p=>p[key].lead===k),key)])),
    commonLead3to5:paired(common,key),commonEarliestPerSeat:paired(unique(common),key),
    commonAllMembersWithin5:paired(strict,key),
    originalLead3to5Retrospective:paired(originallyEarly,key),
    centerPastHorizon:sum(originallyEarly,t=>t[key].lead>5)}
}

// Resample entire terrains, preserving all observations and seat rotations.
// Strata are the batch and player count. No frame is sampled independently.
function intervals(seats){
  const maps=Map.groupBy(seats,t=>t.terrain)
  const strata=Map.groupBy([...maps.values()],list=>list[0].group+'/'+list[0].players)
  const blocks=[...strata.values()].map(list=>list.map(a=>{
    assert.equal(a.length,a[0].players)
    assert.equal(size(a,t=>t.seat),a.length)
    const ok=a.filter(s=>s.opening),p=ok.flatMap(s=>s.points.filter(t=>early(t.opening.lead)))
    const common=p.filter(t=>early(t.lead))
    return [ok.length,sum(ok,t=>t.opening.offsets.includes(t.first.offset)),p.length,
      sum(p,t=>t.opening.hit),sum(p,t=>t.opening.any),common.length,
      sum(common,t=>Number(t.opening.hit)-Number(t.first.hit))]
  }))
  const draws=5000,out={firstInCluster:[],clusterLeadTop:[],clusterLeadTop3:[],commonDeltaPP:[]}
  let state=950542
  for(let j=0;j<draws;j++){
    const s=[0,0,0,0,0,0,0]
    for(const block of blocks)for(let k=0;k<block.length;k++){
      state=(Math.imul(state,1664525)+1013904223)>>>0
      const v=block[Math.floor(state*block.length/4294967296)]
      for(let y=0;y<v.length;y++)s[y]+=v[y]
    }
    assert.ok(s[0]&&s[2]&&s[5])
    out.firstInCluster.push(s[1]/s[0])
    out.clusterLeadTop.push(s[3]/s[2])
    out.clusterLeadTop3.push(s[4]/s[2])
    out.commonDeltaPP.push(100*s[6]/s[5])
  }
  for(const [k,a] of Object.entries(out)){
    a.sort((x,y)=>x-y)
    out[k]=[a[draws*.025-1],a[draws*.975]]
  }
  return {draws,strata:'group x players, whole terrain',percentile95:out}
}

const method={
  purpose:'Retrospective only. These development panels have already been examined.',
  unit:'One physical seat per observed game. Only player attacks and offensive skills with a primary target. Misses count. Defenders count as participants. No separate counterattack, splash, neutral or support labels.',
  time:'Each observer cycle starts at its turn and ends before its next turn. Clock = round - (physical attacker seat < observer seat).',
  opening:'From the first exchange involving this seat, take its cycle plus the next two. Each actual attack is a possible center. Members must have the same opponent and both endpoints within three hexes of their respective center endpoints. Require at least two distinct unit IDs on each side.',
  rank:'Maximize smaller side count, then combined distinct count, then exchanges. Minimize sum of two-endpoint max distances, then center command offset. Keep only one cluster per seat, selected without any forecast.',
  representation:'firstInCluster requires membership in the actual selected space-time cluster. firstSameArea ignores time, but requires the same opponent. No cluster is reported separately.',
  sensitivity:'earliest uses the first qualifying rolling three-cycle window. peak takes the highest-ranked cluster across all rolling three-cycle windows, earliest start breaking any remaining ties.',
  horizon:'Only predictions already sealed before the first attack. Lead = event clock - observation round + 1. clusterLead3to5 uses center lead. commonLead3to5 requires both center and first attack leads in 3..5. commonAllMembersWithin5 also requires the last cluster member in the forecast window.',
  caveat:'Clustering uses hindsight. originalLead3to5Retrospective anchors only to the first attack, so the cluster center can be outside the original five-step horizon. The main 3..5 comparison excludes those late centers.',
  hit:'Frozen lane forecasts, no chance threshold or resort. Opponent must match after rotation, and both endpoints must be within three hexes. Top three count at most once per frame. gained/lost compare target definitions, not policy changes. EarliestPerSeat uses the earliest eligible saved frame per seat.'
}

export async function analyze({verify=false}={}){
  const {read,digest}=await import('./mistvale-v13-auto-jobs.mjs')
  const {root,version,packed}=await import('./mistvale-evolution-jobs.mjs')
  const {frames}=await import('./mistvale-evolution-rendezvous-observe.mjs')
  const {outcomes}=await import('./mistvale-evolution-rendezvous-outcomes.mjs')
  const {readLane}=await import('./mistvale-evolution-rendezvous-lane-fit.mjs')
  const {errors}=await import('./mistvale-evolution-rendezvous-learn.mjs')
  const inputs=groups.map(group=>batch(group,{read,digest,packed,frames,outcomes,readLane,errors}))
  const seats=inputs.flatMap(t=>t.seats)
  assert.equal(size(seats,t=>t.id),648)
  assert.equal(size(seats,t=>t.terrain),216)
  assert.equal(size(inputs,t=>t.refs.model),1)
  const refs=inputs.map(t=>t.refs)
  const revision=version([import.meta.url,...['lane-fit','learn','zones','outcomes','labels','observe']
    .map(n=>'mistvale-evolution-rendezvous-'+n+'.mjs')])
  const key=digest({revision,refs,method}),folder=join(root,'training/mistvale/evolution/encounters/clusters',key)
  const file=join(folder,'summary.json')
  const earlyFrames=seats.flatMap(t=>t.points.filter(p=>early(p.lead)))
  const summary={key,revision,refs,method,maps:216,seats:seats.length,
    originalAll:performance(earlyFrames,'first'),opening:describe(seats),intervals:intervals(seats),
    sensitivity:{earliest:describe(seats,'earliest'),peak:describe(seats,'peak')},
    byPlayers:Object.fromEntries([2,3,4].map(n=>[n,describe(seats.filter(t=>t.players===n))])),
    byGroup:Object.fromEntries(inputs.map(t=>[t.group,describe(t.seats)])),
    evidence:seats.map(({id,group,players,seat,terrain,first,opening})=>({id,group,players,seat,terrain,first,opening}))}
  if(!verify&&!existsSync(file)){
    mkdirSync(folder,{recursive:true})
    writeFileSync(file,JSON.stringify(summary)+'\n',{encoding:'utf8',flag:'wx'})
  }
  assert.equal(digest(read(file)),digest(summary),'Changed cluster report')
  return {file,summary}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  const {file,summary:{opening,intervals}}=await analyze(values)
  console.log(JSON.stringify({file,opening,intervals}))
}
