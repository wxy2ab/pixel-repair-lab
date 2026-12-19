// Independent, read-only verification of exactly three named, completed DEV
// panels. No engine or training imports. Each distinct archive is read once.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {setPriority,constants} from 'node:os'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
const pinned={
  'shoal-net':['4984d85fdeb9e3a6d234baa3fb71f5139d90b2de4c477d610ae1c3011a4c1382',
    '9357a04915ca39fc4a10aecb2e66ae31ee70785bae43a292eaf3c04649367fc1',
    'b03d4464515764af8d9d04d34f3bdf43e7dfba29a3ffbb175ecd3e72c2452ed3'],
  ford:['efed6811354bc3f99478eae642567c2a6e6b7834f252c648bae7990d822c21ac',
    '0108b6ae05b58ebb0ad3bd25e2d41d2a86376112cd3c88153bdc26cc1f4383bb',
    '093102b5c268d3fedf160dbba856377e98be43c7b34c2efbc5b3608d54d9908e'],
  crown:['bcd2ec3612969d5ec1b7227713644c7091fdcc52cda3c4124adb6f3ba1ea02b4',
    '946fdfefba23b72a6ae9da8e82401bde10d760519ef75d69569c66bb5e77a3c7',
    'fd9871245d155418a930862fce29b462866796de7e7e8ac3a811ac9d60bc7292']
}
const parent='03b5c630af4103330eeb9f384296d6e6ec2f93d654ec0e5952e6ca96b8d26799'
const code=file=>readFileSync(new URL(file,import.meta.url),'utf8').replaceAll('\r\n','\n')
const revision=digest([code(import.meta.url)])
export const root=join(home,'..','inlet-harbor-pair-audit',revision)
const sum=(xs,f)=>xs.reduce((v,x)=>v+Number(f(x)),0)
const ids=n=>Array.from({length:n},(_,j)=>j)
function scripts(file,files=new Map()){
  if(!files.has(file)){
    const body=code(file)
    files.set(file,body)
    for(const match of body.matchAll(/(?:from\s*|import\s*)['"]\.\/(mistvale-[a-z0-9-]+\.mjs)['"]/g))
      scripts(match[1],files)
  }
  return files
}
function archive(name,maps){
  const [rev,key,hash]=pinned[name],dir=join(home,name+'-match',rev)
  const summary=get(dir,'summary')
  eq([summary.key,summary.hash??summary.rows],[key,hash])
  const plan=get(dir,'plan'),spec=name==='crown'?get(dir,'protocol'):plan
  if(name==='crown')eq(plan,{protocol:digest(spec),models:digest(get(dir,'weights'))})
  eq([digest(plan),spec.split,spec.revision],[key,'dev',rev])
  const files=scripts('mistvale-evolution-inlet-'+name+'-match.mjs')
  eq(digest([...files.values()]),rev)
  assert.match(files.get('mistvale-evolution-tideline-base.mjs'),/game\(M,mask,map,seat,driver\)/)
  assert.match(files.get('mistvale-evolution-estuary-series.mjs'),/M\.v1312Turn\(v,rival\)\s+if\(k!==seat\)return mask\.wrap\(base\)/)
  const net=name==='shoal-net'
  eq(net?spec.series:spec.source,net?parent:pinned['shoal-net'][1])
  const indices=maps.flatMap((m,j)=>net||m.config.victory==='leaders'&&
    (name==='crown'||m.config.townLimits?.actions)?[j]:[])
  if(!net)eq(indices,spec.ids)
  const rows=get(dir,'rows')
  eq(digest(rows),hash)
  const groups=Map.groupBy(rows,t=>t.i)
  eq([...groups.keys()],indices.map(j=>maps[j].i))
  for(const j of indices){
    const m=maps[j],part=groups.get(m.i)
    eq(part.map(t=>[t.players,t.seat]),m.seats.map(seat=>[m.players,seat]))
    eq(get(dir,'done-'+j),{j,key,hash:digest(part)})
    for(const r of part){
      eq(Object.keys(r.results),spec.names)
      eq(Object.keys(r.links),spec.names)
    }
  }
  return {name,dir,key,hash,spec,summary,indices,rows,groups}
}

// Reproduce all published contrasts from seat counts, sampling each map
// with all its seats together inside its original player-count stratum.
export function stats(rows,names){
  const games=rows.length,arms={},pairs={}
  for(const a of names){
    const wins=sum(rows,t=>t.results[a].win),timeouts=sum(rows,t=>t.results[a].timeout)
    arms[a]={wins,winRate:wins/games,timeouts,timeoutRate:timeouts/games}
  }
  const groups=[...Map.groupBy(rows,t=>t.i)].sort(([i],[j])=>i-j).map(([,g])=>g)
  const contrasts=names.flatMap((a,j)=>names.slice(0,j).map(b=>({a,b,key:a+'Vs'+b[0].toUpperCase()+b.slice(1)})))
  const width=contrasts.length*2
  const strata=[2,3,4].map(n=>groups.filter(t=>t.length===n).map(g=>Int8Array.from(
    contrasts.flatMap(({a,b})=>['win','timeout'].map(k=>sum(g,t=>+t.results[a][k]-t.results[b][k]))))))
  eq(sum(strata,s=>s.length),groups.length)
  const draws=10000,counts=Array.from({length:width},()=>new Int16Array(draws))
  let state=348223
  for(let r=0;r<draws;r++){
    const tally=new Int16Array(width)
    for(const pool of strata)for(let j=0;j<pool.length;j++){
      state=(Math.imul(1664525,state)+1013904223)>>>0
      const sample=pool[Math.floor(state*pool.length/4294967296)]
      for(let k=0;k<width;k++)tally[k]+=sample[k]
    }
    for(let k=0;k<width;k++)counts[k][r]=tally[k]
  }
  function limits(k){
    const sorted=counts[k].sort()
    return [sorted[249],sorted[9750]].map(d=>100*d/games)
  }
  for(const [j,{a,b,key}] of contrasts.entries()){
    const gained=sum(rows,t=>t.results[a].win&&!t.results[b].win)
    const lost=sum(rows,t=>!t.results[a].win&&t.results[b].win)
    const changed=sum(rows,t=>t.results[a].hash!==t.results[b].hash),net=gained-lost
    pairs[key]={gained,lost,changed,changeRate:changed/games,net,deltaPP:100*net/games,ci95PP:limits(2*j),
      timeoutDeltaPP:100*(arms[a].timeouts-arms[b].timeouts)/games,timeoutCI95PP:limits(2*j+1)}
  }
  return {maps:groups.length,games,arms,pairs}
}

function game(src,m,seat,arm,links){
  assert.match(arm,/^[a-z0-9-]+$/)
  const file=join(src.dir,'games',[m.i,seat??'all',arm].join('-')+'.json.gz')
  const {one,link,request,receipt}=JSON.parse(gunzipSync(readFileSync(file)))
  eq(request,digest([src.key,m.i,m.terrain,seat,arm]))
  eq(link,digest([request,one,receipt]))
  const {data,orders}=one,{trace,result,hash}=data
  const h=createHash('sha256'),commands=m.seats.map(()=>0)
  let count=0
  for(const a of trace){
    h.update(JSON.stringify(a)+'\n')
    commands[a[0]]++
    if(a[2].kind==='order')count++
  }
  eq([h.digest('hex'),commands,data.terrain,data.repairs],[hash,result.commands,m.terrain,[]])
  eq(receipt,{hash,n:trace.length,orderCount:count,repairs:0,windows:null})
  eq(one.calls,m.seats.map(()=>null))
  eq(orders.length,m.players)
  for(const [k,events] of orders.entries()){
    if(k!==seat)eq(events,[])
    for(const t of events)eq(trace[t.offset],[k,t.round,t.action])
  }
  for(const t of one.observations)eq(trace[t.offset][0],seat)
  assert.ok(!links.has(link))
  links.add(link)
  return {trace,result,hash,link,combat:data.combat,observations:one.observations}
}
function attest(t,k,g,base){
  const {result:r,hash,link,combat,trace}=g
  eq([t.links[k],combat],[link,base.combat])
  const y={hash,win:r.winner===t.seat,winner:r.winner,timeout:r.reason==='timeout',rounds:r.rounds,
    losses:r.losses[t.seat],actions:trace.length}
  assert.ok(!(y.win&&y.timeout))
  eq(t.results[k],y)
}

function inspect(m,j,source,net,ford,crown,links){
  const base=game(source,m,null,'base',links)
  const chosen=get(net.dir,'choice-'+j)
  eq([chosen.key,chosen.j,chosen.selection.length],[net.key,j,m.players])
  const rows=net.groups.get(m.i)
  eq(sum(rows,t=>t.results.base.win),base.result.reason==='timeout'?0:1)
  for(const seat of m.seats){
    const t=rows[seat],sel=chosen.selection[seat],arms=new Map([['base',base]])
    eq([t.combat,t.index],[base.combat,m.index])
    const n=base.trace.findIndex(([k,r])=>k===seat&&r===1)
    const offset=n<0?null:n,prefix=n<0?null:digest(base.trace.slice(0,n))
    eq([sel,t.offset,t.prefix],[{seat,offset,prefix,board:t.board,arms:t.routes},offset,prefix])
    for(const [p,name] of net.spec.names.entries()){
      const a=t.routes[name]
      if(p<3)eq(a,source.plan.routes[j][seat][name])
      if(!arms.has(a))arms.set(a,game(p<3?source:net,m,seat,a,links))
      const alt=arms.get(a)
      attest(t,name,alt,base)
      if(n<0)eq(a,'base')
      else eq(digest(alt.trace.slice(0,n)),prefix)
    }
    const opening=t.routes.map,start=arms.get(opening)
    const u=ford.groups.get(m.i)?.[seat]
    if(u){
      eq([u.index,u.combat],[m.index,base.combat])
      const used=new Map([['base/base',base],[opening+'/base',start]])
      for(const name of ford.spec.names){
        const code=u.routes[name],[arm,play]=code.split('/')
        eq(arm,['map','joint'].includes(name)?opening:'base')
        if(!used.has(code)){
          const alt=game(ford,m,seat,name,links)
          const ref=arms.get(arm),note=alt.observations.find(t=>t.value.stage==='ford')
          eq(note.value.arm,play)
          const {x,z}=note.value,o=note.offset,pre=ref.trace.slice(0,o)
          eq(u.observations[name],{j:o,hash:digest({x,z,offset:o,prefix:digest(pre)})})
          eq(alt.trace.slice(0,o),pre)
          used.set(code,alt)
        }
        attest(u,name,used.get(code),base)
      }
      eq([u.links.base,u.links.map],[t.links.base,t.links.map])
    }
    const w=crown.groups.get(m.i)?.[seat]
    if(w){
      const seen=new Map()
      for(const [arm,ref,a,b,c] of [['base',base,'base','rush','context'],[opening,start,'map','team','adapt']]){
        const {opening:o,q}=w.decisions[a]
        eq(o,arm)
        if(!seen.has(o)){
          const alt=q?game(crown,m,seat,b,links):ref
          if(q){
            const note=alt.observations.find(t=>t.value.stage==='crown')
            eq([note.offset,note.value.mark,note.value.round],[q.offset,q.mark,q.round])
            eq(alt.trace.slice(0,q.offset),ref.trace.slice(0,q.offset))
            eq(alt.trace[q.offset],[seat,q.round,q.mark.action])
            eq(ref.trace[q.offset],[seat,q.round,q.mark.prior])
          }
          seen.set(o,{alt,q})
        }
        const hit=seen.get(o)
        eq(hit.q,q)
        attest(w,a,ref,base)
        attest(w,b,hit.alt,base)
        attest(w,c,q?.rule.allow?hit.alt:ref,base)
      }
      eq([w.links.base,w.links.map],[t.links.base,t.links.map])
    }
  }
}

function summarize(p){
  const {rows,spec,summary,key,indices,hash}=p
  const all=stats(rows,spec.names),byPlayers={}
  for(const n of [2,3,4])byPlayers[n]=stats(rows.filter(t=>t.players===n),spec.names)
  eq([all,byPlayers],[summary.all,summary.byPlayers])
  const games=new Set(rows.flatMap(t=>Object.values(t.links))).size
  if(p.name==='shoal-net')eq(summary.games,games)
  return {key,hash,index:digest(indices),summary:digest(summary),games,all,byPlayers}
}
export function run(mode){
  assert.ok(['--audit','--run','--verify'].includes(mode))
  const d=join(home,'..','inlet-shoal-panel'),manifest=get(d,'manifest'),proto=get(d,'protocol'),seal=get(d,'verified')
  const source={key:parent,dir:join(home,'shoal-match',parent)}
  const plan=source.plan=get(source.dir,'plan'),maps=plan.maps
  const opponent=digest(['pairs','growth','weights','policy'].map(k=>code('../games/mistvale/v1312-'+k+'.js')))
  eq([digest(plan),plan.split,plan.panel,plan.opponent],[parent,'dev',digest(manifest),opponent])
  eq([manifest.maps,manifest.protocol,manifest.split,proto.engine,proto.opponent,seal.key,seal.protocol],
    [maps,digest(proto),'dev',plan.engine,opponent,plan.panel,digest(proto)])
  eq([maps.length,manifest.indices],[360,ids(10).map(j=>j+15081)])
  for(const f of [t=>t.config.seed,t=>t.terrain,t=>t.i])eq(new Set(maps.map(f)).size,360)
  for(const m of maps){
    assert.ok(m.config.seed>=0x80000000&&m.config.seed<0xc0000000)
    eq([m.players,m.seats],[m.config.sides,ids(m.players)])
  }
  const [net,ford,crown]=Object.keys(pinned).map(k=>archive(k,maps))
  const intersection=ford.indices.filter(j=>crown.indices.includes(j))
  eq([net.indices.length,ford.indices.length,crown.indices.length,intersection.length],[360,120,180,120])
  const links=new Set()
  for(const [j,m] of maps.entries())inspect(m,j,source,net,ford,crown,links)
  const panels=Object.fromEntries([net,ford,crown].map(p=>[p.name,summarize(p)]))
  const joint=ford.rows.map(t=>{
    const u=crown.groups.get(t.i)[t.seat]
    eq([u.links.base,u.links.map],[t.links.base,t.links.map])
    const results={base:t.results.base,map:t.results.map,joint:t.results.joint,adapt:u.results.adapt}
    return {...t,results}
  })
  const result={revision,split:'dev',parent,panel:plan.panel,engine:plan.engine,opponent,opponentName:'V13.12',
    scope:'All requested, sealed rows and unique linked games. Check hashes, commands and outcomes. No AI or engine rerun.',
    method:'10000 paired whole-map draws within player-count strata, seat-weighted. Timeout earns no win.',
    union:{maps:maps.length,seats:net.rows.length,physicalGames:links.size},
    intersection:{netFord:120,netCrown:180,fordCrown:120,all:intersection.length,
      seats:joint.length,common:stats(joint,['base','map','joint','adapt'])},panels}
  if(mode!=='--audit')save(root,'summary',result,mode==='--verify')
  console.log(JSON.stringify({root,hash:digest(result),union:result.union,intersection:result.intersection.all}))
  for(const [name,p] of Object.entries(panels))console.log(name,p.games,
    Object.fromEntries(Object.entries(p.all.arms).map(([k,t])=>[k,t.wins])))
  return result
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  run(process.argv[2]??'--audit')
}
