// Read only the frozen 84-map Ferry SEARCH panel and its linked grid controls.
// No simulation. Never feed the retrospective columns to the opening policy.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {constants,setPriority} from 'node:os'
import {home,get,digest,grid} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
const root=join(home,'ferry-panel','725cfde93f8430c39d321e5aba18d84747cfd45bccd29583611d5088e6a2b419')
const panel='5a27f65702e3f617bacf2009cfe6113787a4be32f0ffd3c3fbfb94ce36861c4f'
const arms=['arrow','column']
const count=(rows,p)=>rows.filter(p).length
const group=(rows,f,g)=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,x])=>[k,g(x)]))
const tally=(rows,f)=>group(rows,f,x=>x.length)
// Each side spawns its leader and five units. Physical IDs are never rotated.
// See createFFA in mistvale-free-for-all.mjs. Only valid for this frozen engine.
const leader=seat=>1+6*seat
const flies=new Set(['rider','wispwing','falcon']) // observed R1 types, games/mistvale/units.js
const hashTrace=trace=>createHash('sha256').update(trace.map(a=>JSON.stringify(a)+'\n').join('')).digest('hex')

function load(dir,key,map,seat,arm,link){
  const file=join(dir,'games',[map.i,seat??'all',arm].join('-')+'.json.gz')
  const {request,one,receipt,link:seal}=JSON.parse(gunzipSync(readFileSync(file)))
  const {terrain,trace,hash,repairs,result}=one.data
  eq([request,seal,digest([request,one,receipt])],[digest([key,map.i,map.terrain,seat,arm]),link,link])
  eq([terrain,hashTrace(trace),receipt.hash,receipt.n,repairs,receipt.repairs],[map.terrain,hash,hash,trace.length,[],0])
  eq(result.commands,map.seats.map(k=>count(trace,t=>t[0]===k)))
  return one
}

function baseline(cache,map,plan,rows){
  const k=String(map.index)
  if(!cache.has(k)){
    const stamp=get(grid,'batch-'+k),dir=join(grid,k,stamp.grid),q=get(dir,'plan')
    eq([digest(q),q.index,q.config.split,q.config.engine,q.config.opponent],
      [stamp.grid,map.index,'search',plan.engine,plan.opponent])
    cache.set(k,{stamp,dir,q})
  }
  const {stamp,dir,q}=cache.get(k)
  eq(q.maps.find(m=>m.i===map.i),map)
  const tasks=q.tasks.filter(t=>t.i===map.i)
  eq(tasks.map(t=>t.seat),map.seats)
  const base=tasks.map(t=>t.items.find(a=>a.arm==='base'))
  eq(base[0],base[1]);eq(base[0].from,'base')
  const link=base[0].link??rows[0].link
  eq(rows.map(t=>t.link),[link,link])
  const key=base[0].link?q.stamp.key:stamp.grid,folder=base[0].link?join(home,'resume',q.parent,k,key):dir
  return load(folder,key,map,null,'base',link)
}

export function trajectory(one,seat,y){
  const {data:{trace,result,hash}}=one
  const them=1-seat,win=result.winner===seat,timeout=result.reason==='timeout'
  eq(y,{hash,win,winner:result.winner,timeout,rounds:result.rounds,losses:result.losses[seat],actions:trace.length})
  const attack=k=>trace.findIndex(([side,r,a])=>side===k&&a.kind==='attack'&&a.target===leader(1-k))
  const first=attack(seat),counter=attack(them)
  const lead=first<0?counter<0?'neither':'enemy':counter<0||first<counter?'own':'enemy'
  const targetOut=result.outAt[them]
  eq(targetOut!==null,result.lordHP[them]===0)
  return {win,timeout,hash,lead,targetOut,ownOut:result.outAt[seat],city:result.city[seat],
    firstMove:trace.find(([s,r,a])=>s===seat&&a.kind==='move')?.[1]??null,
    firstAttack:trace[first]?.[1]??null,enemyFirst:trace[counter]?.[1]??null}
}

