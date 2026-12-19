// Isolated audit. This reader opens only the sealed Harbor Pair DEV directory.
// Older link targets outside that directory are checked for consistency in the
// sealed rows, not reopened. No engine, chooser or scoring helper is imported.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {constants,setPriority} from 'node:os'

const base=fileURLToPath(new URL('../training/mistvale/evolution/',import.meta.url))
const panel='fe8bea07b74e504a4c4c2d4df21797f079c6a30ddad9b200bebec4092f80d448'
const source=join(base,'inlet','harbor-pair-match',panel)
const seal='d790515d311ee1a75f2b885b5b6f488b7c10bac205f0602a928754f302b6ad9e'
const read=k=>JSON.parse(readFileSync(join(source,k+'.json')))
const sha=s=>createHash('sha256').update(s).digest('hex')
const hash=x=>sha(JSON.stringify(x))
const eq=assert.deepEqual
const stamp=s=>assert.match(s,/^[0-9a-f]{64}$/)
const names=['base','purse','shoal','rules','map','matrix','pairBoard','pairRole']
const pairs=names.flatMap((a,j)=>names.slice(0,j).map(b=>[a,b,a+'Vs'+b[0].toUpperCase()+b.slice(1)]))
const chosen=['base','shoal','pairBoard','pairRole']

function receipt(key,row,k,maps){
  const {i,seat,combat,players,offset,prefix}=row,arm=row.routes[k]
  assert.match(arm,/^[a-zA-Z0-9-]+$/)
  const name=[i,seat,arm].join('-')+'.json.gz'
  const {request,one,receipt,link}=JSON.parse(gunzipSync(readFileSync(join(source,'games',name))))
  const {terrain,trace,repairs,result,hash:id,combat:start}=one.data
  stamp(terrain)
  if(maps.has(i))eq(maps.get(i),terrain)
  else maps.set(i,terrain)
  eq([request,link],[hash([key,i,terrain,seat,arm]),hash([request,one,receipt])])
  eq([link,start,repairs],[row.links[k],combat,[]])
  const h=createHash('sha256'),commands=Array(players).fill(0)
  let orders=0
  for(const command of trace){
    const [s,r,a]=command
    assert.ok(Number.isSafeInteger(s)&&s>=0&&s<players&&Number.isSafeInteger(r)&&r>=1)
    if(a.kind==='order')orders++
    commands[s]++
    h.update(JSON.stringify(command)+'\n')
  }
  eq(h.digest('hex'),id)
  eq([result.commands,receipt.hash,receipt.n,receipt.repairs,receipt.orderCount],[commands,id,trace.length,0,orders])
  eq([hash(trace.slice(0,offset)),trace[offset].slice(0,2)],[prefix,[seat,1]])
  assert.ok(trace.slice(0,offset).every(c=>c[0]!==seat))
  for(const a of one.orders[seat])eq(trace[a.offset],[seat,a.round,a.action])
  eq(row.results[k],{hash:id,win:result.winner===seat,winner:result.winner,timeout:result.reason==='timeout',
    rounds:result.rounds,losses:result.losses[seat],actions:trace.length})
  return name
}

function validate(rows,key){
  eq(rows.length,1080)
  const groups=Map.groupBy(rows,t=>t.i)
  eq(groups.size,360)
  const terrains=new Map(),local=[],links=new Set(),combat=new Set(),proofs=[]
  for(const [j,[i,rs]] of Array.from(groups).entries()){
    const n=2+j%3,head=rs[0]
    eq([i,rs.length],[36*15081+j,n])
    assert.ok(Number.isSafeInteger(head.combat)&&head.combat>=0x80000000&&head.combat<0xc0000000)
    combat.add(head.combat)
    const done=read('done-'+j),selection=rs.map(({seat,offset,prefix,matrix,board,routes})=>
      ({seat,offset,prefix,matrix,board,routes}))
    eq(done,{j,key,hash:hash(rs)})
    eq(read('choice-'+j),{key,j,selection})
    proofs.push([done.hash,hash(selection)])
    for(const [seat,t] of rs.entries()){
      eq([t.index,t.players,t.seat,t.combat,t.group,t.routes.base],
        [Math.floor(i/36),n,seat,head.combat,head.group,'base'])
      assert.match(t.group,/^(leaders|eliminate)\/(limited|open)\/[234]$/)
      eq(Number(t.group.at(-1)),n)
      assert.ok(Number.isSafeInteger(t.offset)&&t.offset>=0&&t.offset<t.results.base.actions)
      if(!seat)eq([t.offset,t.prefix],[0,hash([])])
      for(const x of [t.matrix,t.board,t.prefix])stamp(x)
      for(const table of [t.routes,t.links,t.results])eq(Object.keys(table),names)
      const seen=new Map(),commands=new Map()
      for(const [a,k] of names.entries()){
        const arm=t.routes[k],y=t.results[k],link=t.links[k]
        stamp(link);stamp(y.hash)
        eq([y.win,y.timeout],[y.winner===seat,y.winner===null])
        assert.ok(y.timeout||Number.isSafeInteger(y.winner)&&y.winner>=0&&y.winner<n)
        assert.ok([y.rounds,y.actions].every(z=>Number.isSafeInteger(z)&&z>0))
        assert.ok(Number.isSafeInteger(y.losses)&&y.losses>=0)
        if(commands.has(y.hash))eq(y,commands.get(y.hash))
        else commands.set(y.hash,y)
        if(arm==='base'){
          const {hash,winner,timeout,rounds,actions}=head.results.base
          eq([link,y.hash,y.winner,y.timeout,y.rounds,y.actions],[head.links.base,hash,winner,timeout,rounds,actions])
        }
        if(seen.has(arm))eq([link,y],seen.get(arm))
        else{
          if(arm!=='base'||seat===0){
            assert.ok(!links.has(link))
            links.add(link)
          }
          if(a>=6)local.push(receipt(key,t,k,terrains))
          seen.set(arm,[link,y])
        }
      }
    }
  }
  eq(combat.size,360)
  eq(new Set(terrains.values()).size,terrains.size)
  eq(local.sort(),readdirSync(join(source,'games')).sort())
  return {pairs:rows.length,maps:groups.size,choiceAndDoneHash:hash(proofs),distinctLinks:links.size,
    localReceipts:local.length,localMaps:terrains.size,reusedLinks:links.size-local.length}
}