export function commands(one,seat){
  const {data:{trace},observations}=one,orders=one.orders[seat]
  eq(observations.length,orders.length)
  let previous=-1
  for(const [j,{stage,offset,action,round}] of orders.entries()){
    const o=observations[j]
    assert.ok(previous<offset&&round<=11)
    previous=offset
    eq([stage,trace[offset],o.offset,o.value.stage,o.value.round,typeof o.value.seen],
      ['command/procure',[seat,round,action],offset,'procure',round,'boolean'])
  }
  const recruits=trace.filter(([s,r,a])=>s===seat&&r===1&&a.kind==='recruit').map(t=>t[2].type)
  eq(recruits,orders.filter(t=>t.round===1&&t.action.kind==='recruit').map(t=>t.action.type))
  const launch=orders.findIndex(t=>t.action.kind==='move'),shots=orders.filter(t=>t.action.kind==='attack')
  assert.ok(launch>=0&&recruits.length)
  const seen=new Set(observations.filter(o=>o.value.seen).map(o=>o.offset))
  for(const t of shots){
    eq(t.action.target,leader(1-seat))
    assert.ok(seen.has(t.offset))
  }
  const first=shots[0]?.round??null
  return {recruits,flying:count(recruits,r=>flies.has(r)),depart:orders[launch].round,
    initial:observations[0].value.seen,atLaunch:seen.has(orders[launch].offset),everSeen:!!seen.size,
    strikes:shots.length,first,attackers:new Set(shots.filter(t=>t.round===first).map(t=>t.action.id)).size,
    tailwind:count(orders,t=>t.action.kind==='use'&&t.action.item==='tailwind')}
}

export function split(a,b,seat){
  for(let j=0;j<Math.min(a.length,b.length);j++){
    if(JSON.stringify(a[j])===JSON.stringify(b[j]))continue
    eq([a[j][0],b[j][0],a[j][1]],[seat,seat,b[j][1]])
    return {round:a[j][1],offset:j,arrow:a[j][2].kind,column:b[j][2].kind}
  }
  throw Error('Missing common-seat divergence')
}

export function collect(){
  const plan=get(root,'plan'),data=get(root,'rows'),summary=get(root,'summary')
  eq([digest(plan),digest(data),summary.key,summary.rows,plan.split,plan.maps.length,data.length],
    [panel,'b625db02376c4b93abca1ea173516c88ab037871833446d2e3b78e1c21d0c0d1',panel,digest(data),'search',84,168])
  const rows=[],cache=new Map()
  for(const [j,m] of plan.maps.entries()){
    const {i,config:c}=m,d=join(root,String(i)),o=get(d,'opening'),batch=data.slice(2*j,2*j+2)
    assert.ok(c.seed>0&&c.seed<0x80000000&&c.townLimits.actions>0&&c.victory==='leaders')
    eq(m.seats,[0,1])
    eq(get(root,'map-'+j),{key:panel,j,i,opening:digest(o),rows:digest(batch)})
    const ref=baseline(cache,m,plan,batch)
    for(const [seat,row] of batch.entries()){
      eq([row.i,row.seat,row.terrain,row.x,row.offset],[i,seat,m.terrain,o.positions[seat],o.offsets[seat]])
      const x=row.x[1],before={race:c.races[seat],mode:c.mode,slots:c.townLimits.actions,
        size:c.size,fog:c.fog,lordVisible:!!x.visible}
      const base=trajectory(ref,seat,row.b),out={i,seat,index:m.index,before,base},traces=[]
      for(const arm of arms){
        const t=row.trials[arm],one=load(d,panel,m,seat,arm,t.seal)
        eq([one.data.combat,one.orders[seat].length],[ref.data.combat,t.commands])
        const r=out[arm]={...trajectory(one,seat,t.y),...commands(one,seat)}
        const start=row.offset[1]
        eq(one.data.trace.slice(0,start),ref.data.trace.slice(0,start))
        eq([one.data.trace[start].slice(0,2),r.initial],[[seat,1],before.lordVisible])
        traces.push(one.data.trace)
      }
      out.fork=split(...traces,seat)
      rows.push(out)
    }
  }
  return rows
}