// For each draw count how many times each whole map occurs, then weight
// the paired map sums. All physical seats of a sampled map stay together.
function stats(rs){
  const ids=Array.from(Map.groupBy(rs,t=>t.i).values()).sort((a,b)=>a[0].players-b[0].players||a[0].i-b[0].i)
  const strata=Array.from(Map.groupBy(ids,(m)=>m[0].players).values())
  for(const stratum of strata)eq(stratum.length,120)
  const n=rs.length,arms={},contrasts={},width=pairs.length*2
  for(const k of names){
    const wins=rs.filter(t=>t.results[k].win).length,timeouts=rs.filter(t=>t.results[k].timeout).length
    arms[k]={wins,winRate:wins/n,timeouts,timeoutRate:timeouts/n}
  }
  const deltas=ids.map(board=>{
    const v=new Int8Array(width)
    for(const [idx,[a,b]] of pairs.entries())for(const {results:r} of board){
      v[2*idx]+=r[a].win-r[b].win
      v[2*idx+1]+=r[a].timeout-r[b].timeout
    }
    return v
  })
  const draws=10000,weights=new Uint16Array(ids.length),sum=new Int32Array(width)
  const dist=Array.from({length:width},()=>new Int32Array(draws))
  let state=348223
  for(let b=0;b<draws;b++){
    weights.fill(0);sum.fill(0)
    for(let t=0;t<ids.length;t++){
      state=(Math.imul(1664525,state)+1013904223)>>>0
      weights[t-t%120+Math.floor(state*120/4294967296)]++
    }
    for(let j=0;j<weights.length;j++)if(weights[j]){
      for(let h=0;h<width;h++)sum[h]+=weights[j]*deltas[j][h]
    }
    for(let h=0;h<width;h++)dist[h][b]=sum[h]
  }
  const ci=dist.map(x=>{
    x.sort()
    return [100*x[249]/n,100*x[9750]/n]
  })
  for(const [j,[a,b,key]] of pairs.entries()){
    let gained=0,lost=0,changed=0
    for(const {results:r} of rs){
      if(r[a].win&&!r[b].win)gained++
      if(r[b].win&&!r[a].win)lost++
      if(r[a].hash!==r[b].hash)changed++
    }
    const net=gained-lost
    eq(net,arms[a].wins-arms[b].wins)
    contrasts[key]={gained,lost,changed,changeRate:changed/n,net,deltaPP:100*net/n,ci95PP:ci[2*j],
      timeoutDeltaPP:100*(arms[a].timeouts-arms[b].timeouts)/n,timeoutCI95PP:ci[2*j+1]}
  }
  return {maps:ids.length,games:n,arms,pairs:contrasts}
}
function focus(report){
  const {maps,games,arms,pairs}=report
  return {maps,games,arms:Object.fromEntries(chosen.map(k=>[k,arms[k]])),
    pairs:Object.fromEntries(['PairBoard','Shoal','Base'].map(k=>['pairRoleVs'+k,pairs['pairRoleVs'+k]]))}
}
export function audit(){
  const frozen=read('summary')
  eq(hash(frozen),seal)
  const plan=read('plan')
  eq([plan.revision,plan.split,plan.names,hash(plan)],[panel,'dev',names,frozen.key])
  const rows=read('rows')
  eq(hash(rows),frozen.rows)
  const checks=validate(rows,frozen.key),all=stats(rows),byPlayers={}
  eq(all,frozen.all)
  for(const n of [2,3,4]){
    const score=stats(rows.filter(t=>t.players===n))
    eq(score,frozen.byPlayers[n])
    byPlayers[n]=focus(score)
  }
  return {code:sha(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n')),panel,seal,key:frozen.key,
    rows:frozen.rows,split:'dev',checks,comparisons:4*pairs.length,draws:10000,all:focus(all),byPlayers}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const mode=process.argv[2]??'--audit'
  assert.ok(['--audit','--write','--verify'].includes(mode))
  const result=audit(),digest=hash(result),folder=join(base,'inlet-watchtower-audit',digest)
  if(mode!=='--audit'){
    const file=join(folder,'summary.json')
    if(mode==='--write'&&!existsSync(file)){
      mkdirSync(folder,{recursive:true})
      writeFileSync(file,JSON.stringify(result,null,2)+'\n',{flag:'wx'})
    }
    eq(JSON.parse(readFileSync(file,'utf8')),result)
  }
  console.log(JSON.stringify({digest,checks:result.checks,all:result.all}))
}