const early=r=>r!==null&&r<=11
const bin=(rows,key)=>({seats:rows.length,wins:count(rows,t=>t[key].win)})
const versus=(rows,key)=>({wins:count(rows,t=>t[key].win),gain:count(rows,t=>t[key].win&&!t.base.win),
  loss:count(rows,t=>!t[key].win&&t.base.win),timeout:count(rows,t=>t[key].timeout)})
export function paired(rows){
  return {seats:rows.length,base:count(rows,t=>t.base.win),arrow:versus(rows,'arrow'),column:versus(rows,'column'),
    arrowOnly:count(rows,t=>t.arrow.win&&!t.column.win),columnOnly:count(rows,t=>t.column.win&&!t.arrow.win)}
}
// Whole-map paired net wins. Retrospective, especially the selected faction.
function interval(rows,a,b){
  const delta=[...Map.groupBy(rows,t=>t.i).values()].map(group=>
    count(group,t=>t[a].win)-count(group,t=>t[b].win))
  let state=123456789
  const next=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  const draws=Array.from({length:10000},()=>delta.reduce(n=>n+delta[Math.floor(next()*delta.length)],0))
    .sort((a,b)=>a-b)
  return {maps:delta.length,net:delta.reduce((s,t)=>s+t,0),lo:draws[249],hi:draws[9749]}
}
export function measure(rows,key){
  const own=rows.filter(t=>t[key].lead==='own')
  const s={...bin(rows,key),firstMove:tally(rows,t=>t[key].firstMove),
    firstToAttack:bin(own,key),ownOutBy11:count(rows,t=>early(t[key].ownOut)),
    firstAttackBy5:count(rows,t=>t[key].firstAttack!==null&&t[key].firstAttack<=5),
    enemyOut:count(rows,t=>t[key].targetOut!==null)}
  if(key==='base')return s
  const absent=rows.filter(t=>!t[key].strikes)
  return {...s,depart:tally(rows,t=>t[key].depart),recruits:tally(rows,t=>t[key].recruits.length),
    flew:bin(rows.filter(t=>t[key].flying),key),compositions:tally(rows,t=>t[key].recruits.join('+')),
    visibleAtLaunch:bin(rows.filter(t=>t[key].atLaunch),key),
    seenButNoAttack:bin(absent.filter(t=>t[key].everSeen),key),
    firstTurnAttackers:group(rows,t=>['zero','one','two'][t[key].attackers]??'3+',a=>bin(a,key)),
    killWithoutWin:rows.filter(t=>t[key].targetOut!==null&&!t[key].win)
      .map(t=>({i:t.i,seat:t.seat,round:t[key].targetOut,timeout:t[key].timeout,city:t[key].city}))}
}
export function summarize(rows){
  const sky=rows.filter(t=>t.before.race===5),same=rows.filter(t=>t.fork.round===3)
  const report=rs=>Object.fromEntries(['base',...arms].map(k=>[k,measure(rs,k)]))
  return {panel,all:paired(rows),before:{race:group(rows,t=>t.before.race,paired),
      visible:group(rows,t=>t.before.lordVisible,paired),otherRaces:paired(rows.filter(t=>t.before.race!==5)),
      race5ByPeriod:group(sky,t=>t.index>=205?'205-210':'184-200',paired)},
    observed:{fork:group(rows,t=>t.fork.round,paired),role:report(rows),thirdRound:report(same),race5:report(sky)},
    pairedNet:{arrowVsBase:interval(rows,'arrow','base'),columnVsBase:interval(rows,'column','base'),
      arrowVsColumnR3:interval(same,'arrow','column'),arrowVsBaseRace5:interval(sky,'arrow','base')}}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const rows=collect(),summary=summarize(rows)
  console.log(JSON.stringify(process.argv.includes('--details')?{summary,rows}:summary,null,2))
}
